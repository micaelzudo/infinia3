// Ne.frag - GODLIKE Neon Plasma Shader
precision highp float;

// Uniforms
uniform float time;
uniform vec3 uCameraPos;
uniform vec3 uLightDirection;
uniform float uAtomicNumber;  // 10 for Neon

// Varyings
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDirection;

// ===== ADVANCED NOISE FUNCTIONS =====

// Hash function for noise
vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
}

// 3D Simplex Noise
float snoise(vec3 v) {
    const vec3 C = vec3(1.0/6.0, 1.0/3.0, 2.0/3.0);
    
    // First corner
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    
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
    vec4 p = permute(permute(permute(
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

// Plasma effect for neon glow
vec3 plasmaEffect(vec3 p, float time, vec3 normal) {
    // Base noise for plasma
    float n1 = fbm(p * 2.0 + time * 0.3, 4, 0.5);
    float n2 = fbm(p * 4.0 - time * 0.2, 4, 0.5);
    float n3 = fbm(p * 8.0 + time * 0.1, 4, 0.5);
    
    // Create flowing plasma patterns
    float plasma = sin((p.x + n1) * 5.0 + time) * 
                  sin((p.y + n2) * 7.0 + time * 1.3) * 
                  sin((p.z + n3) * 6.0 + time * 0.7);
    
    // Neon colors - characteristic orange-red of neon signs
    vec3 neonColor1 = vec3(1.0, 0.2, 0.1);  // Bright red
    vec3 neonColor2 = vec3(1.0, 0.6, 0.1);  // Orange
    
    // Animate color shift
    float colorShift = 0.5 + 0.5 * sin(time * 0.5);
    vec3 neonColor = mix(neonColor1, neonColor2, colorShift);
    
    // Add some blue-purple for excited state
    vec3 excitedColor = vec3(0.8, 0.2, 1.0);
    float excited = pow(n3, 3.0) * (0.5 + 0.5 * sin(time * 2.0));
    
    return mix(neonColor, excitedColor, excited * 0.3) * (1.0 + plasma * 0.5);
}

// Electric discharge effect
vec3 electricEffect(vec3 p, float time, vec3 viewDir) {
    // Create jagged lightning-like patterns
    float t = time * 0.5;
    float n1 = fbm(p * 10.0 + t, 3, 0.7);
    float n2 = fbm(p * 20.0 - t * 1.3, 3, 0.7);
    
    // Create branching patterns
    float discharge = pow(abs(n1 - n2), 5.0) * 10.0;
    discharge = smoothstep(0.7, 1.0, discharge);
    
    // Blue-white color for electric discharge
    return vec3(0.7, 0.8, 1.0) * discharge * 2.0;
}

void main() {
    // Normalized vectors
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDirection);
    vec3 L = normalize(uLightDirection);
    
    // ===== PLASMA EFFECT =====
    vec3 plasma = plasmaEffect(vWorldPosition * 0.5, time, N);
    
    // ===== ELECTRIC DISCHARGE =====
    vec3 electricity = electricEffect(vWorldPosition * 2.0, time, V);
    
    // ===== GLOW AND BLOOM =====
    // Base glow
    float glow = pow(1.0 - abs(dot(N, V)), 2.0);
    vec3 glowColor = mix(
        vec3(1.0, 0.4, 0.2),  // Warm orange
        vec3(1.0, 0.8, 0.9),  // Pinkish white
        smoothstep(0.3, 0.7, glow)
    );
    
    // Inner core - bright and intense
    float dist = length(vWorldPosition);
    float core = smoothstep(0.7, 0.3, dist) * 2.0;
    
    // ===== FINAL COLOR COMPOSITION =====
    vec3 finalColor = plasma * 2.0 + 
                     electricity * 1.5 + 
                     glowColor * glow * 0.5;
    
    // Add core intensity
    finalColor += vec3(1.0, 0.9, 0.7) * core * 0.5;
    
    // Alpha based on view angle and distance
    float alpha = mix(0.4, 0.9, glow * 0.5 + 0.5);
    alpha = clamp(alpha, 0.3, 0.95);
    
    // Apply HDR and tone mapping
    finalColor = finalColor / (finalColor + vec3(1.0));
    finalColor = pow(finalColor, vec3(1.0/2.2));  // Gamma correction
    
    gl_FragColor = vec4(finalColor, alpha);
}