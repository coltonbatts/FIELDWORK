import type { ExportResolutionPreset } from '@/types';
import { clampNumber } from '@/utils/composition';

export interface ExportDimensionInput {
  preset: ExportResolutionPreset;
  compositionAspect: number;
  viewportRenderWidth: number;
  viewportRenderHeight: number;
  customWidth: number;
  customHeight: number;
  lockAspect: boolean;
  maxTextureSize: number;
}

export interface ExportDimensions {
  width: number;
  height: number;
  clampedToGpuLimit: boolean;
}

/**
 * Resolves target offscreen PNG export pixel dimensions independently of browser
 * window dimensions or monitor DPR while respecting composition aspect ratio
 * and GPU texture/renderbuffer size limits.
 */
export function computeExportDimensions(input: ExportDimensionInput): ExportDimensions {
  const aspect = clampNumber(input.compositionAspect, 0.2, 5.0);
  const maxDim = Math.max(256, Math.floor(input.maxTextureSize));

  let rawWidth: number;
  let rawHeight: number;

  switch (input.preset) {
    case 'viewport': {
      rawWidth = Math.max(64, Math.round(input.viewportRenderWidth));
      rawHeight = Math.max(64, Math.round(input.viewportRenderHeight));
      break;
    }
    case '1080p': {
      // Standard 1080p envelope respecting composition aspect ratio
      if (aspect >= 1) {
        rawHeight = 1080;
        rawWidth = Math.round(1080 * aspect);
      } else {
        rawWidth = 1080;
        rawHeight = Math.round(1080 / aspect);
      }
      break;
    }
    case '2160p': {
      // Standard 4K / 2160p envelope respecting composition aspect ratio
      if (aspect >= 1) {
        rawHeight = 2160;
        rawWidth = Math.round(2160 * aspect);
      } else {
        rawWidth = 2160;
        rawHeight = Math.round(2160 / aspect);
      }
      break;
    }
    case '4096-long': {
      // Exact 4096 px long edge (e.g. 4096x4096 for 1:1, 4096x2731 for 3:2)
      if (aspect >= 1) {
        rawWidth = 4096;
        rawHeight = Math.round(4096 / aspect);
      } else {
        rawHeight = 4096;
        rawWidth = Math.round(4096 * aspect);
      }
      break;
    }
    case 'custom': {
      rawWidth = Math.max(64, Math.round(input.customWidth || 1920));
      if (input.lockAspect) {
        rawHeight = Math.max(64, Math.round(rawWidth / aspect));
      } else {
        rawHeight = Math.max(64, Math.round(input.customHeight || 1080));
      }
      break;
    }
  }

  let clampedToGpuLimit = false;
  if (rawWidth > maxDim || rawHeight > maxDim) {
    clampedToGpuLimit = true;
    const scale = maxDim / Math.max(rawWidth, rawHeight);
    rawWidth = Math.max(64, Math.floor(rawWidth * scale));
    rawHeight = Math.max(64, Math.floor(rawHeight * scale));
  }

  return {
    width: rawWidth,
    height: rawHeight,
    clampedToGpuLimit,
  };
}

function sanitizeSegment(text: string): string {
  const cleaned = text
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'CUSTOM';
}

/**
 * Generates descriptive, collision-protected filenames:
 *   FIELDWORK_001_TOPOGRAPHY_SURVEY_20261213_001.png
 */
export function buildExportFilename(options: {
  generatorCode: string;
  generatorName: string;
  presetName?: string;
  sequence: number;
  date?: Date;
}): string {
  const date = options.date ?? new Date();
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(Math.max(1, Math.floor(n))).padStart(3, '0');
  const ymd = `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;

  const code = sanitizeSegment(options.generatorCode);
  const gen = sanitizeSegment(options.generatorName);
  const preset = sanitizeSegment(options.presetName || 'UNTITLED');

  return `FIELDWORK_${code}_${gen}_${preset}_${ymd}_${pad3(options.sequence)}.png`;
}
