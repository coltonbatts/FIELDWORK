import type {
  AnalysisParams,
  AnalysisQuality,
  TopographyGeneratorParams,
} from '@/types';
import { clampNumber } from '@/utils/composition';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
    if (HEX_COLOR_RE.test(withHash)) {
      return withHash.toUpperCase();
    }
  }
  return fallback;
}

export const DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS: Readonly<TopographyGeneratorParams> = {
  lineCount: 76,
  lineThickness: 1.25,
  amplitude: 0.36,
  sampleResolution: 240,
  perspective: 0.34,
  occlusion: true,
  backgroundColor: '#050505',
  foregroundColor: '#F0F0EC',
};

export const DEFAULT_ANALYSIS_PARAMS: Readonly<AnalysisParams> = {
  brightness: 0.02,
  contrast: 1.32,
  invert: false,
  smoothing: 0.52,
  mirror: false,
  freeze: false,
  quality: 'standard',
};

const VALID_QUALITIES = new Set<AnalysisQuality>(['draft', 'standard', 'high', 'ultra']);

export function clampTopographyGeneratorParams(
  raw: Partial<Record<keyof TopographyGeneratorParams, unknown>>,
): TopographyGeneratorParams {
  const d = DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS;
  return {
    lineCount: Math.round(
      clampNumber(typeof raw.lineCount === 'number' ? raw.lineCount : d.lineCount, 16, 160),
    ),
    lineThickness: Number(
      clampNumber(
        typeof raw.lineThickness === 'number' ? raw.lineThickness : d.lineThickness,
        0.4,
        4.0,
      ).toFixed(2),
    ),
    amplitude: Number(
      clampNumber(
        typeof raw.amplitude === 'number' ? raw.amplitude : d.amplitude,
        0.0,
        1.0,
      ).toFixed(2),
    ),
    sampleResolution:
      Math.round(
        clampNumber(
          typeof raw.sampleResolution === 'number' ? raw.sampleResolution : d.sampleResolution,
          48,
          512,
        ) / 8,
      ) * 8,
    perspective: Number(
      clampNumber(
        typeof raw.perspective === 'number' ? raw.perspective : d.perspective,
        0.0,
        1.0,
      ).toFixed(2),
    ),
    occlusion: typeof raw.occlusion === 'boolean' ? raw.occlusion : d.occlusion,
    backgroundColor: sanitizeHexColor(raw.backgroundColor, d.backgroundColor),
    foregroundColor: sanitizeHexColor(raw.foregroundColor, d.foregroundColor),
  };
}

export function clampAnalysisParams(
  raw: Partial<Record<keyof AnalysisParams, unknown>>,
): Omit<AnalysisParams, 'freeze'> {
  const d = DEFAULT_ANALYSIS_PARAMS;
  const quality: AnalysisQuality =
    typeof raw.quality === 'string' && VALID_QUALITIES.has(raw.quality as AnalysisQuality)
      ? (raw.quality as AnalysisQuality)
      : d.quality;

  return {
    brightness: Number(
      clampNumber(
        typeof raw.brightness === 'number' ? raw.brightness : d.brightness,
        -0.5,
        0.5,
      ).toFixed(2),
    ),
    contrast: Number(
      clampNumber(
        typeof raw.contrast === 'number' ? raw.contrast : d.contrast,
        0.2,
        3.0,
      ).toFixed(2),
    ),
    invert: typeof raw.invert === 'boolean' ? raw.invert : d.invert,
    smoothing: Number(
      clampNumber(
        typeof raw.smoothing === 'number' ? raw.smoothing : d.smoothing,
        0.0,
        0.96,
      ).toFixed(2),
    ),
    mirror: typeof raw.mirror === 'boolean' ? raw.mirror : d.mirror,
    quality,
  };
}
