// Os.frag - Osmium (Element 76) - Advanced Metallic/Crystalline Structure
precision highp float;

// Uniforms
uniform vec3 lightDirection;
uniform vec3 uCameraPos;
uniform float time;
uniform float uAtomicNumber; // 76 for Osmium

// Constants
const float PI = 3.14159265359;
const float TAU = 6.28318530718;

// Element-specific colors
const vec3 BASE_COLOR = vec3(0.2745, 0.5098, 0.7059); // Bluish-silver
const vec3 OXIDE_COLOR = vec3(0.4, 0.6, 0.8); // Blue oxide tint
const vec3 SPEC_COLOR = vec3(0.9, 0.95, 1.0); // Slightly blue-tinted specular
const vec3 CRYSTAL_COLOR = vec3(0.6, 0.8, 1.0); // Icy blue crystal highlights

// Material properties
const float METALNESS = 0.95;
const float ROUGHNESS = 0.3;
const float AMBIENT_OCCLUSION = 0.5;
const float CRYSTAL_STRUCTURE_SCALE = 5.0;

// Varyings
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDirection;

// ===== ADVANCED NOISE & TEXTURE FUNCTIONS =====

// Hash function for noise
vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 19.19);
    return fract((p.xxy + p.yxx) * p.zyx);
}

// 3D Simplex Noise
float simplex3D(vec3 p) {
    const float K1 = 0.333333333;
    const float K2 = 0.166666667;
    
    vec3 i = floor(p + (p.x + p.y + p.z) * K1);
    vec3 d0 = p - (i - (i.x + i.y + i.z) * K2);
    
    vec3 e = step(vec3(0.0), d0 - d0.yzx);
    vec3 i1 = e * (1.0 - e.zxy);
    vec3 i2 = 1.0 - e.zxy * (1.0 - e);
    
    vec3 d1 = d0 - (i1 - K2);
    vec3 d2 = d0 - (i2 - K1);
    vec3 d3 = d0 - 0.5;
    
    vec4 h = max(0.6 - vec4(dot(d0,d0), dot(d1,d1), dot(d2,d2), dot(d3,d3)), 0.0);
    vec4 n = h*h*h*h*vec4(dot(d0,hash33(i)), dot(d1,hash33(i+i1)), dot(d2,hash33(i+i2)), dot(d3,hash33(i+1.0)));
    
    return dot(vec4(31.316), n);
}

// Fractional Brownian Motion
float fbm(vec3 p, int octaves, float persistence) {
    float total = 0.0;
    float frequency = 1.0;
    float amplitude = 1.0;
    float maxValue = 0.0;
    
    for(int i = 0; i < octaves; i++) {
        total += simplex3D(p * frequency) * amplitude;
        maxValue += amplitude;
        amplitude *= persistence;
        frequency *= 2.0;
    }
    
    return total / maxValue;
}

// Crystal lattice structure
float crystalLattice(vec3 p, float scale) {
    p *= scale;
    vec3 fp = fract(p) - 0.5;
    vec3 ip = floor(p);
    
    // Create 3D grid points
    float d = 1.0;
    for(int x = -1; x <= 1; x++) {
        for(int y = -1; y <= 1; y++) {
            for(int z = -1; z <= 1; z++) {
                vec3 cell = vec3(x, y, z);
                vec3 point = hash33(ip + cell) * 0.5 + 0.2;
                vec3 diff = cell + point - fp;
                d = min(d, length(diff));
            }
        }
    }
    
    return 1.0 - smoothstep(0.0, 0.3, d);
}

// Anisotropic specular highlight for brushed metal
float anisotropicSpecular(vec3 normal, vec3 tangent, vec3 viewDir, vec3 lightDir, float roughness) {
    vec3 halfVec = normalize(viewDir + lightDir);
    float NdotH = max(dot(normal, halfVec), 0.0);
    float TdotH = dot(tangent, halfVec);
    
    // Brushed metal effect
    float aniso = 0.0;
    float anisoWidth = 0.7;
    float anisoPower = 8.0;
    
    // Create multiple anisotropic highlights
    for(int i = 0; i < 3; i++) {
        float offset = float(i) * 0.3;
        float anisoTerm = sin(atan(TdotH + offset, NdotH) * anisoPower);
        aniso += smoothstep(1.0 - anisoWidth, 1.0, abs(anisoTerm)) * pow(NdotH, 10.0);
    }
    
    return aniso * (1.0 - roughness);
}

// Generate surface imperfections
vec3 getSurfaceImperfections(vec3 pos, vec3 normal) {
    // Small scratches
    float scratches = fbm(pos * 50.0, 3, 0.5) * 0.1;
    
    // Dirt/dust accumulation in crevices
    float dust = smoothstep(0.7, 0.9, fbm(pos * 2.0, 2, 0.6)) * 0.2;
    
    // Edge wear (more on edges and corners)
    float edgeWear = pow(1.0 - max(dot(normal, vec3(0.0, 1.0, 0.0)), 0.0), 4.0) * 0.3;
    
    return vec3(scratches + dust + edgeWear);
}

// Generate crystal structure pattern
float getCrystalPattern(vec3 pos, vec3 normal) {
    // Create crystal lattice
    float crystal = 0.0;
    float scale = 5.0;
    
    // Multiple layers of crystal patterns at different scales
    for(int i = 0; i < 3; i++) {
        float s = scale * pow(2.0, float(i));
        crystal += crystalLattice(pos * s + float(i) * 10.0, 1.0) * (1.0 / float(i + 1));
    }
    
    // Make crystals more visible on flat surfaces
    float flatness = 1.0 - dot(normal, vec3(0.0, 1.0, 0.0));
    return crystal * flatness * 0.5;
}

void main() {
    // Normalize vectors
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(uCameraPos - vWorldPosition);
    vec3 lightDir = normalize(lightDirection);
    
    // Generate tangent for anisotropic effect
    vec3 worldDeriv = normalize(vec3(
        simplex3D(vWorldPosition + vec3(0.1, 0.0, 0.0)) - simplex3D(vWorldPosition - vec3(0.1, 0.0, 0.0)),
        simplex3D(vWorldPosition + vec3(0.0, 0.1, 0.0)) - simplex3D(vWorldPosition - vec3(0.0, 0.1, 0.0)),
        simplex3D(vWorldPosition + vec3(0.0, 0.0, 0.1)) - simplex3D(vWorldPosition - vec3(0.0, 0.0, 0.1))
    ));
    vec3 tangent = normalize(cross(normal, worldDeriv));
    
    // ===== SURFACE DETAILS =====
    
    // Multi-scale surface details with FBM
    float microDetail = fbm(vWorldPosition * 100.0, 4, 0.5) * 0.02;
    float mediumDetail = fbm(vWorldPosition * 30.0, 3, 0.6) * 0.05;
    float largeDetail = fbm(vWorldPosition * 5.0, 3, 0.7) * 0.1;
    
    // Crystal structure pattern
    float crystalPattern = getCrystalPattern(vWorldPosition, normal);
    
    // Surface imperfections (scratches, dust, edge wear)
    vec3 imperfections = getSurfaceImperfections(vWorldPosition, normal);
    
    // Time-based subtle shimmer
    float timeFactor = time * 0.1;
    float shimmer = (sin(vWorldPosition.x * 30.0 + timeFactor * 2.0) * 0.5 + 0.5) *
                   (sin(vWorldPosition.z * 25.0 + timeFactor * 1.7) * 0.5 + 0.5) * 0.03;
    
    // Combine all surface details
    float detailMap = microDetail + mediumDetail + largeDetail + shimmer + crystalPattern * 0.5;
    
    // ===== MATERIAL PROPERTIES =====
    
    // Base color with variations
    vec3 baseColor = mix(BASE_COLOR * 0.9, BASE_COLOR * 1.1, fbm(vWorldPosition * 2.0, 2, 0.6));
    
    // Oxidation/tarnish pattern (less pronounced for Osmium)
    float oxidation = fbm(vWorldPosition * 1.5 + normal * 0.3, 3, 0.6);
    float oxidationAmount = smoothstep(0.7, 0.9, oxidation) * 0.2;
    
    // Apply oxidation
    vec3 metalBase = mix(baseColor, OXIDE_COLOR, oxidationAmount);
    
    // Crystal highlights
    vec3 crystalHighlight = CRYSTAL_COLOR * crystalPattern * 0.7;
    
    // ===== LIGHTING =====
    
    // Diffuse lighting
    float NdotL = max(dot(normal, lightDir), 0.0);
    vec3 diffuse = metalBase * (0.3 + NdotL * 0.7);
    
    // Specular highlights
    vec3 halfVec = normalize(lightDir + viewDir);
    float NdotH = max(dot(normal, halfVec), 0.0);
    float NdotV = max(dot(normal, viewDir), 0.0001);
    
    // Main specular (GGX/Trowbridge-Reitz)
    float roughness = ROUGHNESS + imperfections.r * 0.3;
    float alpha = roughness * roughness;
    float alphaSq = alpha * alpha;
    
    float denom = NdotH * NdotH * (alphaSq - 1.0) + 1.0;
    float D = alphaSq / (PI * denom * denom);
    
    // Fresnel (Schlick approximation)
    vec3 F0 = mix(vec3(0.04), metalBase, METALNESS);
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - NdotV, 5.0);
    
    // Geometry term (Smith with GGX)
    float k = (roughness + 1.0) * (roughness + 1.0) / 8.0;
    float G = NdotV / (NdotV * (1.0 - k) + k);
    
    // Combine BRDF terms
    vec3 specular = (D * F * G) / (4.0 * NdotV * NdotL + 0.001);
    
    // Anisotropic highlight (brushed metal effect)
    float aniso = anisotropicSpecular(normal, tangent, viewDir, lightDir, roughness) * 0.5;
    
    // Environment reflection (approximated)
    vec3 reflection = reflect(-viewDir, normal);
    float envReflection = fbm(reflection * 0.5, 3, 0.5) * 0.5 + 0.5;
    
    // Fresnel effect for edge reflection
    float fresnel = pow(1.0 - NdotV, 3.0) * 0.5;
    
    // ===== FINAL COLOR COMPOSITION =====
    
    vec3 finalColor = vec3(0.0);
    
    // Base color with diffuse lighting
    finalColor += diffuse;
    
    // Add specular highlights
    finalColor += specular * NdotL * 2.0;
    finalColor += SPEC_COLOR * aniso;
    
    // Add environment reflection with fresnel
    finalColor += mix(metalBase, vec3(1.0), 0.7) * envReflection * fresnel * 0.5;
    
    // Add crystal highlights
    finalColor += crystalHighlight;
    
    // Add surface details
    finalColor += metalBase * detailMap * 0.5;
    
    // Add subtle color variation based on view angle
    finalColor = mix(finalColor, finalColor * 1.1, fresnel);
    
    // Apply ambient occlusion (simulated)
    float ao = 1.0 - (imperfections.b * 0.3);
    finalColor *= ao;
    
    // Final gamma correction
    finalColor = pow(finalColor, vec3(1.0/2.2));
    
    gl_FragColor = vec4(finalColor, 1.0); // Metals are opaque
}