import { create } from 'zustand';
import {
  DEFAULT_FACTORY_PRESET,
  FACTORY_PRESETS,
  isFactoryPresetId,
} from '@/presets/factoryPresets';
import {
  generateCustomPresetId,
  loadCustomPresets,
  loadLastSession,
  parsePresetFromJson,
  PRESET_SCHEMA_VERSION,
  saveCustomPresets,
  saveLastSession,
} from '@/presets/presetStorage';
import { DEFAULT_TOPOGRAPHY_PARAMS } from '@/presets/topographyPresets';
import type {
  AnalysisParams,
  AnalysisQuality,
  CompositionGuides,
  CompositionSettings,
  ExportResolutionPreset,
  FieldworkPreset,
  GeneratorId,
  InputSourceKind,
  InputSourceStatus,
  PerformanceTelemetry,
  TopographyGeneratorParams,
  TopographyParams,
  ViewportNavigation,
} from '@/types';
import { DEFAULT_COMPOSITION, sanitizeComposition } from '@/utils/composition';

export interface ExportPreferences {
  preset: ExportResolutionPreset;
  customWidth: number;
  customHeight: number;
  lockAspect: boolean;
}

interface FieldworkState {
  activeGenerator: GeneratorId;
  inputKind: InputSourceKind;
  inputStatus: InputSourceStatus;
  inputActivating: boolean;

  topography: TopographyParams;
  analysisQuality: AnalysisQuality;

  composition: CompositionSettings;
  guides: CompositionGuides;
  navigation: ViewportNavigation;

  customPresets: FieldworkPreset[];
  activePresetId: string | null;
  presetDirty: boolean;

  exportDialogOpen: boolean;
  exporting: boolean;
  exportPrefs: ExportPreferences;

  uiHidden: boolean;
  darkroomMode: boolean;
  diagnosticsOpen: boolean;
  isFullscreen: boolean;
  toastMessage: string | null;

  telemetry: PerformanceTelemetry;

  // Parameter actions
  setActiveGenerator: (id: GeneratorId) => void;
  setTopographyParam: <K extends keyof TopographyParams>(
    key: K,
    value: TopographyParams[K],
  ) => void;
  setAnalysisQuality: (quality: AnalysisQuality) => void;
  toggleFreeze: () => void;
  resetTopography: () => void;

  // Composition & viewport navigation actions
  setComposition: (patch: Partial<CompositionSettings>) => void;
  fitComposition: () => void;
  fillComposition: () => void;
  centerComposition: () => void;
  resetComposition: () => void;
  setGuide: <K extends keyof CompositionGuides>(key: K, value: boolean) => void;
  setNavigation: (patch: Partial<ViewportNavigation>) => void;
  resetNavigation: () => void;

  // Preset actions
  getAllPresets: () => FieldworkPreset[];
  getActivePreset: () => FieldworkPreset | null;
  selectPreset: (presetId: string) => FieldworkPreset | null;
  cyclePreset: (direction: 1 | -1) => FieldworkPreset;
  saveNewPreset: (name: string, description?: string) => FieldworkPreset;
  duplicatePreset: (presetId: string) => FieldworkPreset | null;
  renameCustomPreset: (presetId: string, nextName: string) => boolean;
  deleteCustomPreset: (presetId: string) => boolean;
  importPresetJson: (jsonText: string) => { ok: true; preset: FieldworkPreset } | { ok: false; error: string };

  // Input actions
  setInputKind: (kind: InputSourceKind) => void;
  setInputStatus: (status: InputSourceStatus) => void;
  setInputActivating: (activating: boolean) => void;
  clearInputError: () => void;

  // Export & viewing mode actions
  setExportDialogOpen: (open: boolean) => void;
  setExporting: (exporting: boolean) => void;
  setExportPrefs: (patch: Partial<ExportPreferences>) => void;

  toggleUiHidden: () => void;
  setUiHidden: (hidden: boolean) => void;
  setDarkroomMode: (enabled: boolean) => void;
  toggleDarkroomMode: () => void;
  toggleDiagnostics: () => void;
  setIsFullscreen: (fullscreen: boolean) => void;
  showToast: (message: string | null) => void;

  setTelemetry: (telemetry: PerformanceTelemetry) => void;
}

const INITIAL_INPUT_STATUS: InputSourceStatus = {
  kind: 'procedural',
  sourceId: 'procedural:harmonic-terrain',
  label: 'PROCEDURAL',
  detail: 'HARMONIC TERRAIN',
  width: 512,
  height: 340,
  ready: false,
  error: null,
};

const INITIAL_TELEMETRY: PerformanceTelemetry = {
  fps: 0,
  frameTimeMs: 0,
  renderWidth: 0,
  renderHeight: 0,
  analysisWidth: 512,
  analysisHeight: 340,
  analysisQuality: 'standard',
  pixelRatio: 1,
  activeInput: 'PROCEDURAL',
  activeGenerator: '001 TOPOGRAPHY',
  activeAnalysis: 'luminance',
  drawCalls: 0,
  triangles: 0,
  textures: 0,
  geometries: 0,
};

export function extractGeneratorParams(t: TopographyParams): TopographyGeneratorParams {
  return {
    lineCount: t.lineCount,
    lineThickness: t.lineThickness,
    amplitude: t.amplitude,
    sampleResolution: t.sampleResolution,
    perspective: t.perspective,
    occlusion: t.occlusion,
    backgroundColor: t.backgroundColor,
    foregroundColor: t.foregroundColor,
  };
}

export function extractAnalysisParams(
  t: TopographyParams,
  quality: AnalysisQuality,
): AnalysisParams {
  return {
    brightness: t.brightness,
    contrast: t.contrast,
    invert: t.invert,
    smoothing: t.smoothing,
    mirror: t.mirror,
    freeze: t.freeze,
    quality,
  };
}

function presetToTopographyParams(preset: FieldworkPreset, preserveFreeze: boolean): TopographyParams {
  return {
    ...preset.generatorParams,
    brightness: preset.analysisParams.brightness,
    contrast: preset.analysisParams.contrast,
    invert: preset.analysisParams.invert,
    smoothing: preset.analysisParams.smoothing,
    mirror: preset.analysisParams.mirror,
    freeze: preserveFreeze,
  };
}

function buildInitialState() {
  const customPresets = loadCustomPresets();
  const hasDeterministicUrl =
    typeof window !== 'undefined' &&
    (new URLSearchParams(window.location.search).has('fixedTime') ||
      new URLSearchParams(window.location.search).has('preset'));

  const urlPresetId =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('preset')
      : null;

  if (urlPresetId) {
    const all = [...FACTORY_PRESETS, ...customPresets];
    const matched = all.find(
      (p) => p.id === urlPresetId || p.name.toLowerCase() === urlPresetId.toLowerCase(),
    );
    if (matched) {
      return {
        customPresets,
        activePresetId: matched.id,
        topography: presetToTopographyParams(matched, false),
        analysisQuality: matched.analysisParams.quality,
        composition: { ...matched.composition },
      };
    }
  }

  if (!hasDeterministicUrl) {
    const restored = loadLastSession();
    if (restored) {
      return {
        customPresets,
        activePresetId: restored.activePresetId,
        topography: {
          ...restored.generatorParams,
          brightness: restored.analysisParams.brightness,
          contrast: restored.analysisParams.contrast,
          invert: restored.analysisParams.invert,
          smoothing: restored.analysisParams.smoothing,
          mirror: restored.analysisParams.mirror,
          freeze: false,
        },
        analysisQuality: restored.analysisParams.quality,
        composition: restored.composition,
      };
    }
  }

  return {
    customPresets,
    activePresetId: DEFAULT_FACTORY_PRESET.id,
    topography: { ...DEFAULT_TOPOGRAPHY_PARAMS },
    analysisQuality: 'standard' as AnalysisQuality,
    composition: { ...DEFAULT_COMPOSITION },
  };
}

const boot = buildInitialState();

function persistSessionFromState(state: FieldworkState): void {
  saveLastSession({
    schemaVersion: PRESET_SCHEMA_VERSION,
    activePresetId: state.activePresetId,
    generatorId: state.activeGenerator,
    generatorParams: extractGeneratorParams(state.topography),
    analysisParams: {
      brightness: state.topography.brightness,
      contrast: state.topography.contrast,
      invert: state.topography.invert,
      smoothing: state.topography.smoothing,
      mirror: state.topography.mirror,
      quality: state.analysisQuality,
    },
    composition: state.composition,
  });
}

export const useFieldworkStore = create<FieldworkState>((set, get) => ({
  activeGenerator: 'topography',
  inputKind: 'procedural',
  inputStatus: INITIAL_INPUT_STATUS,
  inputActivating: false,

  topography: boot.topography,
  analysisQuality: boot.analysisQuality,

  composition: boot.composition,
  guides: {
    thirds: false,
    crosshair: false,
    safeMargins: false,
  },
  navigation: {
    zoom: 1,
    panX: 0,
    panY: 0,
  },

  customPresets: boot.customPresets,
  activePresetId: boot.activePresetId,
  presetDirty: false,

  exportDialogOpen: false,
  exporting: false,
  exportPrefs: {
    preset: '4096-long',
    customWidth: 4096,
    customHeight: 4096,
    lockAspect: true,
  },

  uiHidden: false,
  darkroomMode: false,
  diagnosticsOpen: false,
  isFullscreen: false,
  toastMessage: null,

  telemetry: INITIAL_TELEMETRY,

  setActiveGenerator: (id) => set({ activeGenerator: id }),

  setTopographyParam: (key, value) => {
    set((state) => ({
      topography: {
        ...state.topography,
        [key]: value,
      },
      presetDirty: key === 'freeze' ? state.presetDirty : true,
    }));
    if (key !== 'freeze') {
      persistSessionFromState(get());
    }
  },

  setAnalysisQuality: (quality) => {
    set({ analysisQuality: quality, presetDirty: true });
    persistSessionFromState(get());
  },

  toggleFreeze: () =>
    set((state) => ({
      topography: {
        ...state.topography,
        freeze: !state.topography.freeze,
      },
    })),

  resetTopography: () => {
    set({
      topography: { ...DEFAULT_TOPOGRAPHY_PARAMS },
      analysisQuality: 'standard',
      composition: { ...DEFAULT_COMPOSITION },
      navigation: { zoom: 1, panX: 0, panY: 0 },
      activePresetId: DEFAULT_FACTORY_PRESET.id,
      presetDirty: false,
    });
    persistSessionFromState(get());
  },

  setComposition: (patch) => {
    set((state) => ({
      composition: sanitizeComposition({ ...state.composition, ...patch }),
      presetDirty: true,
    }));
    persistSessionFromState(get());
  },

  fitComposition: () => {
    get().setComposition({ fitMode: 'contain', scale: 1, offsetX: 0, offsetY: 0, rotation: 0 });
  },

  fillComposition: () => {
    get().setComposition({ fitMode: 'cover', scale: 1, offsetX: 0, offsetY: 0, rotation: 0 });
  },

  centerComposition: () => {
    get().setComposition({ offsetX: 0, offsetY: 0 });
  },

  resetComposition: () => {
    set({
      composition: { ...DEFAULT_COMPOSITION },
      presetDirty: true,
    });
    persistSessionFromState(get());
  },

  setGuide: (key, value) =>
    set((state) => ({
      guides: {
        ...state.guides,
        [key]: value,
      },
    })),

  setNavigation: (patch) =>
    set((state) => ({
      navigation: {
        zoom: Math.min(4, Math.max(0.35, patch.zoom ?? state.navigation.zoom)),
        panX: patch.panX ?? state.navigation.panX,
        panY: patch.panY ?? state.navigation.panY,
      },
    })),

  resetNavigation: () => set({ navigation: { zoom: 1, panX: 0, panY: 0 } }),

  getAllPresets: () => [...FACTORY_PRESETS, ...get().customPresets],

  getActivePreset: () => {
    const id = get().activePresetId;
    if (!id) return null;
    return get().getAllPresets().find((p) => p.id === id) ?? null;
  },

  selectPreset: (presetId) => {
    const preset = get().getAllPresets().find((p) => p.id === presetId);
    if (!preset) return null;
    const preserveFreeze = get().topography.freeze;
    set({
      activePresetId: preset.id,
      presetDirty: false,
      topography: presetToTopographyParams(preset, preserveFreeze),
      analysisQuality: preset.analysisParams.quality,
      composition:
        preset.kind === 'factory'
          ? { ...get().composition }
          : sanitizeComposition(preset.composition),
    });
    persistSessionFromState(get());
    return preset;
  },

  cyclePreset: (direction) => {
    const all = get().getAllPresets();
    const currentId = get().activePresetId;
    const currentIdx = Math.max(
      0,
      all.findIndex((p) => p.id === currentId),
    );
    const nextIdx = (currentIdx + direction + all.length) % all.length;
    const next = all[nextIdx];
    get().selectPreset(next.id);
    return next;
  },

  saveNewPreset: (name, description) => {
    const state = get();
    const now = new Date().toISOString();
    const trimmed = name.trim().slice(0, 48) || `UNTITLED ${state.customPresets.length + 1}`;
    const preset: FieldworkPreset = {
      schemaVersion: PRESET_SCHEMA_VERSION,
      id: generateCustomPresetId(),
      name: trimmed.toUpperCase(),
      kind: 'custom',
      generatorId: state.activeGenerator,
      generatorParams: extractGeneratorParams(state.topography),
      analysisParams: {
        brightness: state.topography.brightness,
        contrast: state.topography.contrast,
        invert: state.topography.invert,
        smoothing: state.topography.smoothing,
        mirror: state.topography.mirror,
        quality: state.analysisQuality,
      },
      composition: { ...state.composition },
      createdAt: now,
      updatedAt: now,
      description: description?.trim() || undefined,
    };

    const nextCustom = [...state.customPresets, preset];
    saveCustomPresets(nextCustom);
    set({
      customPresets: nextCustom,
      activePresetId: preset.id,
      presetDirty: false,
    });
    persistSessionFromState(get());
    return preset;
  },

  duplicatePreset: (presetId) => {
    const source = get().getAllPresets().find((p) => p.id === presetId);
    if (!source) return null;
    const now = new Date().toISOString();
    const copy: FieldworkPreset = {
      ...source,
      id: generateCustomPresetId(),
      code: undefined,
      kind: 'custom',
      name: `${source.name} COPY`.slice(0, 48),
      generatorParams: { ...source.generatorParams },
      analysisParams: { ...source.analysisParams },
      composition: { ...source.composition },
      createdAt: now,
      updatedAt: now,
    };
    const nextCustom = [...get().customPresets, copy];
    saveCustomPresets(nextCustom);
    set({
      customPresets: nextCustom,
      activePresetId: copy.id,
      presetDirty: false,
    });
    persistSessionFromState(get());
    return copy;
  },

  renameCustomPreset: (presetId, nextName) => {
    if (isFactoryPresetId(presetId)) return false;
    const trimmed = nextName.trim().slice(0, 48);
    if (!trimmed) return false;
    const now = new Date().toISOString();
    let changed = false;
    const nextCustom = get().customPresets.map((p) => {
      if (p.id === presetId) {
        changed = true;
        return { ...p, name: trimmed.toUpperCase(), updatedAt: now };
      }
      return p;
    });
    if (!changed) return false;
    saveCustomPresets(nextCustom);
    set({ customPresets: nextCustom });
    return true;
  },

  deleteCustomPreset: (presetId) => {
    if (isFactoryPresetId(presetId)) return false;
    const prev = get().customPresets;
    const nextCustom = prev.filter((p) => p.id !== presetId);
    if (nextCustom.length === prev.length) return false;
    saveCustomPresets(nextCustom);
    const wasActive = get().activePresetId === presetId;
    set({
      customPresets: nextCustom,
      activePresetId: wasActive ? DEFAULT_FACTORY_PRESET.id : get().activePresetId,
      presetDirty: wasActive ? true : get().presetDirty,
    });
    persistSessionFromState(get());
    return true;
  },

  importPresetJson: (jsonText) => {
    const parsed = parsePresetFromJson(jsonText);
    if (!parsed.ok) {
      return parsed;
    }
    const existingIds = new Set(get().customPresets.map((p) => p.id));
    const imported: FieldworkPreset = existingIds.has(parsed.preset.id)
      ? { ...parsed.preset, id: generateCustomPresetId() }
      : parsed.preset;

    const nextCustom = [...get().customPresets, imported];
    saveCustomPresets(nextCustom);
    const preserveFreeze = get().topography.freeze;
    set({
      customPresets: nextCustom,
      activePresetId: imported.id,
      presetDirty: false,
      topography: presetToTopographyParams(imported, preserveFreeze),
      analysisQuality: imported.analysisParams.quality,
      composition: sanitizeComposition(imported.composition),
    });
    persistSessionFromState(get());
    return { ok: true, preset: imported };
  },

  setInputKind: (kind) => set({ inputKind: kind }),

  setInputStatus: (status) =>
    set({
      inputStatus: status,
      inputKind: status.kind,
    }),

  setInputActivating: (activating) => set({ inputActivating: activating }),

  clearInputError: () =>
    set((state) => ({
      inputStatus: {
        ...state.inputStatus,
        error: null,
      },
    })),

  setExportDialogOpen: (open) => set({ exportDialogOpen: open }),
  setExporting: (exporting) => set({ exporting }),
  setExportPrefs: (patch) =>
    set((state) => ({
      exportPrefs: { ...state.exportPrefs, ...patch },
    })),

  toggleUiHidden: () => set((state) => ({ uiHidden: !state.uiHidden })),
  setUiHidden: (hidden) => set({ uiHidden: hidden }),

  setDarkroomMode: (enabled) =>
    set({
      darkroomMode: enabled,
      toastMessage: enabled ? null : get().toastMessage,
    }),

  toggleDarkroomMode: () => {
    const next = !get().darkroomMode;
    set({
      darkroomMode: next,
      toastMessage: next ? null : get().toastMessage,
      exportDialogOpen: next ? false : get().exportDialogOpen,
    });
  },

  toggleDiagnostics: () => set((state) => ({ diagnosticsOpen: !state.diagnosticsOpen })),
  setIsFullscreen: (fullscreen) => set({ isFullscreen: fullscreen }),
  showToast: (message) =>
    set((state) => ({
      toastMessage: state.darkroomMode ? null : message,
    })),

  setTelemetry: (telemetry) => set({ telemetry }),
}));
