// Lithium (Li) - Advanced Metallic Shader
precision highp float;

uniform float time;
varying vec3 vWorldPosition;
varying vec3 vNormal;
varying vec3 vViewDirection;

// Noise for surface detail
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
    
    // Brushed metal effect
    float brushed = fbm(vWorldPosition * 8.0 + vec3(0.0, time * 0.2, 0.0));
    float brushed2 = fbm(vWorldPosition * 16.0 - vec3(time * 0.3, 0.0, time * 0.4));
    float surface = mix(brushed, brushed2, 0.5 + 0.5 * sin(time * 0.1));
    
    // Sparkles
    float sparkles = step(0.98, fract(sin(dot(vWorldPosition * 20.0 + time, vec3(12.9898,78.233,45.164))) * 43758.5453));
    
    // Heat shimmer (animated distortion)
    float shimmer = 0.02 * sin(vWorldPosition.y * 20.0 + time * 3.0 + surface * 10.0);
    
    // Color: silvery base, animated red emission
    vec3 baseColor = mix(vec3(0.85, 0.85, 0.85), vec3(1.0, 0.2, 0.2), 0.25 * abs(sin(time + surface * 2.0)));
    baseColor += sparkles * vec3(1.0, 0.5, 0.5);
    
    // Specular highlight
    float NdotV = max(dot(normal, viewDir), 0.0);
    float fresnel = pow(1.0 - NdotV, 3.0);
    vec3 specular = vec3(1.0) * fresnel * 0.7;
    
    // Emission for red flame
    float emission = 0.3 + 0.7 * abs(sin(time * 2.0 + surface * 3.0));
    vec3 emissionColor = vec3(1.0, 0.2, 0.2) * emission * 0.5;
    
    // Final color
    vec3 color = baseColor + specular + emissionColor;
    color += shimmer;
    gl_FragColor = vec4(color, 1.0);
}