// Boron (B) - Advanced Crystalline Shader
precision highp float;

uniform float time;
varying vec3 vWorldPosition;
varying vec3 vNormal;
varying vec3 vViewDirection;

// Noise for crystal facets and energy lines
float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
            mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x),
            f.y),
        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
            mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x),
            f.y),
        f.z
    );
}
float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    float f = 1.0;
    for (int i = 0; i < 4; i++) {
        v += a * noise(p * f);
        f *= 2.0;
        a *= 0.5;
    }
    return v;
}

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewDirection);
    
    // Faceted crystal effect
    float facets = abs(sin(vWorldPosition.x * 6.0 + vWorldPosition.y * 7.0 + vWorldPosition.z * 5.0 + time * 0.3));
    float facetSharp = pow(facets, 8.0);
    
    // Iridescence (blue/green)
    float iridescence = 0.2 + 0.3 * sin(vWorldPosition.y * 2.0 + time * 0.7);
    vec3 baseColor = mix(vec3(0.1, 0.2, 0.15), vec3(0.1, 0.5, 0.3), iridescence);
    
    // Animated energy lines
    float energy = smoothstep(0.7, 1.0, sin(vWorldPosition.x * 10.0 + time * 2.0) * sin(vWorldPosition.z * 10.0 - time * 1.5));
    vec3 energyColor = vec3(0.2, 0.8, 1.0) * energy * 0.7;
    
    // Specular highlight for facets
    float NdotV = max(dot(normal, viewDir), 0.0);
    float specular = pow(NdotV, 32.0) * facetSharp * 1.2;
    
    // Final color
    vec3 color = baseColor + energyColor + vec3(specular);
    gl_FragColor = vec4(color, 1.0);
}