// Os.vert - Osmium (Element 76) - Advanced Metallic/Crystalline Vertex Shader

// Uniforms
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;
uniform float time;

// Attributes
attribute vec3 position;
attribute vec3 normal;

// Varyings
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDirection;

// ===== ADVANCED VERTEX DISPLACEMENT =====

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

// Crystal lattice displacement
vec3 crystalDisplacement(vec3 pos, vec3 norm, float time) {
    // Base noise for subtle surface variation
    float noise1 = fbm(pos * 2.0 + time * 0.1, 3, 0.5) * 0.05;
    
    // Crystal structure pattern (hexagonal lattice)
    float scale = 5.0;
    vec3 p = pos * scale;
    
    // Create hexagonal grid
    vec3 fp = fract(p) - 0.5;
    vec3 ip = floor(p);
    
    // Find closest grid point
    float minDist = 1.0;
    vec3 closest = vec3(0.0);
    
    for(int x = -1; x <= 1; x++) {
        for(int y = -1; y <= 1; y++) {
            for(int z = -1; z <= 1; z++) {
                vec3 cell = vec3(x, y, z);
                vec3 point = vec3(
                    x + 0.5 * mod(ip.y + ip.z, 2.0),
                    y,
                    z + 0.5 * mod(ip.x + ip.z, 2.0)
                );
                
                // Hexagonal pattern in XZ plane
                point.xz = point.xz * vec2(1.0, 1.732) * 0.5;
                
                vec3 diff = (point + ip) / scale - pos;
                float dist = length(diff);
                
                if (dist < minDist) {
                    minDist = dist;
                    closest = diff;
                }
            }
        }
    }
    
    // Displace vertices toward crystal lattice points
    float crystalStrength = smoothstep(0.3, 0.1, minDist * scale) * 0.05;
    vec3 crystalOffset = normalize(closest) * crystalStrength;
    
    // Combine noise and crystal displacement
    return pos + norm * (noise1 + crystalStrength * 0.5) + crystalOffset * 0.5;
}

void main() {
    // Apply crystal lattice displacement
    vec3 displacedPos = crystalDisplacement(position, normalize(normal), time);
    
    // Calculate world position
    vec4 worldPosition = modelViewMatrix * vec4(displacedPos, 1.0);
    vWorldPosition = worldPosition.xyz;
    
    // Calculate view direction in camera space
    vViewDirection = -worldPosition.xyz;
    
    // Transform normal to view space
    vNormal = normalize(normalMatrix * normal);
    
    // Final position in clip space
    gl_Position = projectionMatrix * worldPosition;
}