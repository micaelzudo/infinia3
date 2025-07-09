// Ar.frag - GODLIKE Argon Plasma Shader
precision highp float;

// Uniforms
uniform float time;
uniform vec3 uCameraPos;
uniform vec3 uLightDirection;
uniform float uAtomicNumber;  // 18 for Argon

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

// Plasma effect for argon's characteristic purple glow
vec3 argonPlasma(vec3 p, float time, vec3 normal) {
    // Base noise for plasma
    float n1 = fbm(p * 2.0 + time * 0.2, 4, 0.5);
    float n2 = fbm(p * 4.0 - time * 0.3, 4, 0.5);
    float n3 = fbm(p * 8.0 + time * 0.15, 4, 0.5);
    
    // Create flowing plasma patterns
    float plasma = sin((p.x + n1) * 4.0 + time * 0.7) * 
                  sin((p.y + n2) * 5.0 + time * 0.9) * 
                  sin((p.z + n3) * 6.0 + time * 1.1);
    
    // Argon's characteristic purple glow
    vec3 argonColor1 = vec3(0.58, 0.44, 0.86);  // Soft purple
    vec3 argonColor2 = vec3(0.9, 0.6, 1.0);     // Pinkish purple
    
    // Animate color shift
    float colorShift = 0.5 + 0.5 * sin(time * 0.3);
    vec3 plasmaColor = mix(argonColor1, argonColor2, colorShift);
    
    // Add some blue for excited state
    vec3 excitedColor = vec3(0.4, 0.5, 1.0);
    float excited = pow(n3, 4.0) * (0.7 + 0.3 * sin(time * 1.5));
    
    return mix(plasmaColor, excitedColor, excited * 0.4) * (1.2 + plasma * 0.5);
}

// Create ion trails effect
vec3 ionTrails(vec3 p, float time) {
    // Create flowing trails
    float trail1 = sin(p.x * 10.0 + time * 2.0) * 
                  sin(p.y * 15.0 + time * 1.7) * 
                  sin(p.z * 12.0 + time * 2.3);
    
    float trail2 = sin(p.x * 8.0 - time * 1.5) * 
                  sin(p.y * 12.0 + time * 2.1) * 
                  sin(p.z * 10.0 - time * 1.8);
    
    // Make trails more defined
    float trails = max(0.0, trail1 * 0.5 + 0.5) * max(0.0, trail2 * 0.5 + 0.5);
    trails = pow(trails, 8.0) * 2.0;
    
    // Slightly blue-tinged white for ion trails
    return vec3(0.8, 0.85, 1.0) * trails;
}

void main() {
    // Normalized vectors
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDirection);
    vec3 L = normalize(uLightDirection);
    
    // ===== PLASMA CORE =====
    vec3 plasma = argonPlasma(vWorldPosition * 0.5, time, N);
    
    // ===== ION TRAILS =====
    vec3 trails = ionTrails(vWorldPosition * 3.0, time * 0.5);
    
    // ===== GLOW AND BLOOM =====
    // Base glow
    float glow = pow(1.0 - abs(dot(N, V)), 3.0);
    vec3 glowColor = mix(
        vec3(0.8, 0.6, 1.0),  // Soft purple
        vec3(0.5, 0.4, 1.0),  // Deeper purple
        smoothstep(0.3, 0.7, glow)
    );
    
    // Inner core - bright and intense
    float dist = length(vWorldPosition);
    float core = smoothstep(0.7, 0.3, dist) * 2.5;
    
    // ===== FINAL COLOR COMPOSITION =====
    vec3 finalColor = plasma * 1.8 + 
                     trails * 0.8 + 
                     glowColor * glow * 0.6;
    
    // Add core intensity
    finalColor += vec3(1.0, 0.9, 1.0) * core * 0.4;
    
    // Alpha based on view angle and distance
    float alpha = mix(0.5, 0.95, pow(glow, 0.7));
    alpha = clamp(alpha, 0.4, 0.98);
    
    // Apply HDR and tone mapping
    finalColor = finalColor / (finalColor + vec3(1.0));
    finalColor = pow(finalColor, vec3(1.0/2.2));  // Gamma correction
    
    gl_FragColor = vec4(finalColor, alpha);
}