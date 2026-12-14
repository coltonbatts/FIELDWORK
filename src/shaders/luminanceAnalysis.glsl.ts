/**
 * GPU Luminance Analysis, Composition Transform & Temporal EMA Smoothing pass.
 *
 * Pipeline stage: INPUT -> [LUMINANCE ANALYZER] -> VISUAL GENERATOR.
 * - Applies non-destructive composition framing (contain/cover, scale, offset,
 *   aspect-corrected rotation) strictly on GPU.
 * - Converts input RGB to Rec.709 luminance with brightness, contrast, inversion,
 *   and horizontal mirror.
 * - Performs frame-rate-independent temporal exponential smoothing using
 *   uTemporalAlpha computed from dt anchored to the 60 FPS reference.
 */
export const LUMINANCE_ANALYSIS_FRAGMENT = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform sampler2D uCurrentInput;
uniform sampler2D uPreviousField;
uniform float uInputAspect;
uniform float uTargetAspect;
uniform float uFitMode;      // 0.0 = contain (Fit), 1.0 = cover (Fill)
uniform float uScale;        // 0.25 .. 3.0
uniform vec2 uOffset;        // normalized [-1, 1]
uniform float uRotation;     // radians
uniform float uMirror;
uniform float uBrightness;
uniform float uContrast;
uniform float uInvert;
uniform float uTemporalAlpha;
uniform float uResetTemporal;

vec2 transformCompositionUv(vec2 uv, float srcAspect, float dstAspect) {
  // Center to [-0.5, 0.5] and apply user pan offset
  vec2 centered = uv - 0.5 - vec2(uOffset.x, -uOffset.y) * 0.5;

  // Aspect-correct into uniform metric space before rotating so rotation never skews
  vec2 metric = vec2(centered.x * dstAspect, centered.y);

  float c = cos(-uRotation);
  float s = sin(-uRotation);
  vec2 rotated = vec2(
    metric.x * c - metric.y * s,
    metric.x * s + metric.y * c
  );

  // Convert back to destination UV space and apply non-destructive zoom scale
  vec2 unscaled = vec2(rotated.x / max(0.01, dstAspect), rotated.y) / max(0.05, uScale);

  // Preserve input aspect ratio under Fit (contain) or Fill (cover)
  if (uFitMode < 0.5) {
    // Contain (Fit)
    if (srcAspect > dstAspect) {
      unscaled.y *= srcAspect / dstAspect;
    } else {
      unscaled.x *= dstAspect / srcAspect;
    }
  } else {
    // Cover (Fill)
    if (srcAspect > dstAspect) {
      unscaled.x *= dstAspect / srcAspect;
    } else {
      unscaled.y *= srcAspect / dstAspect;
    }
  }

  return unscaled + 0.5;
}

void main() {
  vec2 sampleUv = vUv;
  if (uMirror > 0.5) {
    sampleUv.x = 1.0 - sampleUv.x;
  }

  vec2 fittedUv = transformCompositionUv(
    sampleUv,
    max(0.01, uInputAspect),
    max(0.01, uTargetAspect)
  );

  float inside =
    step(0.0, fittedUv.x) * step(fittedUv.x, 1.0) *
    step(0.0, fittedUv.y) * step(fittedUv.y, 1.0);

  vec3 rgb = texture2D(uCurrentInput, clamp(fittedUv, 0.0, 1.0)).rgb * inside;

  // Rec.709 perceptual luminance
  float lum = dot(rgb, vec3(0.2126, 0.7152, 0.0722));

  // Brightness & contrast around mid-grey pivot
  lum = (lum - 0.5) * uContrast + 0.5 + uBrightness;
  lum = clamp(lum, 0.0, 1.0);

  if (uInvert > 0.5) {
    lum = (1.0 - lum) * inside;
  }

  float prev = texture2D(uPreviousField, vUv).r;
  float alpha = mix(clamp(uTemporalAlpha, 0.0, 1.0), 1.0, uResetTemporal);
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
