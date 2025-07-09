// Pd.frag - GODLIKE Palladium Metal Shader (Platinum Group Metal)
precision highp float;

// Uniforms
uniform vec3 lightDirection;
uniform vec3 uCameraPos;
uniform float time;
uniform float uAtomicNumber; // 46 for Palladium

// Palladium properties
const vec3 BASE_COLOR = vec3(0.8, 0.8, 0.8); // Silvery-white with a slight warm tint
const float METALLIC = 0.95;                 // Highly reflective
const float ROUGHNESS = 0.25;                // Slightly rougher than rhodium
const float ANISOTROPY = 0.6;                // Moderate anisotropic reflection
const vec3 OXIDATION_COLOR = vec3(0.7, 0.7, 0.6); // Slight yellowing when oxidized
const float IOR = 2.33;                      // Index of refraction for Pd

// Element-specific color
const vec3 baseColor = vec3(0.6980, 0.1333, 0.1333);

// Varyings
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying vec3 vViewDirection;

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

// Thin film interference approximation
vec3 thinFilmInterference(float NdotV, float thickness, vec3 baseColor) {
    // Approximate thin film interference with a simple sinusoid
    float interference = 0.5 + 0.5 * cos(NdotV * 10.0 + thickness * 10.0 + time * 0.5);
    interference = pow(interference, 5.0) * 0.3;
    
    // Create iridescent colors
    vec3 iridescent = 0.5 + 0.5 * cos(6.28318 * (thickness * 2.0 + vec3(0.0, 0.33, 0.67)));
    
    // Blend with base color
    return mix(baseColor, iridescent, interference * 0.5);
}

// GGX/Towbridge-Reitz normal distribution function
float D_GGX(float NdotH, float roughness) {
    float a = roughness * roughness;
    float a2 = a * a;
    float NdotH2 = NdotH * NdotH;
    float denom = (NdotH2 * (a2 - 1.0) + 1.0);
    return a2 / (3.14159 * denom * denom);
}

// Schlick-GGX geometry function
float G_SchlickGGX(float NdotV, float roughness) {
    float r = (roughness + 1.0);
    float k = (r*r) / 8.0;
    return NdotV / (NdotV * (1.0 - k) + k);
}

// Smith's method for geometry term
float G_Smith(vec3 N, vec3 V, vec3 L, float roughness) {
    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, L), 0.0);
    float ggx1 = G_SchlickGGX(NdotV, roughness);
    float ggx2 = G_SchlickGGX(NdotL, roughness);
    return ggx1 * ggx2;
}

// Fresnel-Schlick approximation with IOR
vec3 F_Schlick(float cosTheta, vec3 F0, float roughness) {
    return F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(1.0 - cosTheta, 5.0);
}

// Anisotropic GGX distribution
float D_GGX_Aniso(float NdotH, float HdotX, float HdotY, float ax, float ay) {
    float X = HdotX / ax;
    float Y = HdotY / ay;
    float denom = X*X + Y*Y + NdotH*NdotH;
    return 1.0 / (3.14159 * ax * ay * denom * denom);
}

// Anisotropic visibility function
float V_SmithGGXCorrelated_Aniso(float NdotV, float VdotX, float VdotY, float ax, float ay) {
    float GGXV = NdotV * length(vec3(ax * VdotX, ay * VdotY, NdotV));
    float GGXL = NdotV * length(vec3(ax * 1.0, ay * 1.0, NdotV));
    return 0.5 / (GGXV + GGXL);
}

// Anisotropic specular highlight with physically-based parameters
vec3 anisotropicSpecular(
    vec3 N, vec3 V, vec3 L, 
    vec3 X, vec3 Y, 
    vec3 specColor, 
    float roughness, float anisotropy) {
    
    vec3 H = normalize(V + L);
    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, L), 0.0);
    float NdotH = max(dot(N, H), 0.0);
    float HdotX = dot(H, X);
    float HdotY = dot(H, Y);
    float VdotX = dot(V, X);
    float VdotY = dot(V, Y);
    
    // Anisotropic roughness
    float aspect = sqrt(1.0 - 0.9 * anisotropy);
    float ax = max(0.001, roughness * roughness / aspect);
    float ay = max(0.001, roughness * roughness * aspect);
    
    // Distribution
    float D = D_GGX_Aniso(NdotH, HdotX, HdotY, ax, ay);
    
    // Fresnel with IOR
    vec3 F0 = vec3(pow((1.0 - IOR) / (1.0 + IOR), 2.0));
    F0 = mix(F0, specColor, METALLIC);
    vec3 F = F_Schlick(max(dot(H, V), 0.0), F0, roughness);
    
    // Visibility
    float V_aniso = V_SmithGGXCorrelated_Aniso(NdotV, VdotX, VdotY, ax, ay);
    
    return (D * V_aniso) * F * NdotL;
}

void main() {
    // Normal and view vectors
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uCameraPos - vWorldPosition);
    vec3 L = normalize(lightDirection);
    
    // Generate consistent tangent space for anisotropic effects
    vec3 worldDeriv = normalize(vec3(
        snoise(vWorldPosition + vec3(0.1, 0.0, 0.0)) - snoise(vWorldPosition - vec3(0.1, 0.0, 0.0)),
        snoise(vWorldPosition + vec3(0.0, 0.1, 0.0)) - snoise(vWorldPosition - vec3(0.0, 0.1, 0.0)),
        snoise(vWorldPosition + vec3(0.0, 0.0, 0.1)) - snoise(vWorldPosition - vec3(0.0, 0.0, 0.1))
    ));
    
    // Create tangent and bitangent for anisotropic effects
    vec3 T = normalize(cross(N, worldDeriv));
    vec3 B = normalize(cross(N, T));
    
    // Multi-scale surface details with better noise
    float microDetail = fbm(vWorldPosition * 100.0, 4, 0.5) * 0.02;
    float mediumDetail = fbm(vWorldPosition * 25.0, 3, 0.6) * 0.05;
    float largeDetail = fbm(vWorldPosition * 6.0, 3, 0.7) * 0.1;
    
    // Oxidation/tarnish pattern with more realistic distribution
    float oxidation = smoothstep(0.5, 0.8, fbm(vWorldPosition * 1.8 + N * 0.5, 3, 0.6));
    float oxidationAmount = oxidation * 0.3; // Less oxidation for palladium
    
    // Time-based dynamic effects (subtle movement in the metal)
    float timeFactor = time * 0.08;
    float dynamicEffect = sin((vWorldPosition.x + vWorldPosition.z) * 8.0 + timeFactor) * 0.01;
    
    // Surface roughness variations with more detail
    float roughness = ROUGHNESS * (0.85 + fbm(vWorldPosition * 4.0, 3, 0.5) * 0.3);
    
    // Base color with oxidation and thin film interference
    vec3 albedo = mix(BASE_COLOR, OXIDATION_COLOR, oxidationAmount);
    float NdotV = max(dot(N, V), 0.0001);
    float filmThickness = 0.5 + 0.5 * sin(vWorldPosition.x * 2.0) * cos(vWorldPosition.z * 2.0);
    albedo = thinFilmInterference(NdotV, filmThickness, albedo);
    
    // Metalness and specular properties with IOR
    vec3 F0 = vec3(pow((1.0 - IOR) / (1.0 + IOR), 2.0));
    F0 = mix(F0, albedo, METALLIC);
    
    // Calculate lighting terms
    vec3 H = normalize(V + L);
    float NdotL = max(dot(N, L), 0.0001);
    
    // Diffuse component (only for non-metals or mixed materials)
    vec3 diffuse = mix(albedo / 3.14159, vec3(0.0), METALLIC) * NdotL;
    
    // Anisotropic specular highlight with IOR
    vec3 specular = anisotropicSpecular(N, V, L, T, B, albedo, roughness, ANISOTROPY) * 2.0;
    
    // Fresnel effect for edge highlights with IOR
    vec3 F = F_Schlick(NdotV, F0, roughness);
    
    // Combine lighting
    vec3 color = vec3(0.0);
    color += diffuse * (1.0 - METALLIC); // Only apply diffuse for non-metals
    color += specular;
    
    // Add environment reflections with fresnel
    vec3 reflection = reflect(-V, N);
    float envMipLevel = roughness * 5.0;
    float envReflection = fbm(reflection * 2.0, 3, 0.5);
    color += F * envReflection * 0.5;
    
    // Add surface details and microfacets
    float detail = microDetail + mediumDetail * 0.7 + largeDetail * 0.3 + dynamicEffect;
    color = mix(color, color * 1.15, detail * 0.25);
    
    // Edge wear effect with fresnel
    float edgeWear = pow(1.0 - NdotV, 3.0) * 0.4;
    color = mix(color, vec3(1.0), edgeWear * (1.0 - oxidationAmount));
    
    // Apply tone mapping and gamma correction
    color = color / (color + vec3(1.0)); // Simple reinhard tonemapping
    color = pow(color, vec3(1.0/2.2));   // Gamma correction
    
    // Apply subtle color shift based on viewing angle
    vec3 colorShift = 0.5 + 0.5 * cos(6.28318 * (NdotV * 0.5 + vec3(0.0, 0.33, 0.67)));
    color = mix(color, color * colorShift, 0.1);
    
    // Final output
    gl_FragColor = vec4(color, 1.0);
}