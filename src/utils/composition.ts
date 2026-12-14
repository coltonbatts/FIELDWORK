import type {
  AnalysisQuality,
  CompositionFormat,
  CompositionSettings,
} from '@/types';

export interface FormatOption {
  id: CompositionFormat;
  label: string;
  shortLabel: string;
  ratio: number | null;
}

export const COMPOSITION_FORMAT_OPTIONS: readonly FormatOption[] = [
  { id: 'free', label: 'FREE / VIEWPORT', shortLabel: 'FREE', ratio: null },
  { id: '1:1', label: '1:1 SQUARE', shortLabel: '1:1', ratio: 1 },
  { id: '3:2', label: '3:2 PHOTOGRAPHY', shortLabel: '3:2', ratio: 3 / 2 },
  { id: '4:3', label: '4:3 CLASSIC', shortLabel: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9 WIDESCREEN', shortLabel: '16:9', ratio: 16 / 9 },
  { id: '2.39:1', label: '2.39:1 CINEMA', shortLabel: '2.39:1', ratio: 2.39 },
  { id: '9:16', label: '9:16 VERTICAL', shortLabel: '9:16', ratio: 9 / 16 },
  { id: 'custom', label: 'CUSTOM RATIO', shortLabel: 'CUSTOM', ratio: null },
];

export const DEFAULT_COMPOSITION: CompositionSettings = {
  format: 'free',
  customAspectWidth: 4,
  customAspectHeight: 5,
  fitMode: 'contain',
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  rotation: 0,
};

export const ANALYSIS_QUALITY_LONG_EDGE: Record<AnalysisQuality, number> = {
  draft: 320,
  standard: 512,
  high: 1024,
  ultra: 2048,
};

export const ANALYSIS_QUALITY_OPTIONS: readonly {
  id: AnalysisQuality;
  label: string;
  longEdge: number;
}[] = [
  { id: 'draft', label: 'DRAFT', longEdge: 320 },
  { id: 'standard', label: 'STANDARD', longEdge: 512 },
  { id: 'high', label: 'HIGH', longEdge: 1024 },
  { id: 'ultra', label: 'ULTRA', longEdge: 2048 },
];

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeComposition(raw: Partial<CompositionSettings>): CompositionSettings {
  const validFormats = new Set<CompositionFormat>(COMPOSITION_FORMAT_OPTIONS.map((o) => o.id));
  const format: CompositionFormat =
    raw.format && validFormats.has(raw.format) ? raw.format : DEFAULT_COMPOSITION.format;

  const fitMode = raw.fitMode === 'cover' ? 'cover' : 'contain';

  return {
    format,
    customAspectWidth: clampNumber(
      raw.customAspectWidth ?? DEFAULT_COMPOSITION.customAspectWidth,
      0.1,
      100,
    ),
    customAspectHeight: clampNumber(
      raw.customAspectHeight ?? DEFAULT_COMPOSITION.customAspectHeight,
      0.1,
      100,
    ),
    fitMode,
    scale: clampNumber(raw.scale ?? DEFAULT_COMPOSITION.scale, 0.25, 3.0),
    offsetX: clampNumber(raw.offsetX ?? DEFAULT_COMPOSITION.offsetX, -1.0, 1.0),
    offsetY: clampNumber(raw.offsetY ?? DEFAULT_COMPOSITION.offsetY, -1.0, 1.0),
    rotation: clampNumber(raw.rotation ?? DEFAULT_COMPOSITION.rotation, -180, 180),
  };
}

/**
 * Resolves the target composition aspect ratio (width / height).
 * In `free` mode, falls back to the available viewport's aspect ratio.
 */
export function resolveCompositionAspect(
  composition: CompositionSettings,
  viewportWidth: number,
  viewportHeight: number,
): number {
  const safeViewportAspect = Math.max(1, viewportWidth) / Math.max(1, viewportHeight);

  if (composition.format === 'free') {
    return safeViewportAspect;
  }

  if (composition.format === 'custom') {
    const w = clampNumber(composition.customAspectWidth, 0.1, 100);
    const h = clampNumber(composition.customAspectHeight, 0.1, 100);
    return clampNumber(w / h, 0.2, 5.0);
  }

  const found = COMPOSITION_FORMAT_OPTIONS.find((item) => item.id === composition.format);
  return found?.ratio ?? safeViewportAspect;
}

/**
 * Computes the centered composition canvas dimensions inside an outer viewport box.
 */
export function computeStageBounds(
  composition: CompositionSettings,
  viewportWidth: number,
  viewportHeight: number,
  paddingPx = 28,
): { width: number; height: number; aspect: number } {
  const vw = Math.max(1, Math.floor(viewportWidth));
  const vh = Math.max(1, Math.floor(viewportHeight));

  if (composition.format === 'free') {
    return {
      width: vw,
      height: vh,
      aspect: vw / vh,
    };
  }

  const targetAspect = resolveCompositionAspect(composition, vw, vh);
  const availW = Math.max(64, vw - paddingPx * 2);
  const availH = Math.max(64, vh - paddingPx * 2);
  const availAspect = availW / availH;

  let width: number;
  let height: number;
  if (targetAspect >= availAspect) {
    width = Math.floor(availW);
    height = Math.max(1, Math.round(width / targetAspect));
  } else {
    height = Math.floor(availH);
    width = Math.max(1, Math.round(height * targetAspect));
  }

  return { width, height, aspect: targetAspect };
}

/**
 * Computes GPU render-target dimensions for the analysis stage given a quality
 * preset and target aspect ratio, respecting GPU maxTextureSize limits.
 */
export function computeAnalysisDimensions(
  quality: AnalysisQuality,
  targetAspect: number,
  maxTextureSize = 4096,
): { width: number; height: number } {
  const safeAspect = clampNumber(targetAspect, 0.25, 4.0);
  const desiredLongEdge = Math.min(ANALYSIS_QUALITY_LONG_EDGE[quality], Math.max(256, maxTextureSize));

  let width: number;
  let height: number;

  if (safeAspect >= 1) {
    width = desiredLongEdge;
    height = Math.round(desiredLongEdge / safeAspect);
  } else {
    height = desiredLongEdge;
    width = Math.round(desiredLongEdge * safeAspect);
  }

  // Round to even integers and enforce sensible minimums
  width = Math.max(64, Math.min(maxTextureSize, Math.round(width / 2) * 2));
  height = Math.max(64, Math.min(maxTextureSize, Math.round(height / 2) * 2));

  return { width, height };
}
