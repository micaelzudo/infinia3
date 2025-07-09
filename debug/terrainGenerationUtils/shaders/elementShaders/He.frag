// Helium (He) - GODLIKE Quantum Noble Gas Shader
precision highp float;

// Uniforms
uniform float time;
uniform float uAtomicNumber;  // 2 for Helium
uniform vec3 uCameraPos;
uniform vec3 uLightDirection;

// Varyings
varying vec3 vWorldPosition;
varying vec3 vNormal;
varying vec3 vViewDirection;

// ===== ADVANCED NOISE FUNCTIONS =====

// Hash function for noise
vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}

// 3D Simplex Noise
float snoise(vec3 p) {
    const vec3 C = vec3(1.0/6.0, 1.0/3.0, 2.0/3.0);
    
    // First corner
    vec3 i = floor(p + dot(p, C.yyy));
    vec3 x0 = p - i + dot(i, C.xxx);
    
    // Other corners
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - 0.5;
    
    // Permutations
    i = mod289(i); // Avoid truncation effects
    vec4 p_ = permute(permute(permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    
    // Gradients: 7x7 points over a square, mapped onto an octahedron.
    vec3 ip = vec3(1.0/294.0, 1.0/49.0, 1.0/7.0);
    vec4 p0 = grad4(ip.x, p_);
    vec4 p1 = grad4(ip.y, p_ + 7.0*ip.x);
    vec4 p2 = grad4(ip.z, p_ + 7.0*ip.y);
    vec4 p3 = grad4(ip.w, p_ + 7.0*ip.z);
    
    // Mix final noise value
    vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}

// Fractional Brownian Motion
float fbm(vec3 p, int octaves, float persistence) {
    float total = 0.0;
    float frequency = 1.0;
    float amplitude = 1.0;
    float maxValue = 0.0;
    
    for(int i = 0; i < octaves; i++) {
        total += snoise(p * frequency) * amplitude;
        maxValue += amplitude;
        amplitude *= persistence;
        frequency *= 2.0;
    }
    
    return total / maxValue;
}

// Quantum field distortion
vec3 quantumFieldDistortion(vec3 p, float time) {
    float scale = 2.0;
    vec3 q = p * scale;
    
    // Base noise for quantum fluctuations
    float n1 = fbm(q + time * 0.3, 4, 0.5);
    float n2 = fbm(q * 1.5 - time * 0.2, 4, 0.5);
    float n3 = fbm(q * 2.0 + time * 0.1, 4, 0.5);
    
    // Create swirling patterns
    vec3 distortion = vec3(
        n1 * 0.1,
        n2 * 0.1,
        n3 * 0.1
    );
    
    // Add some larger scale movement
    distortion += vec3(
        sin(q.y * 0.5 + time * 0.3) * 0.05,
        cos(q.x * 0.5 + time * 0.4) * 0.05,
        sin(q.z * 0.5 + time * 0.5) * 0.05
    );
    
    return distortion;
}

// Subatomic particle effect
vec3 subatomicParticles(vec3 p, float time, vec3 viewDir) {
    // Create particle positions using hashing
    vec3 particlePos = fract(p * 2.0) - 0.5;
    float dist = length(particlePos);
    
    // Make particles move in quantum orbits
    float orbit = sin(time * 0.5) * 0.2 + 0.8;
    float particle = smoothstep(orbit + 0.05, orbit - 0.05, dist) * 
                    smoothstep(orbit - 0.2, orbit - 0.1, dist);
    
    // Add color based on particle type (proton/neutron/electron)
    vec3 particleColor = mix(
        vec3(0.2, 0.6, 1.0),  // Blue for electrons
        vec3(1.0, 0.2, 0.2),  // Red for protons
        smoothstep(0.3, 0.7, fract(time * 0.1))
    );
    
    // Make particles glow
    float glow = pow(particle, 2.0) * 5.0;
    return particleColor * glow * (0.5 + 0.5 * sin(time * 2.0));
}

void main() {
    // Normalized vectors
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDirection);
    vec3 L = normalize(uLightDirection);
    
    // ===== QUANTUM FIELD DISTORTION =====
    vec3 qfd = quantumFieldDistortion(vWorldPosition, time);
    vec3 distortedPos = vWorldPosition + qfd * 0.5;
    
    // ===== GAS DENSITY =====
    float density = fbm(distortedPos * 2.0, 4, 0.5);
    density = smoothstep(0.3, 0.8, density);
    
    // ===== COLOR GRADIENTS =====
    // Helium's characteristic pale yellow/white glow
    vec3 baseColor = mix(
        vec3(1.0, 0.95, 0.8),  // Warm white
        vec3(1.0, 0.8, 0.4),   // Golden
        smoothstep(0.3, 0.7, density)
    );
    
    // Add subtle blue tint from ionized helium
    baseColor = mix(
        baseColor,
        vec3(0.7, 0.9, 1.0),
        smoothstep(0.6, 0.9, density) * 0.3
    );
    
    // ===== LIGHTING =====
    // Fresnel effect for edge glow
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 fresnelColor = mix(vec3(1.0, 1.0, 0.9), vec3(0.5, 0.7, 1.0), 0.5) * fresnel * 2.0;
    
    // Inner glow based on density
    float innerGlow = pow(density, 2.0) * 1.5;
    
    // ===== SUBATOMIC PARTICLES =====
    vec3 particles = subatomicParticles(distortedPos * 5.0, time, V) * 0.5;
    
    // ===== FINAL COLOR COMPOSITION =====
    vec3 finalColor = baseColor * (0.7 + 0.3 * innerGlow) + 
                     fresnelColor * 0.5 + 
                     particles;
    
    // Alpha based on density and view angle
    float alpha = mix(0.3, 0.9, density) * (0.7 + 0.3 * fresnel);
    alpha = clamp(alpha, 0.1, 0.95);
    
    // Apply HDR and tone mapping
    finalColor = finalColor / (finalColor + vec3(1.0));
    finalColor = pow(finalColor, vec3(1.0/2.2));  // Gamma correction
    
    gl_FragColor = vec4(finalColor, alpha);
}