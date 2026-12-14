import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ExportDialog } from '@/components/ExportDialog';
import { LeftPanel } from '@/components/LeftPanel';
import { RightPanel, type RightPanelTab } from '@/components/RightPanel';
import { StatusBar } from '@/components/StatusBar';
import { TopBar } from '@/components/TopBar';
import { Viewport } from '@/components/Viewport';
import { FieldworkEngine } from '@/engine/pipeline/FieldworkEngine';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import {
  extractAnalysisParams,
  extractGeneratorParams,
  useFieldworkStore,
} from '@/stores/useFieldworkStore';
import type { InputSourceKind } from '@/types';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<FieldworkEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const spaceStateRef = useRef({ held: false, dragged: false });
  const stageSizeRef = useRef({ width: 936, height: 832 });

  const [rightTab, setRightTab] = useState<RightPanelTab>('params');
  const [maxTextureSize, setMaxTextureSize] = useState(4096);

  const uiHidden = useFieldworkStore((s) => s.uiHidden);
  const darkroomMode = useFieldworkStore((s) => s.darkroomMode);
  const topography = useFieldworkStore((s) => s.topography);
  const analysisQuality = useFieldworkStore((s) => s.analysisQuality);
  const composition = useFieldworkStore((s) => s.composition);

  const chromeHidden = uiHidden || darkroomMode;

  const notify = useCallback((message: string) => {
    const store = useFieldworkStore.getState();
    if (store.darkroomMode) return;
    store.showToast(message);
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
    if (!canvas) return;

    const engine = new FieldworkEngine(canvas, {
      onTelemetry: (telemetry) => useFieldworkStore.getState().setTelemetry(telemetry),
      onInputStatus: (status) => useFieldworkStore.getState().setInputStatus(status),
    });
    engineRef.current = engine;
    setMaxTextureSize(engine.getMaxExportDimension());

    const initial = useFieldworkStore.getState();
    engine.setGeneratorParams(extractGeneratorParams(initial.topography));
    engine.setAnalysisParams(
      extractAnalysisParams(initial.topography, initial.analysisQuality),
    );
    engine.setComposition(initial.composition);

    void engine.start(stageSizeRef.current.width, stageSizeRef.current.height);

    return () => {
      engine.dispose();
      engineRef.current = null;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Push parameter, analysis, and composition changes without restarting render loop
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setGeneratorParams(extractGeneratorParams(topography));
    engine.setAnalysisParams(extractAnalysisParams(topography, analysisQuality));
  }, [topography, analysisQuality]);

  useEffect(() => {
    engineRef.current?.setComposition(composition);
  }, [composition]);

  // Sync browser fullscreen state
  useEffect(() => {
    const handleFsChange = () => {
      useFieldworkStore.getState().setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleStageResize = useCallback((width: number, height: number) => {
    stageSizeRef.current = { width, height };
    engineRef.current?.resize(width, height);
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
        if (status.error) {
          notify(status.error.toUpperCase());
        } else {
          notify(`IMAGE LOADED: ${status.detail}`);
        }
      } finally {
        useFieldworkStore.getState().setInputActivating(false);
      }
    },
    [notify],
  );

  const handleFileInputChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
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
    notify('RESET TO 001 SURVEY FACTORY DEFAULTS');
  }, [notify]);

  const handleCyclePreset = useCallback(
    (dir: 1 | -1) => {
      const next = useFieldworkStore.getState().cyclePreset(dir);
      notify(`PRESET: ${next.code ? `${next.code} ` : ''}${next.name}`);
    },
    [notify],
  );

  const executeExport = useCallback(
    async (useCurrentViewport?: boolean) => {
      const engine = engineRef.current;
      if (!engine) return;

      const state = useFieldworkStore.getState();
      if (state.exporting) return;

      const activePreset = state.getActivePreset();
      state.setExporting(true);

      try {
        const result = await engine.exportStill({
          preset: useCurrentViewport ? 'viewport' : state.exportPrefs.preset,
          customWidth: state.exportPrefs.customWidth,
          customHeight: state.exportPrefs.customHeight,
          lockAspect: state.exportPrefs.lockAspect,
          presetName: activePreset?.name ?? 'CUSTOM',
        });
        state.setExportDialogOpen(false);
        notify(`EXPORTED ${result.filename} (${result.width}×${result.height})`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'PNG EXPORT FAILED';
        notify(msg.toUpperCase());
      } finally {
        useFieldworkStore.getState().setExporting(false);
      }
    },
    [notify],
  );

  useKeyboardShortcuts({
    onQuickCapture: () => void executeExport(false),
    onToggleFullscreen: handleToggleFullscreen,
    onReset: handleReset,
    onCyclePreset: handleCyclePreset,
    onNotify: notify,
    spaceStateRef,
  });

  return (
    <div
      className={`fw-shell ${chromeHidden ? 'fw-ui-hidden' : ''}`}
      onPointerDown={(event) => {
        const target = event.target as HTMLElement | null;
        if (
          document.activeElement instanceof HTMLElement &&
          target &&
          !target.closest('input, textarea, select')
        ) {
          document.activeElement.blur();
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="fw-sr-only"
        aria-label="Import local photograph"
        onChange={handleFileInputChange}
      />

      {!chromeHidden ? (
        <TopBar
          onSelectInput={(kind) => void handleSelectInput(kind)}
          onTriggerImageUpload={handleTriggerImageUpload}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenExport={() => useFieldworkStore.getState().setExportDialogOpen(true)}
          onOpenPresets={() => setRightTab('presets')}
        />
      ) : null}

      {!chromeHidden ? (
        <LeftPanel
          onTriggerImageUpload={handleTriggerImageUpload}
          onReleaseWebcam={handleReleaseWebcam}
        />
      ) : null}

      <Viewport
        canvasRef={canvasRef}
        spaceStateRef={spaceStateRef}
        onStageResize={handleStageResize}
        onDropImage={(file) => void handleLoadImageFile(file)}
      />

      {!chromeHidden ? (
        <RightPanel
          activeTab={rightTab}
          onSelectTab={setRightTab}
          onReset={handleReset}
          onNotify={notify}
        />
      ) : null}

      {!chromeHidden ? <StatusBar /> : null}

      <ExportDialog
        maxTextureSize={maxTextureSize}
        onConfirmExport={() => void executeExport(false)}
      />
    </div>
  );
}
