// Kr.frag - GODLIKE Krypton Plasma Shader
precision highp float;

// Uniforms
uniform float time;
uniform vec3 uCameraPos;
uniform vec3 uLightDirection;
uniform float uAtomicNumber;  // 36 for Krypton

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
    i = mod289(i);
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

// Plasma effect for krypton's ethereal glow
vec3 kryptonPlasma(vec3 p, float time, vec3 normal) {
    // Base noise for plasma
    float n1 = fbm(p * 2.0 + time * 0.15, 4, 0.5);
    float n2 = fbm(p * 4.0 - time * 0.2, 4, 0.5);
    float n3 = fbm(p * 8.0 + time * 0.25, 4, 0.5);
    
    // Create flowing plasma patterns
    float plasma = sin((p.x + n1) * 3.5 + time * 0.8) * 
                  sin((p.y + n2) * 4.0 + time * 0.9) * 
                  sin((p.z + n3) * 5.0 + time * 1.0);
    
    // Krypton's characteristic blue-green glow
    vec3 kryptonColor1 = vec3(0.2, 0.8, 0.9);   // Bright cyan-blue
    vec3 kryptonColor2 = vec3(0.0, 0.5, 0.8);   // Deep blue
    
    // Animate color shift
    float colorShift = 0.5 + 0.5 * sin(time * 0.25);
    vec3 plasmaColor = mix(kryptonColor1, kryptonColor2, colorShift);
    
    // Add some white for excited state
    vec3 excitedColor = vec3(0.9, 0.95, 1.0);
    float excited = pow(n3, 6.0) * (0.8 + 0.2 * sin(time * 2.0));
    
    return mix(plasmaColor, excitedColor, excited * 0.6) * (1.3 + plasma * 0.7);
}

// Create ethereal wisps effect
vec3 etherealWisps(vec3 p, float time) {
    // Create flowing wisps
    float wisp1 = sin(p.x * 8.0 + time * 1.2) * 
                 sin(p.y * 12.0 + time * 1.5) * 
                 sin(p.z * 10.0 + time * 1.8);
    
    float wisp2 = sin(p.x * 6.0 - time * 1.0) * 
                 sin(p.y * 10.0 + time * 1.3) * 
                 sin(p.z * 8.0 - time * 1.6);
    
    // Make wisps more defined
    float wisps = max(0.0, wisp1 * 0.5 + 0.5) * max(0.0, wisp2 * 0.5 + 0.5);
    wisps = pow(wisps, 10.0) * 2.5;
    
    // Soft white with blue tint for wisps
    return vec3(0.85, 0.95, 1.0) * wisps;
}

void main() {
    // Normalized vectors
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDirection);
    vec3 L = normalize(uLightDirection);
    
    // ===== PLASMA CORE =====
    vec3 plasma = kryptonPlasma(vWorldPosition * 0.6, time, N);
    
    // ===== ETHEREAL WISPS =====
    vec3 wisps = etherealWisps(vWorldPosition * 2.5, time * 0.4);
    
    // ===== GLOW AND BLOOM =====
    // Base glow
    float glow = pow(1.0 - abs(dot(N, V)), 2.5);
    vec3 glowColor = mix(
        vec3(0.2, 0.8, 0.9),  // Bright cyan-blue
        vec3(0.0, 0.4, 0.8),  // Deep blue
        smoothstep(0.3, 0.7, glow)
    );
    
    // Inner core - bright and intense
    float dist = length(vWorldPosition);
    float core = smoothstep(0.7, 0.3, dist) * 3.0;
    
    // ===== FINAL COLOR COMPOSITION =====
    vec3 finalColor = plasma * 1.5 + 
                     wisps * 0.6 + 
                     glowColor * glow * 0.8;
    
    // Add core intensity
    finalColor += vec3(0.9, 1.0, 1.0) * core * 0.3;
    
    // Alpha based on view angle and distance
    float alpha = mix(0.5, 0.92, pow(glow, 0.6));
    alpha = clamp(alpha, 0.4, 0.95);
    
    // Apply HDR and tone mapping
    finalColor = finalColor / (finalColor + vec3(1.0));
    finalColor = pow(finalColor, vec3(1.0/2.2));  // Gamma correction
    
    gl_FragColor = vec4(finalColor, alpha);
}