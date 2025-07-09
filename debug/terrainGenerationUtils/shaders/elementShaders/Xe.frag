// Xe.frag - GODLIKE Xenon Plasma Shader
precision highp float;

// Constants
#define M_PI 3.1415926535897932384626433832795

// Uniforms
uniform float time;
uniform vec3 uCameraPos;
uniform vec3 uLightDirection;
uniform float uAtomicNumber;  // 54 for Xenon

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

// Modulo 289
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }

// Permutation polynomial
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }

// Gradient function
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

// 3D Simplex Noise
float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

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
    vec3 x3 = x0 - D.yyy;

    // Permutations
    i = mod289(i);
    vec4 p = permute(
        permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
        + i.x + vec4(0.0, i1.x, i2.x, 1.0));

    // Gradients: 7x7 points over a square, mapped onto an octahedron.
    float n_ = 0.142857142857; // 1.0/7.0
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  // mod(p,7*7)

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);    // mod(j,N)

    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    // Normalise gradients
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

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

// Plasma effect for xenon's violet glow
vec3 xenonPlasma(vec3 p, float time, vec3 normal) {
    // Base noise for plasma
    float n1 = fbm(p * 1.8 + time * 0.12, 4, 0.5);
    float n2 = fbm(p * 3.6 - time * 0.18, 4, 0.5);
    float n3 = fbm(p * 7.2 + time * 0.2, 4, 0.5);
    
    // Create flowing plasma patterns
    float plasma = sin((p.x + n1) * 3.0 + time * 0.7) * 
                  sin((p.y + n2) * 3.5 + time * 0.8) * 
                  sin((p.z + n3) * 4.0 + time * 0.9);
    
    // Xenon's characteristic violet glow
    vec3 xenonColor1 = vec3(0.5, 0.2, 0.8);   // Deep violet
    vec3 xenonColor2 = vec3(0.8, 0.5, 1.0);   // Bright lavender
    
    // Animate color shift
    float colorShift = 0.5 + 0.5 * sin(time * 0.2);
    vec3 plasmaColor = mix(xenonColor1, xenonColor2, colorShift);
    
    // Add some blue-white for excited state
    vec3 excitedColor = vec3(0.8, 0.9, 1.0);
    float excited = pow(n3, 7.0) * (0.7 + 0.3 * sin(time * 1.8));
    
    return mix(plasmaColor, excitedColor, excited * 0.5) * (1.4 + plasma * 0.8);
}

// Create ion trails effect for xenon
vec3 xenonTrails(vec3 p, float time) {
    // Create flowing trails
    float trail1 = sin(p.x * 7.0 + time * 1.0) * 
                  sin(p.y * 11.0 + time * 1.3) * 
                  sin(p.z * 9.0 + time * 1.6);
    
    float trail2 = sin(p.x * 5.0 - time * 0.9) * 
                  sin(p.y * 9.0 + time * 1.1) * 
                  sin(p.z * 7.0 - time * 1.4);
    
    // Make trails more defined
    float trails = max(0.0, trail1 * 0.5 + 0.5) * max(0.0, trail2 * 0.5 + 0.5);
    trails = pow(trails, 12.0) * 3.0;
    
    // Soft violet-white for ion trails
    return vec3(0.9, 0.85, 1.0) * trails;
}

void main() {
    // Normalized vectors
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDirection);
    vec3 L = normalize(uLightDirection);
    
        // ===== XENON PLASMA CORE =====
    vec3 plasma = xenonPlasma(vWorldPosition * 0.7, time, N);
    
    // ===== ION TRAILS =====
    vec3 trails = xenonTrails(vWorldPosition * 2.0, time * 0.35);
    
    // ===== GLOW AND BLOOM =====
    // Base glow with xenon's violet color
    float glow = pow(1.0 - abs(dot(N, V)), 3.0);
    vec3 glowColor = mix(
        vec3(0.6, 0.3, 1.0),  // Bright violet
        vec3(0.3, 0.1, 0.8),  // Deep purple
        smoothstep(0.3, 0.7, glow)
    );
    
    // Inner core - bright and intense
    float dist = length(vWorldPosition);
    float core = smoothstep(0.7, 0.3, dist) * 3.5;
    
    // ===== FINAL COLOR COMPOSITION =====
    vec3 finalColor = plasma * 1.7 + 
                     trails * 0.7 + 
                     glowColor * glow * 0.9;
    
    // Add core intensity with a white-hot center
    finalColor += vec3(1.0, 0.98, 1.0) * core * 0.4;
    
    // Alpha based on view angle and distance
    float alpha = mix(0.5, 0.94, pow(glow, 0.7));
    alpha = clamp(alpha, 0.4, 0.96);
    
    // Apply HDR and tone mapping
    finalColor = finalColor / (finalColor + vec3(1.0));
    finalColor = pow(finalColor, vec3(1.0/2.2));  // Gamma correction
    
    gl_FragColor = vec4(finalColor, alpha);
}