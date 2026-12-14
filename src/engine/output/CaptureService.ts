export function formatCaptureFilename(generatorCode: string, generatorName: string): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    '-',
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join('');
  const slug = generatorName.toLowerCase().replace(/\s+/g, '-');
  return `fieldwork-${generatorCode}-${slug}-${stamp}.png`;
}

/**
 * Exports the raw WebGL artwork canvas to a clean PNG file with zero UI elements.
 * Expects caller to trigger an immediate synchronous render right before invoking.
 */
export async function exportCanvasToPng(
  canvas: HTMLCanvasElement,
  generatorCode: string,
  generatorName: string,
): Promise<string> {
  const filename = formatCaptureFilename(generatorCode, generatorName);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png');
  });

  if (!blob) {
    throw new Error('Failed to encode canvas artwork to PNG.');
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Defer revocation briefly so the browser finishes initiating the download
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
