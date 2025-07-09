// Rn.frag - GODLIKE Radon Radioactive Gas Shader
precision highp float;

// Uniforms
uniform float time;
uniform vec3 uCameraPos;
uniform vec3 uLightDirection;
uniform float uAtomicNumber;  // 86 for Radon

// Varyings
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDirection;

// Constants
#define M_PI 3.1415926535897932384626433832795

// ===== ADVANCED NOISE FUNCTIONS =====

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

    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;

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

// Radioactive decay effect for radon
vec3 radonDecayEffect(vec3 p, float time, vec3 normal) {
    // Base noise for radioactive patterns
    float n1 = fbm(p * 1.5 + time * 0.1, 4, 0.5);
    float n2 = fbm(p * 3.0 - time * 0.08, 4, 0.5);
    float n3 = fbm(p * 6.0 + time * 0.15, 4, 0.5);
    
    // Create pulsing radioactive patterns
    float decay = sin((p.x + n1) * 4.0 + time * 0.7) * 
                 sin((p.y + n2) * 4.5 + time * 0.8) * 
                 sin((p.z + n3) * 5.0 + time * 0.9);
    
    // Radon's characteristic colors (radioactive green and purple)
    vec3 radonColor1 = vec3(0.0, 0.8, 0.2);   // Radioactive green
    vec3 radonColor2 = vec3(0.7, 0.2, 0.8);   // Deep purple
    
    // Animate color shift between radioactive states
    float colorShift = 0.5 + 0.5 * sin(time * 0.5);
    vec3 decayColor = mix(radonColor1, radonColor2, colorShift);
    
    // Add some white-hot spots for alpha decay visualization
    vec3 alphaColor = vec3(1.0, 1.0, 0.9);
    float alphaSpots = pow(n3, 8.0) * (0.8 + 0.4 * sin(time * 2.0));
    
    return mix(decayColor, alphaColor, alphaSpots * 0.6) * (1.5 + decay * 0.8);
}

// Create radiation wave effect
vec3 radiationWaves(vec3 p, float time) {
    // Create expanding radiation waves
    float wave1 = sin(length(p) * 15.0 - time * 3.0) * 0.5 + 0.5;
    float wave2 = sin(length(p) * 20.0 - time * 5.0) * 0.5 + 0.5;
    
    // Make waves more defined and glowing
    float waves = wave1 * wave2;
    waves = pow(waves, 10.0) * 4.0;
    
    // Color for radiation waves (bright cyan-green)
    return vec3(0.4, 1.0, 0.6) * waves;
}

void main() {
    // Normalized vectors
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewDirection);
    vec3 L = normalize(uLightDirection);
    
    // ===== RADON DECAY CORE =====
    vec3 decay = radonDecayEffect(vWorldPosition * 0.8, time, N);
    
    // ===== RADIATION WAVES =====
    vec3 waves = radiationWaves(vWorldPosition * 1.5, time * 0.6);
    
    // ===== GLOW AND BLOOM =====
    // Base glow with radon's radioactive color
    float glow = pow(1.0 - abs(dot(N, V)), 4.0);
    vec3 glowColor = mix(
        vec3(0.0, 0.8, 0.3),  // Radioactive green
        vec3(0.7, 0.2, 0.8),  // Deep purple
        smoothstep(0.3, 0.7, glow)
    );
    
    // Inner core - bright and intense
    float dist = length(vWorldPosition);
    float core = smoothstep(0.7, 0.3, dist) * 4.0;
    
    // ===== FINAL COLOR COMPOSITION =====
    vec3 finalColor = decay * 1.8 + 
                     waves * 0.9 + 
                     glowColor * glow * 1.2;
    
    // Add core intensity with a white-hot center
    finalColor += vec3(1.0, 1.0, 0.9) * core * 0.5;
    
    // Alpha based on view angle and distance with radioactive pulsing
    float alphaPulse = 0.5 + 0.5 * sin(time * 1.5);
    float alpha = mix(0.55, 0.92, pow(glow, 0.6) * alphaPulse);
    alpha = clamp(alpha, 0.5, 0.98);
    
    // Add subtle radioactive flickering
    float flicker = 0.9 + 0.2 * fract(sin(time * 15.0) * 43758.5453);
    finalColor *= flicker;
    
    // Apply HDR and tone mapping
    finalColor = finalColor / (finalColor + vec3(1.0));
    finalColor = pow(finalColor, vec3(1.0/2.2));  // Gamma correction
    
    gl_FragColor = vec4(finalColor, alpha);
}