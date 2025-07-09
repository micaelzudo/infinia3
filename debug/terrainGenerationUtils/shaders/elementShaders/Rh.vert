// Rh.vert - GODLIKE Rhodium Metal Shader (Transition Metal)

// Varyings for fragment shader
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDirection;
varying vec3 vTangent;
varying vec3 vBitangent;
varying vec2 vUv;

// Uniforms
uniform float time;
uniform vec3 uCameraPos;

// ===== ADVANCED NOISE FUNCTIONS =====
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
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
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

// Vertex displacement function for metal surface
vec3 metalDisplacement(vec3 pos, vec3 normal, float time) {
    // Base noise for large-scale structure
    float noise1 = fbm(pos * 0.5, 3, 0.5) * 0.1;
    
    // Fine detail noise
    float noise2 = fbm(pos * 3.0 + vec3(time * 0.1), 4, 0.5) * 0.03;
    
    // Directional noise for brushed metal effect
    vec3 dirNoise = vec3(
        fbm(pos * 2.0 + vec3(10.0), 3, 0.5),
        fbm(pos * 2.0 + vec3(20.0), 3, 0.5),
        fbm(pos * 2.0 + vec3(30.0), 3, 0.5)
    );
    
    // Create brushed metal direction
    vec3 brushDir = normalize(dirNoise);
    
    // Combine noises with brush direction
    float displacement = (noise1 * 0.7 + noise2 * 0.3) * 0.2;
    
    // Add subtle movement over time
    float timeEffect = sin(time * 0.5) * 0.05;
    
    return pos + normal * displacement + brushDir * timeEffect * 0.1;
}

void main() {
    // Pass through UV coordinates
    vUv = uv;
    
    // Generate tangent and bitangent for normal mapping
    vec3 objectNormal = normalize(normal);
    vec3 objectTangent = vec3(1.0, 0.0, 0.0); // Default tangent
    
    // Generate a consistent tangent if normal is not pointing up
    if (abs(objectNormal.y) > 0.999) {
        objectTangent = vec3(0.0, 0.0, 1.0);
    }
    
    // Calculate bitangent
    vec3 objectBitangent = cross(objectNormal, objectTangent);
    objectTangent = cross(objectBitangent, objectNormal);
    
    // Apply vertex displacement
    vec3 displacedPosition = metalDisplacement(position, objectNormal, time);
    
    // Calculate world position
    vec4 worldPosition = modelMatrix * vec4(displacedPosition, 1.0);
    vWorldPosition = worldPosition.xyz;
    
    // Transform normal, tangent, and bitangent to world space
    mat3 normalMatrix = transpose(inverse(mat3(modelMatrix)));
    vNormal = normalize(normalMatrix * objectNormal);
    vTangent = normalize(normalMatrix * objectTangent);
    vBitangent = normalize(normalMatrix * objectBitangent);
    
    // Calculate view direction in world space
    vViewDirection = normalize(uCameraPos - worldPosition.xyz);
    
    // Final position in clip space
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
    
    // Add depth offset for better depth precision
    float depthOffset = fbm(displacedPosition * 10.0, 2, 0.5) * 0.001;
    gl_Position.z += depthOffset;
}