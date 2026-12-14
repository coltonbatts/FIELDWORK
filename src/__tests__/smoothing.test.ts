import { describe, expect, it } from 'vitest';
import {
  computeTemporalAlpha,
  MAX_SIMULATION_DT,
  REFERENCE_FPS,
} from '@/utils/smoothing';

describe('Frame-rate-independent temporal smoothing', () => {
  it('matches the Phase 01 60 FPS reference response exactly', () => {
    const dt60 = 1 / REFERENCE_FPS;
    expect(computeTemporalAlpha(0.52, dt60)).toBeCloseTo(1 - 0.52, 6);
    expect(computeTemporalAlpha(0, dt60)).toBe(1);
    expect(computeTemporalAlpha(0.85, dt60)).toBeCloseTo(0.15, 6);
  });

  it('produces identical convergence after 0.5s across 24, 30, 60, and 120 FPS', () => {
    const smoothing = 0.65;
    const simulateHalfSecond = (fps: number): number => {
      const dt = 1 / fps;
      const steps = Math.round(0.5 * fps);
      const alpha = computeTemporalAlpha(smoothing, dt);
      let value = 0;
      for (let i = 0; i < steps; i++) {
        value = value + (1 - value) * alpha;
      }
      return value;
    };

    const r24 = simulateHalfSecond(24);
    const r30 = simulateHalfSecond(30);
    const r60 = simulateHalfSecond(60);
    const r120 = simulateHalfSecond(120);

    expect(r24).toBeCloseTo(r60, 4);
    expect(r30).toBeCloseTo(r60, 4);
    expect(r120).toBeCloseTo(r60, 4);
  });

  it('clamps huge dt spikes after browser tab suspension', () => {
    const suspendedAlpha = computeTemporalAlpha(0.9, 12.0);
    const maxClampedAlpha = computeTemporalAlpha(0.9, MAX_SIMULATION_DT);
    expect(suspendedAlpha).toBeCloseTo(maxClampedAlpha, 6);
    expect(suspendedAlpha).toBeLessThan(0.5);
  });
});
