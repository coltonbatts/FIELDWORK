import { useCallback, useEffect, useRef, type ChangeEvent } from 'react';
import { LeftPanel } from '@/components/LeftPanel';
import { RightPanel } from '@/components/RightPanel';
import { StatusBar } from '@/components/StatusBar';
import { TopBar } from '@/components/TopBar';
import { Viewport } from '@/components/Viewport';
import { FieldworkEngine } from '@/engine/pipeline/FieldworkEngine';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useFieldworkStore } from '@/stores/useFieldworkStore';
import type { InputSourceKind } from '@/types';

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<FieldworkEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const uiHidden = useFieldworkStore((s) => s.uiHidden);
  const topography = useFieldworkStore((s) => s.topography);

  const notify = useCallback((message: string) => {
    useFieldworkStore.getState().showToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      useFieldworkStore.getState().showToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  // Mount and manage headless graphics engine lifecycle
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new FieldworkEngine(canvas, {
      onTelemetry: (telemetry) => useFieldworkStore.getState().setTelemetry(telemetry),
      onInputStatus: (status) => useFieldworkStore.getState().setInputStatus(status),
    });
    engineRef.current = engine;

    const rect = container.getBoundingClientRect();
    void engine.start(rect.width, rect.height);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          engine.resize(width, height);
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      engine.dispose();
      engineRef.current = null;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Push parameter changes into engine without restarting render loop
  useEffect(() => {
    engineRef.current?.setParams(topography);
  }, [topography]);

  // Sync browser fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      useFieldworkStore.getState().setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleSelectInput = useCallback(
    async (kind: InputSourceKind) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (kind === 'image') {
        fileInputRef.current?.click();
        return;
      }

      useFieldworkStore.getState().setInputActivating(true);
      try {
        const status = await engine.setInputSource(kind);
        if (status.error) {
          notify(status.error.toUpperCase());
        } else {
          notify(`INPUT: ${status.label}`);
        }
      } finally {
        useFieldworkStore.getState().setInputActivating(false);
      }
    },
    [notify],
  );

  const handleLoadImageFile = useCallback(
    async (file: File) => {
      const engine = engineRef.current;
      if (!engine) return;

      useFieldworkStore.getState().setInputActivating(true);
      try {
        const status = await engine.loadImageFile(file);
        notify(`IMAGE LOADED: ${status.detail}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load image.';
        useFieldworkStore.getState().setInputStatus({
          ...useFieldworkStore.getState().inputStatus,
          error: msg,
        });
        notify(msg.toUpperCase());
      } finally {
        useFieldworkStore.getState().setInputActivating(false);
      }
    },
    [notify],
  );

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      // Reset input value so selecting the same file again still triggers onChange
      event.target.value = '';
      if (file) {
        void handleLoadImageFile(file);
      }
    },
    [handleLoadImageFile],
  );

  const handleTriggerImageUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleReleaseWebcam = useCallback(() => {
    void handleSelectInput('procedural');
  }, [handleSelectInput]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .catch(() => notify('FULLSCREEN UNAVAILABLE IN THIS CONTEXT'));
    } else {
      document.exitFullscreen().catch(() => undefined);
    }
  }, [notify]);

  const handleReset = useCallback(() => {
    useFieldworkStore.getState().resetTopography();
    notify('RESET 001 TOPOGRAPHY TO DEFAULTS');
  }, [notify]);

  const handleCapturePng = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    try {
      const filename = await engine.capturePng();
      notify(`CAPTURED ${filename}`);
    } catch {
      notify('PNG CAPTURE FAILED');
    }
  }, [notify]);

  useKeyboardShortcuts({
    onCapture: () => void handleCapturePng(),
    onToggleFullscreen: handleToggleFullscreen,
    onReset: handleReset,
    onNotify: notify,
  });

  return (
    <div className={`fw-shell ${uiHidden ? 'fw-ui-hidden' : ''}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="fw-sr-only"
        aria-label="Import local photograph"
        onChange={handleFileInputChange}
      />

      {!uiHidden ? (
        <TopBar
          onSelectInput={(kind) => void handleSelectInput(kind)}
          onTriggerImageUpload={handleTriggerImageUpload}
          onToggleFullscreen={handleToggleFullscreen}
          onCapturePng={() => void handleCapturePng()}
        />
      ) : null}

      {!uiHidden ? (
        <LeftPanel
          onTriggerImageUpload={handleTriggerImageUpload}
          onReleaseWebcam={handleReleaseWebcam}
        />
      ) : null}

      <Viewport
        containerRef={containerRef}
        canvasRef={canvasRef}
        onDropImage={(file) => void handleLoadImageFile(file)}
      />

      {!uiHidden ? <RightPanel onReset={handleReset} /> : null}

      {!uiHidden ? <StatusBar /> : null}
    </div>
  );
}
