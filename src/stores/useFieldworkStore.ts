import { create } from 'zustand';
import { DEFAULT_TOPOGRAPHY_PARAMS } from '@/presets/topographyPresets';
import type {
  GeneratorId,
  InputSourceKind,
  InputSourceStatus,
  PerformanceTelemetry,
  TopographyParams,
} from '@/types';

interface FieldworkState {
  activeGenerator: GeneratorId;
  inputKind: InputSourceKind;
  inputStatus: InputSourceStatus;
  inputActivating: boolean;

  topography: TopographyParams;

  uiHidden: boolean;
  isFullscreen: boolean;
  toastMessage: string | null;

  telemetry: PerformanceTelemetry;

  setActiveGenerator: (id: GeneratorId) => void;
  setTopographyParam: <K extends keyof TopographyParams>(
    key: K,
    value: TopographyParams[K],
  ) => void;
  toggleFreeze: () => void;
  resetTopography: () => void;

  setInputKind: (kind: InputSourceKind) => void;
  setInputStatus: (status: InputSourceStatus) => void;
  setInputActivating: (activating: boolean) => void;
  clearInputError: () => void;

  toggleUiHidden: () => void;
  setUiHidden: (hidden: boolean) => void;
  setIsFullscreen: (fullscreen: boolean) => void;
  showToast: (message: string | null) => void;

  setTelemetry: (telemetry: PerformanceTelemetry) => void;
}

const INITIAL_INPUT_STATUS: InputSourceStatus = {
  kind: 'procedural',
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
  pixelRatio: 1,
  drawCalls: 0,
  triangles: 0,
};

export const useFieldworkStore = create<FieldworkState>((set) => ({
  activeGenerator: 'topography',
  inputKind: 'procedural',
  inputStatus: INITIAL_INPUT_STATUS,
  inputActivating: false,

  topography: { ...DEFAULT_TOPOGRAPHY_PARAMS },

  uiHidden: false,
  isFullscreen: false,
  toastMessage: null,

  telemetry: INITIAL_TELEMETRY,

  setActiveGenerator: (id) => set({ activeGenerator: id }),

  setTopographyParam: (key, value) =>
    set((state) => ({
      topography: {
        ...state.topography,
        [key]: value,
      },
    })),

  toggleFreeze: () =>
    set((state) => ({
      topography: {
        ...state.topography,
        freeze: !state.topography.freeze,
      },
    })),

  resetTopography: () =>
    set({
      topography: { ...DEFAULT_TOPOGRAPHY_PARAMS },
    }),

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

  toggleUiHidden: () => set((state) => ({ uiHidden: !state.uiHidden })),
  setUiHidden: (hidden) => set({ uiHidden: hidden }),
  setIsFullscreen: (fullscreen) => set({ isFullscreen: fullscreen }),
  showToast: (message) => set({ toastMessage: message }),

  setTelemetry: (telemetry) => set({ telemetry }),
}));
