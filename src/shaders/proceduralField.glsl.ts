export const FULLSCREEN_QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Procedural harmonic terrain surface used as the default offline test input.
 * Produces a sculptural, slowly evolving mathematical relief with balanced
 * negative space so the instrument opens with a compelling photographic composition.
 */
export const PROCEDURAL_FIELD_FRAGMENT = /* glsl */ `
precision highp float;

varying vec2 vUv;
uniform float uTime;
uniform float uAspect;

// Smooth 2D value noise with quintic interpolation (no grid artifacts)
float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.02 + vec2(11.7, 5.3);
    amp *= 0.48;
  }
  return value;
}

void main() {
  // Aspect-corrected centered coordinates in [-1, 1] vertically
  vec2 p = (vUv - 0.5) * 2.0;
  p.x *= uAspect;

  float t = uTime * 0.24;

  // Gentle domain warp for sculptural flow
  vec2 warp = vec2(
    fbm(p * 1.15 + vec2(t * 0.35, -t * 0.22)) - 0.5,
    fbm(p * 1.15 + vec2(-t * 0.28 + 4.1, t * 0.31 + 1.9)) - 0.5
  );
  vec2 q = p + warp * 0.42;

  // Primary twin-peak massif (evoking survey topography / sonar profile)
  vec2 c1 = vec2(-0.22 + sin(t * 0.7) * 0.14, 0.06 + cos(t * 0.55) * 0.09);
  vec2 c2 = vec2(0.30 + cos(t * 0.62) * 0.15, -0.10 + sin(t * 0.48) * 0.10);
  vec2 c3 = vec2(0.02 + sin(t * 0.43) * 0.18, 0.26 + cos(t * 0.39) * 0.08);

  float d1 = length((q - c1) * vec2(1.05, 1.35));
  float d2 = length((q - c2) * vec2(1.25, 1.10));
  float d3 = length((q - c3) * vec2(1.40, 1.50));

  float peak1 = exp(-d1 * d1 * 2.55);
  float peak2 = exp(-d2 * d2 * 3.10) * 0.82;
  float peak3 = exp(-d3 * d3 * 4.20) * 0.58;

  // Subtle folded ridge harmonic (scientific wave interference)
  float ridgeNoise = 1.0 - abs(fbm(q * 1.85 + vec2(0.0, t * 0.20)) * 2.0 - 1.0);
  ridgeNoise = pow(clamp(ridgeNoise, 0.0, 1.0), 2.2);

  float radialDist = length(q * vec2(0.92, 1.12));
  float harmonic = 0.5 + 0.5 * cos(radialDist * 7.2 - t * 1.35);
  harmonic *= exp(-radialDist * radialDist * 1.65);

  // Compose sculptural elevation field
  float field = peak1 * 0.68 + peak2 * 0.54 + peak3 * 0.36;
  field += ridgeNoise * 0.28 * exp(-dot(p, p) * 0.72);
  field += harmonic * 0.16;

  // Clean darkroom specimen margin envelope so outer borders settle calmly
  float envX = smoothstep(1.0, 0.72, abs(vUv.x * 2.0 - 1.0));
  float envY = smoothstep(1.0, 0.76, abs(vUv.y * 2.0 - 1.0));
  float envelope = envX * envY;

  float luminance = clamp(field * envelope, 0.0, 1.0);

  gl_FragColor = vec4(vec3(luminance), 1.0);
}
`;
