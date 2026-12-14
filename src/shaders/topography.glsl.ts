/**
 * 001 — TOPOGRAPHY Shaders
 *
 * Renders displaced horizontal elevation lines using two coordinated GPU passes:
 * 1. Occlusion Skirt Pass (optional): writes exact silhouette depth per line into
 *    the hardware Z-buffer with strict monotonic ordering (z_ribbon(i-1) < z_skirt(i) < z_ribbon(i)),
 *    achieving artifact-free hidden-line removal at 60+ FPS.
 * 2. Screen-Space Ribbon Pass: expands each scanline along its screen-space normal
 *    to continuous sub-pixel thickness with analytical SDF anti-aliasing.
 */

const SHARED_TERRAIN_GLSL = /* glsl */ `
uniform sampler2D uElevationMap;
uniform float uAmplitude;
uniform float uPerspective;
uniform float uPlaneWidth;
uniform float uPlaneHeight;
uniform float uLineCount;
uniform float uSampleDu;

float sampleElevation(float u, float lineV) {
  float texV = 1.0 - lineV;
  // Subtle 3-tap horizontal filter eliminates high-frequency pixel stepping
  float c = texture2D(uElevationMap, vec2(u, texV)).r;
  float l = texture2D(uElevationMap, vec2(max(0.0, u - uSampleDu * 0.5), texV)).r;
  float r = texture2D(uElevationMap, vec2(min(1.0, u + uSampleDu * 0.5), texV)).r;
  return l * 0.22 + c * 0.56 + r * 0.22;
}

vec3 computeBasePoint(float u, float lineV) {
  // lineV = 0 at back/top, lineV = 1 at front/bottom
  float t = 0.5 - lineV;
  float tilt = uPerspective * 1.02;

  float x = (u - 0.5) * uPlaneWidth;
  float y = t * uPlaneHeight * cos(tilt);
  float zTilt = -t * uPlaneHeight * sin(tilt);
  // Strict monotonic depth ordering even when perspective = 0
  float zOrder = (lineV - 0.5) * 0.16;

  return vec3(x, y, zTilt + zOrder);
}

vec3 computeDisplacedPoint(float u, float lineV, out float elevation) {
  elevation = sampleElevation(u, lineV);
  vec3 basePos = computeBasePoint(u, lineV);
  // Scale elevation proportionally with plane height so silhouette stays balanced across aspect ratios
  float heightFactor = uPlaneHeight / 1.36;
  float ampScale = mix(0.46, 0.58, uPerspective) * heightFactor;
  basePos.y += elevation * uAmplitude * ampScale;
  return basePos;
}
`;

const SRGB_HELPER_GLSL = /* glsl */ `
uniform float uForceSrgb;

vec3 encodeLinearToSrgb(vec3 c) {
  vec3 clamped = max(c, vec3(0.0));
  vec3 lo = clamped * 12.92;
  vec3 hi = pow(clamped, vec3(1.0 / 2.4)) * 1.055 - 0.055;
  return mix(lo, hi, step(vec3(0.0031308), clamped));
}
`;

export const TOPOGRAPHY_SKIRT_VERTEX = /* glsl */ `
precision highp float;

attribute float aLineV;
attribute float aIsTop;

${SHARED_TERRAIN_GLSL}

void main() {
  float u = uv.x;
  float elev = 0.0;
  vec3 pos = aIsTop > 0.5
    ? computeDisplacedPoint(u, aLineV, elev)
    : computeBasePoint(u, aLineV);

  // Place skirt strictly behind its own ribbon and strictly in front of the previous line
  float lineZStep = 0.16 / max(1.0, uLineCount - 1.0);
  pos.z -= lineZStep * 0.35;

  if (aIsTop < 0.5) {
    pos.y -= 0.004;
  }

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const TOPOGRAPHY_SKIRT_FRAGMENT = /* glsl */ `
precision highp float;

uniform vec3 uBackgroundColor;
${SRGB_HELPER_GLSL}

void main() {
  gl_FragColor = vec4(uBackgroundColor, 1.0);
  #include <colorspace_fragment>
  if (uForceSrgb > 0.5) {
    gl_FragColor.rgb = encodeLinearToSrgb(gl_FragColor.rgb);
  }
}
`;

export const TOPOGRAPHY_RIBBON_VERTEX = /* glsl */ `
precision highp float;

attribute float aLineV;
attribute float aSide;

uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uLineThickness;

varying float vEdgeDistPx;
varying float vHalfStrokePx;
varying float vLineV;
varying float vElevation;

${SHARED_TERRAIN_GLSL}

void main() {
  float u = uv.x;
  float elevCenter = 0.0;
  float elevPrev = 0.0;
  float elevNext = 0.0;

  vec3 pCenter = computeDisplacedPoint(u, aLineV, elevCenter);
  vec3 pPrev = computeDisplacedPoint(max(0.0, u - uSampleDu), aLineV, elevPrev);
  vec3 pNext = computeDisplacedPoint(min(1.0, u + uSampleDu), aLineV, elevNext);

  vec4 clipCenter = projectionMatrix * modelViewMatrix * vec4(pCenter, 1.0);
  vec4 clipPrev = projectionMatrix * modelViewMatrix * vec4(pPrev, 1.0);
  vec4 clipNext = projectionMatrix * modelViewMatrix * vec4(pNext, 1.0);

  vec2 ndcCenter = clipCenter.xy / max(0.0001, clipCenter.w);
  vec2 ndcPrev = clipPrev.xy / max(0.0001, clipPrev.w);
  vec2 ndcNext = clipNext.xy / max(0.0001, clipNext.w);

  vec2 screenPrev = ndcPrev * uResolution * 0.5;
  vec2 screenNext = ndcNext * uResolution * 0.5;

  vec2 tangent = screenNext - screenPrev;
  float len = length(tangent);
  vec2 dir = len > 0.0001 ? tangent / len : vec2(1.0, 0.0);
  vec2 normal = vec2(-dir.y, dir.x);

  // Subtle depth-consistent stroke thickness scaling (slightly finer in distant perspective)
  float depthScale = mix(1.0, mix(0.84, 1.08, aLineV), uPerspective * 0.65);
  float halfStrokePx = max(0.32, uLineThickness * 0.5 * depthScale) * uPixelRatio;
  float aaPadPx = 1.15 * uPixelRatio;
  float expandPx = halfStrokePx + aaPadPx;

  vec2 offsetNdc = normal * (aSide * expandPx) * (2.0 / uResolution);
  clipCenter.xy += offsetNdc * clipCenter.w;

  vEdgeDistPx = aSide * expandPx;
  vHalfStrokePx = halfStrokePx;
  vLineV = aLineV;
  vElevation = elevCenter;

  gl_Position = clipCenter;
}
`;

export const TOPOGRAPHY_RIBBON_FRAGMENT = /* glsl */ `
precision highp float;

uniform vec3 uForegroundColor;
uniform float uPixelRatio;
uniform float uLineThickness;
uniform float uPerspective;
${SRGB_HELPER_GLSL}

varying float vEdgeDistPx;
varying float vHalfStrokePx;
varying float vLineV;
varying float vElevation;

void main() {
  float dist = abs(vEdgeDistPx);
  float feather = 0.85 * uPixelRatio;
  float coverage = 1.0 - smoothstep(
    max(0.0, vHalfStrokePx - feather * 0.45),
    vHalfStrokePx + feather * 0.75,
    dist
  );

  // Preserve delicate sub-pixel optical weight when lineThickness < 0.85px
  float opticalWeight = clamp(uLineThickness / 0.85, 0.45, 1.0);

  // Subtle atmospheric clarity from back to front when perspective is engaged
  float depthClarity = mix(1.0, mix(0.70, 1.0, pow(vLineV, 0.58)), uPerspective * 0.75);

  float alpha = coverage * opticalWeight * depthClarity;
  if (alpha < 0.004) {
    discard;
  }

  gl_FragColor = vec4(uForegroundColor, alpha);
  #include <colorspace_fragment>
  if (uForceSrgb > 0.5) {
    gl_FragColor.rgb = encodeLinearToSrgb(gl_FragColor.rgb);
  }
}
`;
