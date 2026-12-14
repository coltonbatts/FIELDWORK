import type { TopographyParams } from '@/types';

/**
 * Default artistic preset for 001 — TOPOGRAPHY.
 * Tuned for high-contrast gallery black, crisp archival white lines,
 * subtle three-dimensional perspective, and clean hidden-line occlusion.
 */
export const DEFAULT_TOPOGRAPHY_PARAMS: TopographyParams = {
  lineCount: 76,
  lineThickness: 1.25,
  amplitude: 0.36,
  sampleResolution: 240,
  brightness: 0.02,
  contrast: 1.32,
  invert: false,
  smoothing: 0.52,
  perspective: 0.34,
  occlusion: true,
  backgroundColor: '#050505',
  foregroundColor: '#F0F0EC',
  mirror: false,
  freeze: false,
};

export interface NumericParamSpec {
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

export const TOPOGRAPHY_GEOMETRY_SPECS: NumericParamSpec[] = [
  {
    key: 'lineCount',
    label: 'LINE COUNT',
    min: 16,
    max: 160,
    step: 1,
    decimals: 0,
  },
  {
    key: 'lineThickness',
    label: 'LINE THICKNESS',
    min: 0.4,
    max: 4.0,
    step: 0.05,
    decimals: 2,
    unit: 'PX',
  },
  {
    key: 'amplitude',
    label: 'DISPLACEMENT',
    min: 0.0,
    max: 1.0,
    step: 0.01,
    decimals: 2,
  },
  {
    key: 'sampleResolution',
    label: 'HORIZONTAL RES',
    min: 48,
    max: 512,
    step: 8,
    decimals: 0,
    unit: 'PTS',
  },
  {
    key: 'perspective',
    label: 'PERSPECTIVE',
    min: 0.0,
    max: 1.0,
    step: 0.01,
    decimals: 2,
  },
];

export const TOPOGRAPHY_SIGNAL_SPECS: NumericParamSpec[] = [
  {
    key: 'brightness',
    label: 'BRIGHTNESS',
    min: -0.5,
    max: 0.5,
    step: 0.01,
    decimals: 2,
  },
  {
    key: 'contrast',
    label: 'CONTRAST',
    min: 0.2,
    max: 3.0,
    step: 0.02,
    decimals: 2,
  },
  {
    key: 'smoothing',
    label: 'SMOOTHING',
    min: 0.0,
    max: 0.96,
    step: 0.01,
    decimals: 2,
  },
];
