import type { FieldworkPreset } from '@/types';
import { DEFAULT_COMPOSITION } from '@/utils/composition';

const FACTORY_DATE = '2026-12-13T00:00:00.000Z';

function createFactoryPreset(
  spec: Omit<FieldworkPreset, 'schemaVersion' | 'kind' | 'generatorId' | 'createdAt' | 'updatedAt' | 'composition'> & {
    composition?: Partial<FieldworkPreset['composition']>;
  },
): FieldworkPreset {
  return {
    schemaVersion: 1,
    kind: 'factory',
    generatorId: 'topography',
    createdAt: FACTORY_DATE,
    updatedAt: FACTORY_DATE,
    ...spec,
    composition: {
      ...DEFAULT_COMPOSITION,
      ...spec.composition,
    },
  };
}

/**
 * Eight immutable, art-directed factory presets for 001 — TOPOGRAPHY.
 */
export const FACTORY_PRESETS: readonly FieldworkPreset[] = Object.freeze([
  createFactoryPreset({
    id: 'factory-survey',
    code: '001',
    name: 'SURVEY',
    description: 'Fine ivory lines, balanced elevation, deep black ground, scientific precision.',
    generatorParams: {
      lineCount: 76,
      lineThickness: 1.25,
      amplitude: 0.36,
      sampleResolution: 240,
      perspective: 0.34,
      occlusion: true,
      backgroundColor: '#050505',
      foregroundColor: '#F0F0EC',
    },
    analysisParams: {
      brightness: 0.02,
      contrast: 1.32,
      invert: false,
      smoothing: 0.52,
      mirror: false,
      quality: 'standard',
    },
  }),
  createFactoryPreset({
    id: 'factory-seismic',
    code: '002',
    name: 'SEISMIC',
    description: 'Aggressive elevation, dense horizontal sampling, high-contrast geological peaks.',
    generatorParams: {
      lineCount: 112,
      lineThickness: 1.15,
      amplitude: 0.68,
      sampleResolution: 400,
      perspective: 0.42,
      occlusion: true,
      backgroundColor: '#040404',
      foregroundColor: '#F5F3EE',
    },
    analysisParams: {
      brightness: -0.14,
      contrast: 1.72,
      invert: false,
      smoothing: 0.34,
      mirror: false,
      quality: 'standard',
    },
  }),
  createFactoryPreset({
    id: 'factory-phantom',
    code: '003',
    name: 'PHANTOM',
    description: 'Delicate hairline weight, subtle displacement, sparse translucent topography.',
    generatorParams: {
      lineCount: 44,
      lineThickness: 0.65,
      amplitude: 0.24,
      sampleResolution: 200,
      perspective: 0.22,
      occlusion: false,
      backgroundColor: '#070707',
      foregroundColor: '#B8B8B2',
    },
    analysisParams: {
      brightness: -0.02,
      contrast: 1.08,
      invert: false,
      smoothing: 0.72,
      mirror: false,
      quality: 'standard',
    },
  }),
  createFactoryPreset({
    id: 'factory-carbon',
    code: '004',
    name: 'CARBON',
    description: 'Warm archival paper ground with near-black graphic ink for print studies.',
    generatorParams: {
      lineCount: 84,
      lineThickness: 1.35,
      amplitude: 0.38,
      sampleResolution: 280,
      perspective: 0.28,
      occlusion: true,
      backgroundColor: '#EAE4D8',
      foregroundColor: '#141311',
    },
    analysisParams: {
      brightness: 0.0,
      contrast: 1.42,
      invert: false,
      smoothing: 0.5,
      mirror: false,
      quality: 'standard',
    },
  }),
  createFactoryPreset({
    id: 'factory-phosphor',
    code: '005',
    name: 'PHOSPHOR',
    description: 'Muted monochrome oscilloscope green on near-black phosphor CRT ground.',
    generatorParams: {
      lineCount: 68,
      lineThickness: 1.1,
      amplitude: 0.42,
      sampleResolution: 264,
      perspective: 0.14,
      occlusion: true,
      backgroundColor: '#050A07',
      foregroundColor: '#76BF8B',
    },
    analysisParams: {
      brightness: 0.0,
      contrast: 1.48,
      invert: false,
      smoothing: 0.44,
      mirror: false,
      quality: 'standard',
    },
  }),
  createFactoryPreset({
    id: 'factory-glacier',
    code: '006',
    name: 'GLACIER',
    description: 'Cold ice-white and desaturated mineral slate with calm, restrained elevation.',
    generatorParams: {
      lineCount: 92,
      lineThickness: 1.05,
      amplitude: 0.4,
      sampleResolution: 304,
      perspective: 0.5,
      occlusion: true,
      backgroundColor: '#0B1218',
      foregroundColor: '#DCE8F2',
    },
    analysisParams: {
      brightness: 0.04,
      contrast: 1.15,
      invert: false,
      smoothing: 0.62,
      mirror: false,
      quality: 'standard',
    },
  }),
  createFactoryPreset({
    id: 'factory-fault',
    code: '007',
    name: 'FAULT',
    description: 'Extreme vertical displacement, steep perspective, dramatic architectural occlusion.',
    generatorParams: {
      lineCount: 88,
      lineThickness: 1.4,
      amplitude: 0.92,
      sampleResolution: 320,
      perspective: 0.84,
      occlusion: true,
      backgroundColor: '#050505',
      foregroundColor: '#EFECE6',
    },
    analysisParams: {
      brightness: -0.12,
      contrast: 1.44,
      invert: false,
      smoothing: 0.46,
      mirror: false,
      quality: 'standard',
    },
  }),
  createFactoryPreset({
    id: 'factory-eclipse',
    code: '008',
    name: 'ECLIPSE',
    description: 'Sparse bold lines, inverted luminance signal, carved silhouettes and negative space.',
    generatorParams: {
      lineCount: 38,
      lineThickness: 1.75,
      amplitude: 0.46,
      sampleResolution: 224,
      perspective: 0.18,
      occlusion: true,
      backgroundColor: '#040404',
      foregroundColor: '#E8E8E4',
    },
    analysisParams: {
      brightness: -0.04,
      contrast: 1.48,
      invert: true,
      smoothing: 0.55,
      mirror: false,
      quality: 'standard',
    },
  }),
]);

export const DEFAULT_FACTORY_PRESET = FACTORY_PRESETS[0];

export function isFactoryPresetId(id: string): boolean {
  return FACTORY_PRESETS.some((p) => p.id === id);
}
