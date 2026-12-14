import * as THREE from 'three';
import type {
  AnalysisFrame,
  CompositionSettings,
  ExportResult,
  VisualGenerator,
} from '@/types';
import { buildExportFilename } from '@/utils/exportDimensions';

let exportSequenceCounter = 0;

export function nextExportSequence(): number {
  exportSequenceCounter += 1;
  return exportSequenceCounter;
}

export function resetExportSequenceForTests(): void {
  exportSequenceCounter = 0;
}

export function getMaxExportDimension(renderer: THREE.WebGLRenderer): number {
  const gl = renderer.getContext();
  const maxTex = renderer.capabilities?.maxTextureSize || 4096;
  const maxRb = gl ? (gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number) || maxTex : maxTex;
  // Cap to 8192 for safe browser canvas / RGBA8 pixel buffer allocation (~256 MB max)
  return Math.min(8192, maxTex, maxRb);
}

export interface OffscreenExportOptions {
  renderer: THREE.WebGLRenderer;
  generator: VisualGenerator<Record<string, unknown>>;
  analysis: AnalysisFrame;
  composition: CompositionSettings;
  width: number;
  height: number;
  referencePreviewHeight: number;
  presetName?: string;
  elapsed: number;
}

/**
 * Renders the active generator directly into an offscreen WebGLRenderTarget at
 * arbitrary resolution (up to GPU limits, e.g. 4096x4096), encodes a clean PNG
 * with zero UI chrome or guides, preserves proportional visual line weight and
 * exact sRGB colors, and disposes all temporary GPU memory before returning.
 */
export async function renderOffscreenPng(options: OffscreenExportOptions): Promise<ExportResult> {
  const {
    renderer,
    generator,
    analysis,
    composition,
    width,
    height,
    referencePreviewHeight,
    presetName,
    elapsed,
  } = options;

  const maxDim = getMaxExportDimension(renderer);
  if (width > maxDim || height > maxDim) {
    throw new Error(
      `Requested export (${width}×${height}) exceeds GPU maximum (${maxDim}×${maxDim}).`,
    );
  }

  const prevTarget = renderer.getRenderTarget();
  const prevViewport = new THREE.Vector4();
  const prevScissor = new THREE.Vector4();
  const prevScissorTest = renderer.getScissorTest();
  renderer.getViewport(prevViewport);
  renderer.getScissor(prevScissor);

  let exportTarget: THREE.WebGLRenderTarget | null = null;

  try {
    exportTarget = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });

    // Preserve proportional stroke thickness relative to the live preview canvas height
    const safePreviewH = Math.max(120, referencePreviewHeight);
    const proportionalPixelRatio = height / safePreviewH;

    renderer.setScissorTest(false);
    generator.render({
      renderer,
      target: exportTarget,
      analysis,
      composition,
      viewportWidth: width / proportionalPixelRatio,
      viewportHeight: height / proportionalPixelRatio,
      pixelRatio: proportionalPixelRatio,
      elapsed,
      dt: 0,
    });

    const pixels = new Uint8Array(width * height * 4);
    renderer.readRenderTargetPixels(exportTarget, 0, 0, width, height, pixels);

    // Flip WebGL bottom-left origin into top-left ImageData for PNG encoding
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to allocate 2D canvas context for PNG encoding.');
    }

    const imageData = ctx.createImageData(width, height);
    const dst = imageData.data;
    const rowBytes = width * 4;
    for (let y = 0; y < height; y++) {
      const srcOffset = (height - 1 - y) * rowBytes;
      const dstOffset = y * rowBytes;
      dst.set(pixels.subarray(srcOffset, srcOffset + rowBytes), dstOffset);
    }
    ctx.putImageData(imageData, 0, 0);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/png');
    });

    if (!blob) {
      throw new Error('Browser failed to encode offscreen artwork to PNG.');
    }

    const filename = buildExportFilename({
      generatorCode: generator.code,
      generatorName: generator.name,
      presetName,
      sequence: nextExportSequence(),
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);

    return {
      filename,
      width,
      height,
      bytes: blob.size,
    };
  } finally {
    exportTarget?.dispose();
    renderer.setRenderTarget(prevTarget);
    renderer.setViewport(prevViewport);
    renderer.setScissor(prevScissor);
    renderer.setScissorTest(prevScissorTest);
  }
}
