// Nitrogen (N) - Godlike Animated Gas Shader
precision highp float;

uniform float time;
varying vec3 vWorldPosition;
varying vec3 vNormal;
varying vec3 vViewDirection;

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
    float swirl = fbm(vWorldPosition * 2.0 + vec3(time * 0.4, time * 0.2, 0.0));
    float swirl2 = fbm(vWorldPosition * 4.0 - vec3(0.0, time * 0.3, time * 0.5));
    float combined = mix(swirl, swirl2, 0.5 + 0.5 * sin(time * 0.1));
    vec3 baseColor = mix(vec3(0.2, 0.3, 0.8), vec3(0.5, 0.5, 1.0), combined);
    float emission = 0.7 + 0.3 * combined;
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.0);
    vec3 fresnelColor = vec3(0.7, 0.8, 1.0) * fresnel * 1.1;
    float alpha = 0.3 + 0.5 * combined + 0.2 * fresnel;
    alpha = clamp(alpha, 0.1, 0.95);
    vec3 color = baseColor * emission + fresnelColor;
    gl_FragColor = vec4(color, alpha);
}