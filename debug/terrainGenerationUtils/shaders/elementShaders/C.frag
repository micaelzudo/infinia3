// Carbon (C) - Godlike Diamond Shader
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

// Simulate strong dispersion (rainbow effect)
vec3 dispersion(vec3 viewDir, vec3 normal) {
    float iorR = 2.42, iorG = 2.41, iorB = 2.39;
    vec3 refrR = refract(viewDir, normal, 1.0 / iorR);
    vec3 refrG = refract(viewDir, normal, 1.0 / iorG);
    vec3 refrB = refract(viewDir, normal, 1.0 / iorB);
    float r = noise(refrR * 10.0 + time);
    float g = noise(refrG * 10.0 + time);
    float b = noise(refrB * 10.0 + time);
    return vec3(r, g, b);
}

void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewDirection);
    float facets = abs(sin(vWorldPosition.x * 8.0 + vWorldPosition.y * 9.0 + vWorldPosition.z * 7.0 + time * 0.5));
    float facetSharp = pow(facets, 12.0);
    float sparkle = pow(noise(vWorldPosition * 30.0 + time * 2.0), 20.0) * 2.0;
    vec3 baseColor = vec3(0.95, 0.98, 1.0);
    vec3 rainbow = dispersion(viewDir, normal) * 0.7;
    float NdotV = max(dot(normal, viewDir), 0.0);
    float fresnel = pow(1.0 - NdotV, 4.0);
    vec3 specular = vec3(1.0) * fresnel * 1.5 + sparkle;
    vec3 color = baseColor + rainbow * facetSharp + specular;
    gl_FragColor = vec4(color, 1.0);
}