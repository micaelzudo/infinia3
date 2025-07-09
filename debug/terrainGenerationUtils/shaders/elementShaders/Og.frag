// Og.frag - Oganesson (Element 118) - GODLIKE Quantum Noble Gas Shader
precision highp float;

// Uniforms
uniform vec3 lightDirection;
uniform float time;
uniform vec3 uCameraPos;
uniform float uAtomicNumber; // 118 for Oganesson

// Constants
const float PI = 3.14159265359;
const float TAU = 6.28318530718;
const vec3 BASE_COLOR = vec3(0.7529, 0.7529, 0.7529);
const vec3 QUANTUM_GLOW = vec3(0.3, 0.6, 1.0); // Quantum blue glow
const vec3 DECAY_GLOW = vec3(1.0, 0.4, 0.6);   // Pinkish decay glow
const float HALF_LIFE = 0.45;                   // Faster decay for visual effect
const float QUANTUM_FLUCTUATION = 0.2;          // Intensity of quantum effects

// Varyings
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDirection;

// ===== ADVANCED NOISE FUNCTIONS =====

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

// Quantum Field Distortion
vec3 quantumFieldDistortion(vec3 p, float time) {
    float distortion = 0.0;
    vec3 offset = vec3(0.0);
    
    // Multiple octaves of distortion
    for(int i = 0; i < 3; i++) {
        float freq = pow(2.0, float(i));
        float amp = pow(0.5, float(i));
        offset += vec3(
            fbm(p * freq + time * 0.1, 3, 0.5),
            fbm(p * freq + vec3(10.0, 10.0, 10.0) + time * 0.1, 3, 0.5),
            fbm(p * freq + vec3(20.0, 20.0, 20.0) + time * 0.1, 3, 0.5)
        ) * amp * 0.2;
    }
    
    return p + offset;
}

// Subatomic Particle Effect
vec3 subatomicParticles(vec3 p, vec3 normal, float time) {
    vec3 particleColor = vec3(0.0);
    float particleDensity = 0.0;
    
    // Create particle density field
    for(int i = 0; i < 5; i++) {
        float fi = float(i);
        vec3 offset = vec3(
            sin(fi * 1.2 + time * 0.5) * 0.5,
            cos(fi * 1.7 + time * 0.3) * 0.5,
            sin(fi * 2.3 + time * 0.7) * 0.5
        );
        
        float dist = length(p - offset);
        float particle = smoothstep(0.3, 0.0, dist) * 0.5;
        particleDensity += particle;
    }
    
    // Blue glow for particles
    return mix(vec3(0.7, 0.8, 1.0), vec3(0.3, 0.5, 1.0), particleDensity) * particleDensity;
}

// Radioactive Decay Effect
vec3 radioactiveDecay(vec3 p, float time) {
    // Create decay pattern based on time and position
    float decayPattern = sin(p.x * 10.0 + time * 2.0) * 
                        sin(p.y * 12.0 + time * 1.7) * 
                        sin(p.z * 8.0 + time * 1.3);
    
    // Pulsing effect based on half-life
    float pulse = 0.5 + 0.5 * sin(time * (1.0 / RADIOACTIVE_HALF_LIFE) * TAU);
    
    // Create glowing cracks/veins
    float veins = smoothstep(0.7, 0.9, abs(decayPattern)) * pulse;
    
    // Yellow-green glow for radioactivity
    return vec3(0.7, 1.0, 0.3) * veins * 2.0;
}

void main() {
    // Normalize vectors
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(uCameraPos - vWorldPosition);
    vec3 lightDir = normalize(lightDirection);
    
        // ===== QUANTUM FIELD DISTORTION =====
    vec3 distortedPos = quantumFieldDistortion(vWorldPosition * 0.5, time);
    
    // ===== DENSITY AND CLOUD FORMATION =====
    // Multi-layered density with quantum fluctuations
    float timeFactor = time * 0.15;
    
    // Quantum foam base layer - creates cellular quantum structure
    float quantumFoam = fbm(distortedPos * 0.2, 4, 0.5) * 0.8;
    
    // Large scale quantum fluctuations
    float density1 = fbm(distortedPos * 0.08 + vec3(0.0, timeFactor * 0.15, 0.0), 4, 0.6);
    
    // Medium scale quantum entanglement patterns
    float density2 = fbm(distortedPos * 0.25 + vec3(timeFactor * 0.2, 0.0, 0.0), 3, 0.65);
    
    // Fine quantum foam details
    float density3 = fbm(distortedPos * 1.5 + vec3(0.0, 0.0, timeFactor * 0.3), 3, 0.7);
    
    // Combine densities with quantum foam influence
    float combinedDensity = (density1 * 0.4 + density2 * 0.35 + density3 * 0.25) * (0.7 + quantumFoam * 0.3);
    
    // Create density variations with quantum tunneling effect
    float densityVar = 0.25 + 0.75 * smoothstep(0.3, 0.7, combinedDensity);
    
    // ===== COLOR GRADIENTS =====
    // Base color with quantum state variations
    vec3 baseColor = mix(BASE_COLOR * 0.7, BASE_COLOR * 1.3, density1 * 0.5 + 0.5);
    
    // Quantum state superposition - color shifts between states
    float quantumState = 0.5 + 0.5 * sin(time * 0.3);
    vec3 quantumColor = mix(QUANTUM_GLOW, DECAY_GLOW, quantumState);
    
    // Quantum tunneling effect - creates glowing pathways
    float tunnelEffect = pow(smoothstep(0.4, 0.6, fract(density1 * 3.0 + time * 0.2)), 4.0);
    vec3 quantumTunnels = quantumColor * tunnelEffect * 1.5;
    
    // ===== SUBATOMIC PARTICLES =====
    vec3 particles = subatomicParticles(vWorldPosition * 2.0, normal, time);
    
    // ===== RADIOACTIVE DECAY =====
    vec3 decayEffect = radioactiveDecay(vWorldPosition * 3.0, time);
    
    // ===== LIGHTING =====
    // Fresnel effect for edge glow
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.0);
    vec3 edgeGlow = GLOW_COLOR * fresnel * 0.8;
    
    // Diffuse lighting (subtle for gas)
    float diffuse = max(dot(normal, lightDir), 0.0) * 0.3;
    
    // Back lighting (translucency)
    float backLight = pow(max(dot(normal, -lightDir), 0.0), 2.0) * 0.4;
    
    // ===== FINAL COLOR COMPOSITION =====
    vec3 finalColor = vec3(0.0);
    
    // Base color with quantum state influence
    finalColor += baseColor * (0.15 + diffuse * 0.7 + backLight * 0.5);
    
    // Add quantum tunneling pathways
    finalColor += quantumTunnels * 0.8;
    
    // Add particle effects with quantum state influence
    finalColor += particles * (0.6 + quantumState * 0.4);
    
    // Enhance decay effect based on quantum state
    finalColor += decayEffect * (1.0 + quantumState * 0.5);
    
    // Quantum edge glow - pulses with quantum fluctuations
    finalColor += edgeGlow * (0.7 + 0.3 * sin(time * 0.5 + quantumState * PI));
    
    // Quantum fluctuation pulsing
    float quantumPulse = 0.9 + 0.1 * sin(time * 0.8) + 0.05 * sin(time * 2.1);
    finalColor *= quantumPulse;
    
    // ===== ALPHA CHANNEL =====
    // Base alpha with quantum fluctuations
    float alpha = mix(0.25, 0.95, densityVar);
    
    // Quantum edge definition - more defined at quantum state boundaries
    alpha = mix(alpha, 1.0, fresnel * 0.6);
    
    // Add quantum tunneling transparency
    alpha = mix(alpha, 0.7, tunnelEffect * 0.4);
    
    // Pulsing with quantum rhythm
    float alphaPulse = 0.9 + 0.1 * sin(time * 0.25) + 0.05 * sin(time * 1.7);
    alpha *= alphaPulse;
    
    // Final output with premultiplied alpha and HDR tonemapping
    vec3 hdrColor = finalColor * alpha;
    // Simple reinhard tonemapping
    hdrColor = hdrColor / (hdrColor + 1.0);
    // Gamma correction
    hdrColor = pow(hdrColor, vec3(1.0/2.2));
    
    gl_FragColor = vec4(hdrColor, alpha);
}