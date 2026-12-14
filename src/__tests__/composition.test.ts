import { describe, expect, it } from 'vitest';
import {
  computeAnalysisDimensions,
  computeStageBounds,
  DEFAULT_COMPOSITION,
  resolveCompositionAspect,
  sanitizeComposition,
} from '@/utils/composition';

describe('Composition aspect ratio & stage framing', () => {
  it('resolves all standard and custom aspect ratios', () => {
    expect(resolveCompositionAspect({ ...DEFAULT_COMPOSITION, format: 'free' }, 1200, 800)).toBeCloseTo(1.5, 4);
    expect(resolveCompositionAspect({ ...DEFAULT_COMPOSITION, format: '1:1' }, 1200, 800)).toBeCloseTo(1.0, 4);
    expect(resolveCompositionAspect({ ...DEFAULT_COMPOSITION, format: '3:2' }, 1200, 800)).toBeCloseTo(1.5, 4);
    expect(resolveCompositionAspect({ ...DEFAULT_COMPOSITION, format: '4:3' }, 1200, 800)).toBeCloseTo(4 / 3, 4);
    expect(resolveCompositionAspect({ ...DEFAULT_COMPOSITION, format: '16:9' }, 1200, 800)).toBeCloseTo(16 / 9, 4);
    expect(resolveCompositionAspect({ ...DEFAULT_COMPOSITION, format: '2.39:1' }, 1200, 800)).toBeCloseTo(2.39, 4);
    expect(resolveCompositionAspect({ ...DEFAULT_COMPOSITION, format: '9:16' }, 1200, 800)).toBeCloseTo(9 / 16, 4);
    expect(
      resolveCompositionAspect(
        { ...DEFAULT_COMPOSITION, format: 'custom', customAspectWidth: 5, customAspectHeight: 4 },
        1200,
        800,
      ),
    ).toBeCloseTo(1.25, 4);
  });

  it('fills outer viewport in free mode and fits padded centered frame for fixed formats', () => {
    const freeStage = computeStageBounds({ ...DEFAULT_COMPOSITION, format: 'free' }, 1000, 800, 28);
    expect(freeStage.width).toBe(1000);
    expect(freeStage.height).toBe(800);

    const squareStage = computeStageBounds({ ...DEFAULT_COMPOSITION, format: '1:1' }, 1000, 800, 28);
    expect(squareStage.width).toBe(744);
    expect(squareStage.height).toBe(744);

    const verticalStage = computeStageBounds({ ...DEFAULT_COMPOSITION, format: '9:16' }, 1000, 800, 28);
    expect(verticalStage.height).toBe(744);
    expect(verticalStage.width).toBe(Math.round(744 * (9 / 16)));
  });

  it('clamps invalid composition transform inputs safely', () => {
    const clean = sanitizeComposition({
      scale: 99,
      offsetX: -5,
      offsetY: 8,
      rotation: 720,
      customAspectWidth: -10,
    });
    expect(clean.scale).toBe(3.0);
    expect(clean.offsetX).toBe(-1.0);
    expect(clean.offsetY).toBe(1.0);
    expect(clean.rotation).toBe(180);
    expect(clean.customAspectWidth).toBe(0.1);
  });

  it('computes aspect-preserving analysis dimensions across all quality levels and GPU limits', () => {
    expect(computeAnalysisDimensions('draft', 1.5)).toEqual({ width: 320, height: 214 });
    expect(computeAnalysisDimensions('standard', 1.5)).toEqual({ width: 512, height: 342 });
    expect(computeAnalysisDimensions('high', 1.0)).toEqual({ width: 1024, height: 1024 });
    expect(computeAnalysisDimensions('ultra', 1.0)).toEqual({ width: 2048, height: 2048 });
    // Constrained GPU fallback
    expect(computeAnalysisDimensions('ultra', 1.0, 1024)).toEqual({ width: 1024, height: 1024 });
  });
});
