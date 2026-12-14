import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImageInput } from '@/engine/inputs/ImageInput';
import { WebcamInput } from '@/engine/inputs/WebcamInput';

function createMockMediaStream() {
  const stop = vi.fn();
  const track = {
    label: 'Studio Camera Mock',
    stop,
  } as unknown as MediaStreamTrack;
  const stream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  } as unknown as MediaStream;
  return { stream, stop };
}

describe('Asynchronous input lifecycle, cancellation, and invalid image recovery', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('immediately releases webcam MediaStream tracks if disposed while getUserMedia is pending', async () => {
    const { stream, stop } = createMockMediaStream();
    let resolveGUM!: (s: MediaStream) => void;
    const pendingGUM = new Promise<MediaStream>((resolve) => {
      resolveGUM = resolve;
    });

    vi.stubGlobal('navigator', {
      mediaDevices: {
        getUserMedia: vi.fn(() => pendingGUM),
      },
    });

    const webcam = new WebcamInput();
    const activation = webcam.activate();

    // User switches input or engine disposes BEFORE camera permission resolves
    webcam.dispose();
    resolveGUM(stream);

    await expect(activation).rejects.toThrow(/cancelled/i);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(webcam.getTexture()).toBeNull();
    expect(webcam.getStatus().ready).toBe(false);
  });

  it('rejects empty files and unsupported file types cleanly without touching URL.createObjectURL', async () => {
    const createSpy = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: createSpy, revokeObjectURL: vi.fn() });

    const input = new ImageInput();

    const emptyFile = new File([], 'empty.png', { type: 'image/png' });
    await expect(input.loadFile(emptyFile)).rejects.toThrow(/empty/i);
    expect(createSpy).not.toHaveBeenCalled();

    const textFile = new File(['hello world'], 'notes.txt', { type: 'text/plain' });
    await expect(input.loadFile(textFile)).rejects.toThrow(/unsupported/i);
    expect(createSpy).not.toHaveBeenCalled();
    expect(input.getStatus().ready).toBe(false);
  });

  it('always revokes temporary object URLs when image decoding fails', async () => {
    const revokeSpy = vi.fn();
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => 'blob:mock-corrupt-image'),
      revokeObjectURL: revokeSpy,
    });

    class FailingImage {
      decoding = 'async';
      naturalWidth = 0;
      naturalHeight = 0;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', FailingImage);

    const input = new ImageInput();
    const corrupt = new File([new Uint8Array([1, 2, 3, 4])], 'corrupt.png', { type: 'image/png' });

    await expect(input.loadFile(corrupt)).rejects.toThrow(/unable to decode/i);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-corrupt-image');
    expect(input.getTexture()).toBeNull();
    expect(input.getStatus().ready).toBe(false);
  });
});
