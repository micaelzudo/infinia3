// softShadow.glsl
// Modular PCF soft shadow function for use in custom depth and fragment shaders

#ifndef SOFT_SHADOW_GLSL
#define SOFT_SHADOW_GLSL

// PCF soft shadow sampling with sun direction bias
uniform vec3 sunDirection;
float softShadow(sampler2D shadowMap, vec2 uv, float shadowMapSize) {
    float shadow = 0.0;
    float texelSize = 1.0 / shadowMapSize;
    // Use sunDirection to bias the shadow sample offset
    vec2 sunBias = sunDirection.xz * texelSize * 8.0; // scale for effect
    for (int x = -1; x <= 1; x++) {
        for (int y = -1; y <= 1; y++) {
            vec2 offset = vec2(float(x), float(y)) * 1.5 * texelSize + sunBias;
            shadow += texture2D(shadowMap, uv + offset).r;
        }
    }
    shadow /= 9.0;
    return shadow;
}

#endif 