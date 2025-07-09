precision mediump float;

varying vec3 vWorldDirection;
uniform float uTime; // Optional: for twinkling
uniform vec3 sunDirection;
uniform vec3 sunColor;

// Simple pseudo-random number generator
float rand(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

// Hash function to create pseudo-random points (stars)
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

void main() {
  vec3 dir = normalize(vWorldDirection);

  // Star field generation (fewer, smaller, fade near sun)
  float starDensity = 0.9997; // Higher = fewer stars
  float starRaw = hash(dir * 800.0);
  float starIntensity = step(starDensity, starRaw) * pow(starRaw, 40.0); // Smaller, rarer stars
  // Fade out stars near the sun
  float sunDot = max(dot(dir, normalize(sunDirection)), 0.0);
  float starFade = 1.0 - smoothstep(0.7, 1.0, sunDot);
  starIntensity *= starFade;

  // Sun-driven sky color
  float sunAmount = max(dot(dir, normalize(sunDirection)), 0.0);
  vec3 nightColor = vec3(0.01, 0.01, 0.05); // Very dark blue
  vec3 dayColor = mix(vec3(0.3, 0.5, 1.0), sunColor, 0.5); // Blue sky, tinted by sun
  vec3 skyColor = mix(nightColor, dayColor, pow(sunAmount, 0.5));

  // Combine base color and stars
  vec3 color = skyColor + vec3(starIntensity);

  gl_FragColor = vec4(color, 1.0);
} 