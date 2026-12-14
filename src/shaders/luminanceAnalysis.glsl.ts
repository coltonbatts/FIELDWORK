/**
 * GPU Luminance Analysis & Temporal EMA Smoothing pass.
 * Converts any RGB input texture (procedural FBO, webcam video, local photograph)
 * into a clean, aspect-fitted, mirror-aware, brightness/contrast/invert-adjusted,
 * temporally smoothed scalar elevation field.
 *
 * Explicitly represents luminance-driven elevation (2D intensity), cleanly
 * separable from future Phase 02 monocular depth estimation.
 */
export const LUMINANCE_ANALYSIS_FRAGMENT = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform sampler2D uCurrentInput;
uniform sampler2D uPreviousField;
uniform float uInputAspect;
uniform float uTargetAspect;
uniform float uMirror;
uniform float uBrightness;
uniform float uContrast;
uniform float uInvert;
uniform float uSmoothing;
uniform float uResetTemporal;

vec2 computeContainUv(vec2 uv, float srcAspect, float dstAspect) {
  vec2 centered = uv - 0.5;
  if (srcAspect > dstAspect) {
    // Source is wider: fit width, letterbox vertically
    centered.y *= srcAspect / dstAspect;
  } else {
    // Source is taller: fit height, pillarbox horizontally
    centered.x *= dstAspect / srcAspect;
  }
  return centered + 0.5;
}

void main() {
  vec2 sampleUv = vUv;
  if (uMirror > 0.5) {
    sampleUv.x = 1.0 - sampleUv.x;
  }

  vec2 fittedUv = computeContainUv(sampleUv, max(0.01, uInputAspect), max(0.01, uTargetAspect));

  // Soft black border outside fitted image area (preserves full photographic composition)
  float inside =
    step(0.0, fittedUv.x) * step(fittedUv.x, 1.0) *
    step(0.0, fittedUv.y) * step(fittedUv.y, 1.0);

  vec3 rgb = texture2D(uCurrentInput, clamp(fittedUv, 0.0, 1.0)).rgb * inside;

  // Rec.709 perceptual luminance
  float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));

  // Brightness & contrast around mid-grey pivot
  lum = (lum - 0.5) * uContrast + 0.5 + uBrightness;
  lum = clamp(lum, 0.0, 1.0);

  // Optional inversion (applied inside active image bounds)
  if (uInvert > 0.5) {
    lum = (1.0 - lum) * inside;
  }

  // Temporal exponential moving average smoothing on GPU
  float prev = texture2D(uPreviousField, vUv).r;
  float alpha = mix(1.0 - clamp(uSmoothing, 0.0, 0.96), 1.0, uResetTemporal);
  float smoothed = mix(prev, lum, alpha);

  gl_FragColor = vec4(smoothed, smoothed, smoothed, 1.0);
}
`;

export const SNAPSHOT_COPY_FRAGMENT = /* glsl */ `
precision highp float;

varying vec2 vUv;
uniform sampler2D uSource;

void main() {
  gl_FragColor = texture2D(uSource, vUv);
}
`;
