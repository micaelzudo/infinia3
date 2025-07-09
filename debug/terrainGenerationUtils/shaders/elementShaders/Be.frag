// Beryllium (Be) - Advanced Metallic Shader
precision highp float;

uniform float time;
varying vec3 vWorldPosition;
varying vec3 vNormal;
varying vec3 vViewDirection;

// Noise for micro-surface detail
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
    
    // Micro-surface detail
    float micro = fbm(vWorldPosition * 20.0 + vec3(time * 0.1, 0.0, 0.0));
    float micro2 = fbm(vWorldPosition * 40.0 - vec3(0.0, time * 0.2, time * 0.3));
    float detail = mix(micro, micro2, 0.5 + 0.5 * sin(time * 0.2));
    
    // Subtle greenish iridescence
    float iridescence = 0.15 + 0.15 * sin(vWorldPosition.y * 3.0 + time * 0.5);
    vec3 baseColor = mix(vec3(0.7, 0.8, 0.7), vec3(0.7, 1.0, 0.8), iridescence + detail * 0.2);
    
    // High reflectivity/specular
    float NdotV = max(dot(normal, viewDir), 0.0);
    float fresnel = pow(1.0 - NdotV, 4.0);
    vec3 specular = vec3(1.0) * fresnel * 0.9;
    
    // Subtle emission for "clean" beryllium
    float emission = 0.08 + 0.07 * sin(time + detail * 2.0);
    vec3 emissionColor = baseColor * emission;
    
    // Final color
    vec3 color = baseColor + specular + emissionColor;
    gl_FragColor = vec4(color, 1.0);
}