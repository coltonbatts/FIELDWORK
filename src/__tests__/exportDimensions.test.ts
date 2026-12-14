import { describe, expect, it } from 'vitest';
import {
  buildExportFilename,
  computeExportDimensions,
} from '@/utils/exportDimensions';

describe('Independent-resolution PNG export dimensions & naming', () => {
  it('computes exact 4096x4096 for 1:1 square regardless of tiny browser viewport', () => {
    const dims = computeExportDimensions({
      preset: '4096-long',
      compositionAspect: 1.0,
      viewportRenderWidth: 640,
      viewportRenderHeight: 640,
      customWidth: 1000,
      customHeight: 1000,
      lockAspect: true,
      maxTextureSize: 8192,
    });
    expect(dims).toEqual({ width: 4096, height: 4096, clampedToGpuLimit: false });
  });

  it('respects composition aspect ratio for 1080p, 2160p, and 4096px long edge', () => {
    const hd16x9 = computeExportDimensions({
      preset: '1080p',
      compositionAspect: 16 / 9,
      viewportRenderWidth: 800,
      viewportRenderHeight: 450,
      customWidth: 1920,
      customHeight: 1080,
      lockAspect: true,
      maxTextureSize: 8192,
    });
    expect(hd16x9).toEqual({ width: 1920, height: 1080, clampedToGpuLimit: false });

    const uhd9x16 = computeExportDimensions({
      preset: '2160p',
      compositionAspect: 9 / 16,
      viewportRenderWidth: 450,
      viewportRenderHeight: 800,
      customWidth: 1920,
      customHeight: 1080,
      lockAspect: true,
      maxTextureSize: 8192,
    });
    expect(uhd9x16).toEqual({ width: 2160, height: 3840, clampedToGpuLimit: false });

    const long3x2 = computeExportDimensions({
      preset: '4096-long',
      compositionAspect: 1.5,
      viewportRenderWidth: 900,
      viewportRenderHeight: 600,
      customWidth: 1920,
      customHeight: 1080,
      lockAspect: true,
      maxTextureSize: 8192,
    });
    expect(long3x2).toEqual({ width: 4096, height: 2731, clampedToGpuLimit: false });
  });

  it('clamps gracefully to GPU texture limits while preserving aspect ratio', () => {
    const clamped = computeExportDimensions({
      preset: 'custom',
      compositionAspect: 2.0,
      viewportRenderWidth: 800,
      viewportRenderHeight: 400,
      customWidth: 8000,
      customHeight: 4000,
      lockAspect: true,
      maxTextureSize: 4096,
    });
    expect(clamped).toEqual({ width: 4096, height: 2048, clampedToGpuLimit: true });
  });

  it('generates collision-protected descriptive filenames', () => {
    const fixedDate = new Date(2026, 11, 13, 19, 30, 0);
    const f1 = buildExportFilename({
      generatorCode: '001',
      generatorName: 'TOPOGRAPHY',
      presetName: 'SURVEY',
      sequence: 1,
      date: fixedDate,
    });
    const f2 = buildExportFilename({
      generatorCode: '001',
      generatorName: 'TOPOGRAPHY',
      presetName: 'My Custom Study!',
      sequence: 2,
      date: fixedDate,
    });
    expect(f1).toBe('FIELDWORK_001_TOPOGRAPHY_SURVEY_20261213_001.png');
    expect(f2).toBe('FIELDWORK_001_TOPOGRAPHY_MY_CUSTOM_STUDY_20261213_002.png');
  });
});
