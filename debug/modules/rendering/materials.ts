import * as THREE from 'three';
import { MAX_SHADER_ELEMENTS } from './constants';
import { TopElementsData } from '../types/renderingTypes';

export const UNIFIED_VERTEX_SHADER = `
    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec4 vShadowCoord;
    uniform mat4 shadowMatrix;
    void main() {
        vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        vNormal = normalize(normalMatrix * normal);
        vShadowCoord = shadowMatrix * vec4(vWorldPosition, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

export const UNIFIED_FRAGMENT_SHADER = `
    precision highp float;
    #define MAX_ELEMENTS ${MAX_SHADER_ELEMENTS}
    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec4 vShadowCoord;
    uniform vec3 sunDirection;
    uniform sampler2D shadowMap;
    uniform vec3 elementColors[MAX_ELEMENTS];
    uniform float elementWeights[MAX_ELEMENTS];
    uniform float elementMetallic[MAX_ELEMENTS];
    uniform float elementRoughness[MAX_ELEMENTS];
    uniform float elementPatternIntensity[MAX_ELEMENTS];
    uniform float noiseScale;
    uniform vec3 planetOffset;
    uniform float shadowAmplification;
    uniform float lightAmplification;
    // --- Element selection logic ---
    float hash(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yzx + 19.19);
        return fract((p.x + p.y) * p.z);
    }
    float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix( mix( mix( hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                         mix( hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                    mix( mix( hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                         mix( hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z );
    }
    float fbm(vec3 p, int octaves) {
        float value = 0.0;
        float amplitude = 0.5;
        float frequency = 1.0;
        for (int i = 0; i < octaves; ++i) {
            value += amplitude * noise(p * frequency + planetOffset);
            frequency *= 2.0;
            amplitude *= 0.5;
        }
        return value;
    }
    int selectElementIndex(vec3 pos) {
        float noiseVal = fbm(pos * noiseScale, 4);
        noiseVal = noiseVal * 0.5 + 0.5;
        noiseVal = clamp(noiseVal, 0.0, 1.0);
        float cumulativeWeight = 0.0;
        for (int i = 0; i < MAX_ELEMENTS; i++) {
             if (elementWeights[i] == 0.0) continue;
            cumulativeWeight += elementWeights[i];
            if (noiseVal <= cumulativeWeight + 0.001) {
                 return i;
             }
        }
         for (int i = MAX_ELEMENTS - 1; i >= 0; --i) {
             if (elementWeights[i] > 0.0) return i;
         }
        return 0;
    }
    // --- Shadow calculation ---
    float getShadow(vec4 shadowCoord) {
        vec3 projCoords = shadowCoord.xyz / shadowCoord.w;
        projCoords = projCoords * 0.5 + 0.5;
        if (projCoords.x < 0.0 || projCoords.x > 1.0 || projCoords.y < 0.0 || projCoords.y > 1.0)
            return 1.0;
        float closestDepth = texture2D(shadowMap, projCoords.xy).r;
        float currentDepth = projCoords.z;
        float shadow = currentDepth - 0.005 > closestDepth ? 0.5 : 1.0;
        return shadow;
    }
    void main() {
        int selectedIndex = selectElementIndex(vWorldPosition);
                 vec3 baseColor = elementColors[selectedIndex];
                 float metallic = elementMetallic[selectedIndex];
                 float roughness = elementRoughness[selectedIndex];
                 float patternIntensity = elementPatternIntensity[selectedIndex];
        vec3 normal = normalize(vNormal);
        vec3 lightDir = normalize(sunDirection);
        float NdotL = max(dot(normal, lightDir), 0.0) * lightAmplification;
        NdotL = clamp(NdotL, 0.0, 1.0);
        float shadow = getShadow(vShadowCoord) * shadowAmplification;
        shadow = clamp(shadow, 0.0, 1.0);
        if (length(sunDirection) < 0.001 || NdotL <= 0.0 || shadow <= 0.0) {
            gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        } else {
        vec3 color = baseColor * NdotL * shadow;
        gl_FragColor = vec4(color, 1.0);
        }
    }
`;

/**
 * Creates the unified shader material for the planet surface.
 * @param topElementsData - Composition data.
 * @param noiseScaleOverride - Optional noise scale to enforce consistency.
 * @param planetOffsetOverride - Optional planet offset to enforce consistency.
 */
export function createUnifiedPlanetMaterial(
    topElementsData: TopElementsData | null,
    noiseScaleOverride?: number,
    planetOffsetOverride?: THREE.Vector3
): THREE.ShaderMaterial {
    // --- Padding Safeguard (as before) ---
    const paddedColors = topElementsData ? [...topElementsData.colors] : [new THREE.Color(0x8888ff)];
    const paddedWeights = topElementsData ? [...topElementsData.weights] : [1.0];
    const paddedMetallic = topElementsData ? [...topElementsData.visualParams.map(p => p.metallic)] : [0.1];
    const paddedRoughness = topElementsData ? [...topElementsData.visualParams.map(p => p.roughness)] : [0.7];
    const paddedPatternIntensity = topElementsData ? [...topElementsData.visualParams.map(p => p.patternIntensity)] : [0.2];
    while (paddedColors.length < MAX_SHADER_ELEMENTS) paddedColors.push(new THREE.Color(0x000000));
    while (paddedWeights.length < MAX_SHADER_ELEMENTS) paddedWeights.push(0.0);
    while (paddedMetallic.length < MAX_SHADER_ELEMENTS) paddedMetallic.push(0.0);
    while (paddedRoughness.length < MAX_SHADER_ELEMENTS) paddedRoughness.push(0.5);
    while (paddedPatternIntensity.length < MAX_SHADER_ELEMENTS) paddedPatternIntensity.push(0.0);
    if (paddedColors.length > MAX_SHADER_ELEMENTS) paddedColors.length = MAX_SHADER_ELEMENTS;
    if (paddedWeights.length > MAX_SHADER_ELEMENTS) paddedWeights.length = MAX_SHADER_ELEMENTS;
    if (paddedMetallic.length > MAX_SHADER_ELEMENTS) paddedMetallic.length = MAX_SHADER_ELEMENTS;
    if (paddedRoughness.length > MAX_SHADER_ELEMENTS) paddedRoughness.length = MAX_SHADER_ELEMENTS;
    if (paddedPatternIntensity.length > MAX_SHADER_ELEMENTS) paddedPatternIntensity.length = MAX_SHADER_ELEMENTS;
    // --- End Padding Safeguard ---
    const noiseScale = noiseScaleOverride ?? 0.1;
    const planetOffset = planetOffsetOverride ?? new THREE.Vector3(Math.random() * 100, Math.random() * 100, Math.random() * 100);
    const uniforms = {
        sunDirection: { value: new THREE.Vector3(0.5, 1.0, 0.5).normalize() },
        shadowMap: { value: null },
        shadowMatrix: { value: new THREE.Matrix4() },
        elementColors: { value: paddedColors },
        elementWeights: { value: paddedWeights },
        elementMetallic: { value: paddedMetallic },
        elementRoughness: { value: paddedRoughness },
        elementPatternIntensity: { value: paddedPatternIntensity },
        noiseScale: { value: noiseScale },
        planetOffset: { value: planetOffset },
        shadowAmplification: { value: 1.0 },
        lightAmplification: { value: 1.0 },
    };
    return new THREE.ShaderMaterial({
        uniforms,
        vertexShader: UNIFIED_VERTEX_SHADER,
        fragmentShader: UNIFIED_FRAGMENT_SHADER,
        side: THREE.DoubleSide,
        lights: false,
    });
}

// --- NEW: Internal Visualizer Material ---
/**
 * Creates a simplified, transparent material to visualize internal composition.
 * Uses the same noise functions and parameters as the main terrain shader.
 */
export function createInternalVisualizerMaterial(
    topElementsData: TopElementsData | null,
    noiseScale: number,        // Required
    planetOffset: THREE.Vector3 // Required
): THREE.ShaderMaterial {

     if (!topElementsData) {
          console.error("CRITICAL: topElementsData is null in createInternalVisualizerMaterial. Using fallback transparent grey.");
          return new THREE.ShaderMaterial({
             vertexShader: UNIFIED_VERTEX_SHADER, // Use standard VS
             fragmentShader: `void main() { gl_FragColor = vec4(0.5, 0.5, 0.5, 0.5); }`, // Grey fallback
             side: THREE.DoubleSide,
             transparent: true,
             opacity: 0.5
          });
     }

    // --- Padding Safeguard (same as unified material) ---
    const paddedColors = [...topElementsData.colors];
    const paddedWeights = [...topElementsData.weights];
    while (paddedColors.length < MAX_SHADER_ELEMENTS) paddedColors.push(new THREE.Color(0x000000));
    while (paddedWeights.length < MAX_SHADER_ELEMENTS) paddedWeights.push(0.0);
    if (paddedColors.length > MAX_SHADER_ELEMENTS) paddedColors.length = MAX_SHADER_ELEMENTS;
    if (paddedWeights.length > MAX_SHADER_ELEMENTS) paddedWeights.length = MAX_SHADER_ELEMENTS;
    // --- End Padding Safeguard ---

    const uniforms = {
        // Only need uniforms relevant to internal color calculation
        elementColors: { value: paddedColors },
        elementWeights: { value: paddedWeights },
        planetOffset: { value: planetOffset },
        noiseScale: { value: noiseScale },
         // Does NOT need: time, lightDirection, metallic, roughness, pattern, u_showInternalMaterial
    };

    // Simplified Fragment Shader - only does color lookup based on world pos
    const INTERNAL_VIS_FRAGMENT_SHADER = `
        precision highp float;
        #define MAX_ELEMENTS ${MAX_SHADER_ELEMENTS}

        varying vec3 vWorldPosition;
        // No need for vNormal, vUv, vViewDirection, vDensity unless adding effects

        uniform vec3 elementColors[MAX_ELEMENTS];
        uniform float elementWeights[MAX_ELEMENTS];
        uniform vec3 planetOffset;
        uniform float noiseScale;

        // --- Depth Unpacking ---
        float unpackRGBAToDepth(const in vec4 rgbaDepth) {
            const vec4 bitShift = vec4(1.0, 1.0/256.0, 1.0/(256.0*256.0), 1.0/(256.0*256.0*256.0));
            return dot(rgbaDepth, bitShift);
        }
        // --- Noise Functions (hash, noise, fbm) ---
        // (Copied from UNIFIED_FRAGMENT_SHADER - MUST BE KEPT IN SYNC)
        float hash(vec3 p) {
            p = fract(p * vec3(0.1031, 0.1030, 0.0973));
            p += dot(p, p.yzx + 19.19);
            return fract((p.x + p.y) * p.z);
        }
        float noise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix( mix( mix( hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                             mix( hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                        mix( mix( hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                             mix( hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z );
        }
        float fbm(vec3 p, int octaves) {
            float value = 0.0;
            float amplitude = 0.5;
            float frequency = 1.0;
            for (int i = 0; i < octaves; ++i) {
                value += amplitude * noise(p * frequency + planetOffset);
                frequency *= 2.0;
                amplitude *= 0.5;
            }
            return value;
        }
        // --- End Noise Functions ---

        // --- Element Selection Function (identical to unified shader) ---
        int selectElementIndex(vec3 pos) {
            float noiseVal = fbm(pos * noiseScale, 4);
            noiseVal = noiseVal * 0.5 + 0.5;
            noiseVal = clamp(noiseVal, 0.0, 1.0);
            float cumulativeWeight = 0.0;
            for (int i = 0; i < MAX_ELEMENTS; i++) {
                if (elementWeights[i] == 0.0) continue;
                cumulativeWeight += elementWeights[i];
                if (noiseVal <= cumulativeWeight + 0.001) { return i; }
            }
            for (int i = MAX_ELEMENTS - 1; i >= 0; --i) {
                 if (elementWeights[i] > 0.0) return i;
            }
            return 0;
        }
        // --- End Element Selection ---

        void main() {
            int materialIndex = selectElementIndex(vWorldPosition);
            vec3 internalColor = elementColors[materialIndex];

            // Output the color with fixed transparency
            gl_FragColor = vec4(internalColor, 0.5); // Reduced opacity for layering
        }
    `;

    const material = new THREE.ShaderMaterial({
        uniforms: uniforms,
        vertexShader: UNIFIED_VERTEX_SHADER, // Use the same vertex shader for position/normal data
        fragmentShader: INTERNAL_VIS_FRAGMENT_SHADER,
        transparent: true, // Make layers transparent
        side: THREE.DoubleSide, // Render both sides in case camera goes inside
        depthWrite: false, // <<< PREVENT layers from writing to depth buffer
        blending: THREE.AdditiveBlending // Optionally use additive blending for a glow effect
        // blending: THREE.NormalBlending // Or stick to normal blending
    });

    return material;
}