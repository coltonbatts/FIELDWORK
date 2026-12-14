import type { TopographyParams } from '@/types';
import {
  DEFAULT_ANALYSIS_PARAMS,
  DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS,
} from '@/utils/parameters';

/**
 * Default artistic preset for 001 — TOPOGRAPHY (001 SURVEY).
 */
export const DEFAULT_TOPOGRAPHY_PARAMS: TopographyParams = {
  ...DEFAULT_TOPOGRAPHY_GENERATOR_PARAMS,
  brightness: DEFAULT_ANALYSIS_PARAMS.brightness,
  contrast: DEFAULT_ANALYSIS_PARAMS.contrast,
  invert: DEFAULT_ANALYSIS_PARAMS.invert,
  smoothing: DEFAULT_ANALYSIS_PARAMS.smoothing,
  mirror: DEFAULT_ANALYSIS_PARAMS.mirror,
  freeze: DEFAULT_ANALYSIS_PARAMS.freeze,
};

export interface NumericSliderSpec {
  key:
    | 'lineCount'
    | 'lineThickness'
    | 'amplitude'
    | 'sampleResolution'
    | 'brightness'
    | 'contrast'
    | 'smoothing'
    | 'perspective';
  label: string;
  min: number;
  max: number;
  step: number;
  decimals: number;
  unit?: string;
}

export const TOPOGRAPHY_GEOMETRY_SPECS: NumericSliderSpec[] = [
  { key: 'lineCount', label: 'LINE COUNT', min: 16, max: 160, step: 1, decimals: 0 },
  {
    key: 'lineThickness',
    label: 'LINE THICKNESS',
    min: 0.4,
    max: 4.0,
    step: 0.05,
    decimals: 2,
    unit: 'PX',
  },
  { key: 'amplitude', label: 'DISPLACEMENT', min: 0.0, max: 1.0, step: 0.01, decimals: 2 },
  {
    key: 'sampleResolution',
    label: 'HORIZONTAL RES',
    min: 48,
    max: 512,
    step: 8,
    decimals: 0,
    unit: 'PTS',
  },
  { key: 'perspective', label: 'PERSPECTIVE', min: 0.0, max: 1.0, step: 0.01, decimals: 2 },
];

export const TOPOGRAPHY_SIGNAL_SPECS: NumericSliderSpec[] = [
  { key: 'brightness', label: 'BRIGHTNESS', min: -0.5, max: 0.5, step: 0.01, decimals: 2 },
  { key: 'contrast', label: 'CONTRAST', min: 0.2, max: 3.0, step: 0.02, decimals: 2 },
  { key: 'smoothing', label: 'SMOOTHING', min: 0.0, max: 0.96, step: 0.01, decimals: 2 },
];
