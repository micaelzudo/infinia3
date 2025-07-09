// Og.vert - Oganesson (Element 118) - Advanced Quantum Noble Gas

// Uniforms
uniform float time;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;

// Attributes
attribute vec3 position;
attribute vec3 normal;

// Varyings
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDirection;

// ===== ADVANCED VERTEX ANIMATION =====

// Simplex noise function for vertex animation
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

// 3D Simplex Noise
float snoise(vec3 v) {
    const vec2 C = vec2(1.0/6.0, 1.0/3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    // First corner
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    // Other corners
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    // x0 = x0 - 0.0 + 0.0 * C.xxx;
    // x1 = x0 - i1  + 1.0 * C.xxx;
    // x2 = x0 - i2  + 2.0 * C.xxx;
    // x3 = x0 - 1.0 + 3.0 * C.xxx;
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
    // The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
    float n_ = 0.142857142857; // 1.0/7.0
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);    // mod(j,N)

    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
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

// Quantum field distortion function
vec3 quantumFieldDistortion(vec3 pos, float time) {
    // Base quantum foam - creates cellular quantum structure
    float qf1 = snoise(pos * 0.3) * 0.3;
    float qf2 = snoise(pos * 1.0 + time * 0.1) * 0.2;
    
    // Quantum fluctuation waves
    float wave1 = sin(pos.x * 1.5 + time * 0.7) * 
                 sin(pos.y * 1.8 + time * 0.5) * 
                 sin(pos.z * 2.1 + time * 0.3) * 0.15;
    
    // Higher frequency quantum noise
    float hfNoise = snoise(pos * 4.0 - time * 0.2) * 0.1;
    
    // Combine distortions
    vec3 distortion = vec3(
        qf1 + wave1 * 0.7 + hfNoise,
        qf2 + wave1 * 0.5 + hfNoise * 1.2,
        qf1 * 0.7 + wave1 * 0.8 + hfNoise * 0.8
    );
    
    // Add quantum tunneling effect - random spikes
    float spike = pow(snoise(pos * 10.0 + time * 0.5), 8.0) * 0.3;
    distortion += normalize(pos) * spike * (0.8 + 0.5 * sin(time * 2.0));
    
    return distortion;
}

// Vertex displacement function with quantum effects
vec3 quantumDisplacement(vec3 pos, vec3 norm, float time) {
    // Base quantum field distortion
    vec3 qDistortion = quantumFieldDistortion(pos * 1.5, time) * 0.4;
    
    // Time-varying parameters
    float t1 = time * 0.15;
    float t2 = time * 0.23;
    
    // Multi-frequency noise for organic movement
    float n1 = snoise(pos * 0.8 + vec3(t1, t2, -t1)) * 0.2;
    float n2 = snoise(pos * 2.0 - vec3(t2, -t1, t1*0.7)) * 0.1;
    float n3 = snoise(pos * 5.0 + vec3(t1*0.3, t2*0.7, t1*0.5)) * 0.05;
    
    // Combine with quantum distortion
    vec3 displacement = qDistortion + (n1 + n2 + n3) * norm;
    
    // Add subtle pulsing with multiple frequencies
    float pulse1 = 1.0 + 0.03 * sin(time * 1.5);
    float pulse2 = 1.0 + 0.02 * sin(time * 3.2 + pos.x * 2.0);
    
    return pos + displacement * pulse1 * pulse2;
}

// Function to calculate normal from displacement
vec3 calculateNormal(vec3 pos, vec3 norm, float time) {
    // Sample nearby points for normal calculation
    const float delta = 0.01;
    
    vec3 pX = pos + vec3(delta, 0, 0);
    vec3 pY = pos + vec3(0, delta, 0);
    vec3 pZ = pos + vec3(0, 0, delta);
    
    // Get displaced positions
    vec3 dPos = quantumDisplacement(pos, norm, time);
    vec3 dX = quantumDisplacement(pX, norm, time);
    vec3 dY = quantumDisplacement(pY, norm, time);
    vec3 dZ = quantumDisplacement(pZ, norm, time);
    
    // Calculate tangent vectors
    vec3 tangentX = normalize((dX - dPos) / delta);
    vec3 tangentY = normalize((dY - dPos) / delta);
    vec3 tangentZ = normalize((dZ - dPos) / delta);
    
    // Calculate normal using cross product
    return normalize(cross(tangentX, tangentY) + 
                   cross(tangentY, tangentZ) + 
                   cross(tangentZ, tangentX));
}

void main() {
    // Normalize normal
    vec3 objectNormal = normalize(normal);
    
    // Apply quantum displacement to position with normal for better shaping
    vec3 displacedPosition = quantumDisplacement(position, objectNormal, time);
    
    // Calculate world position
    vec4 worldPosition = modelViewMatrix * vec4(displacedPosition, 1.0);
    vWorldPosition = worldPosition.xyz;
    
    // Calculate accurate normal based on displacement
    vec3 displacedNormal = calculateNormal(position, objectNormal, time);
    vNormal = normalize(normalMatrix * displacedNormal);
    
    // Calculate view direction in camera space
    vViewDirection = -worldPosition.xyz;
    
    // Add quantum jitter for particle-like effect
    float jitter = fract(sin(dot(position.xy, vec2(12.9898, 78.233))) * 43758.5453);
    jitter = (jitter - 0.5) * 0.002 * (1.0 + sin(time * 2.0 + position.x * 10.0));
    worldPosition.xyz += vNormal * jitter * 2.0;
    
    // Final position in clip space with perspective correction
    gl_Position = projectionMatrix * worldPosition;
    
    // Add quantum depth effect (pseudo-parallax)
    float depthEffect = 1.0 - smoothstep(0.0, 1.0, length(vViewDirection) * 0.1);
    gl_Position.z += depthEffect * 0.1 * (snoise(position * 5.0 + time * 0.5) * 2.0 - 1.0);
}