// Hydrogen (H) - Advanced Plasma Shader
precision highp float;

uniform float time;
varying vec3 vWorldPosition;
varying vec3 vNormal;
varying vec3 vViewDirection;

// Animated noise for plasma
float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
            mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x),
            f.y),
        mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
            mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x),
            f.y),
        f.z
    );
}
float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    float f = 1.0;
    for (int i = 0; i < 4; i++) {
        v += a * noise(p * f);
        f *= 2.0;
        a *= 0.5;
    }
    return v;
}

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewDirection);
    
    // Animated plasma noise
    float plasma = fbm(vWorldPosition * 2.0 + vec3(0.0, time * 0.5, time * 0.2));
    float plasma2 = fbm(vWorldPosition * 4.0 - vec3(time * 0.3, 0.0, time * 0.4));
    float combined = mix(plasma, plasma2, 0.5 + 0.5 * sin(time * 0.2));
    
    // Color: pale blue/purple emission
    vec3 baseColor = mix(vec3(0.5, 0.7, 1.0), vec3(0.8, 0.6, 1.0), combined);
    float emission = 0.7 + 0.3 * combined;
    
    // Fresnel edge glow
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.5);
    vec3 fresnelColor = vec3(0.9, 0.9, 1.0) * fresnel * 1.2;
    
    // Alpha: semi-transparent, denser in plasma filaments
    float alpha = 0.35 + 0.5 * combined + 0.3 * fresnel;
    alpha = clamp(alpha, 0.1, 0.95);
    
    // Final color
    vec3 color = baseColor * emission + fresnelColor;
    gl_FragColor = vec4(color, alpha);
}