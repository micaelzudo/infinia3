// lightning.glsl

float rand(vec2 co)
{
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

// Function to generate a lightning bolt effect
// Based on a simplified approach, can be expanded for more complexity
float lightningBolt(vec3 p, float time, float intensity) {
    float bolt = 0.0;
    float scale = 10.0;
    float speed = 5.0;

    // Simple 2D noise for the bolt shape
    vec2 uv = p.xz * scale;
    float noise = rand(uv + time * speed);

    // Create a jagged line effect
    float line = smoothstep(0.4, 0.6, abs(p.y - noise));

    bolt = line * intensity;

    return bolt;
}

// A function to apply the lightning effect to a color
vec3 applyLightning(vec3 color, vec3 worldPos, float time, float intensity) {
    float bolt = lightningBolt(worldPos, time, intensity);
    vec3 lightningColor = vec3(0.8, 0.9, 1.0); // Bright blue-white color
    return mix(color, lightningColor, bolt);
}