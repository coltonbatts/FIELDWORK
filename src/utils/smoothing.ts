export const REFERENCE_FPS = 60;
export const MAX_SIMULATION_DT = 0.05; // 50ms clamp prevents jumps after tab suspension

/**
 * Computes a frame-rate-independent exponential smoothing blend factor (alpha)
 * anchored to the approved 60 FPS Phase 01 artistic response.
 *
 * At 60 FPS (dt = 1/60): alpha === 1 - smoothing.
 * Across 24, 30, 60, and 120 FPS: per-second decay (1 - alpha)^(1/dt) is identical.
 */
export function computeTemporalAlpha(smoothing: number, dtSeconds: number): number {
  const clampedSmoothing = Math.min(0.985, Math.max(0, smoothing));
  if (clampedSmoothing <= 0) {
    return 1;
  }

  const clampedDt = Math.min(MAX_SIMULATION_DT, Math.max(0, dtSeconds));
  if (clampedDt <= 0) {
    return 0;
  }

  const retention = Math.pow(clampedSmoothing, clampedDt * REFERENCE_FPS);
  return Math.min(1, Math.max(0, 1 - retention));
}
