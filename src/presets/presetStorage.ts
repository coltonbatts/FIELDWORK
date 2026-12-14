import { DEFAULT_FACTORY_PRESET, isFactoryPresetId } from '@/presets/factoryPresets';
import type {
  AnalysisParams,
  CompositionSettings,
  FieldworkPreset,
  GeneratorId,
  TopographyGeneratorParams,
} from '@/types';
import { sanitizeComposition } from '@/utils/composition';
import { clampAnalysisParams, clampTopographyGeneratorParams } from '@/utils/parameters';

export const PRESET_SCHEMA_VERSION = 1 as const;
const CUSTOM_PRESETS_KEY = 'fieldwork.customPresets.v1';
const LAST_SESSION_KEY = 'fieldwork.lastSession.v1';

export interface PersistedSession {
  schemaVersion: 1;
  activePresetId: string | null;
  generatorId: GeneratorId;
  generatorParams: TopographyGeneratorParams;
  analysisParams: Omit<AnalysisParams, 'freeze'>;
  composition: CompositionSettings;
}

export interface PresetValidationResult {
  ok: true;
  preset: FieldworkPreset;
}

export interface PresetValidationError {
  ok: false;
  error: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function generateCustomPresetId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `custom-${Date.now().toString(36)}-${rand}`;
}

/**
 * Validates and sanitizes an unknown JSON object against FieldworkPreset schema v1.
 * Rejects malformed or incompatible schema versions cleanly without crashing.
 */
export function validatePresetObject(
  input: unknown,
  options?: { forceCustomKind?: boolean },
): PresetValidationResult | PresetValidationError {
  if (!isRecord(input)) {
    return { ok: false, error: 'Preset must be a JSON object.' };
  }

  if (input.schemaVersion !== PRESET_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported preset schemaVersion "${String(input.schemaVersion)}". Expected ${PRESET_SCHEMA_VERSION}.`,
    };
  }

  if (typeof input.name !== 'string' || input.name.trim().length === 0) {
    return { ok: false, error: 'Preset is missing a valid name.' };
  }

  if (input.generatorId !== 'topography') {
    return {
      ok: false,
      error: `Unsupported generatorId "${String(input.generatorId)}" in this version of FIELDWORK.`,
    };
  }

  if (!isRecord(input.generatorParams)) {
    return { ok: false, error: 'Preset is missing generatorParams.' };
  }

  const nowIso = new Date().toISOString();
  const rawId = typeof input.id === 'string' && input.id.trim().length > 0
    ? input.id.trim()
    : generateCustomPresetId();

  // Never allow an imported preset to overwrite a factory preset ID
  const safeId = options?.forceCustomKind && isFactoryPresetId(rawId)
    ? generateCustomPresetId()
    : rawId;

  const generatorParams = clampTopographyGeneratorParams(input.generatorParams);
  const analysisParams = clampAnalysisParams(
    isRecord(input.analysisParams) ? input.analysisParams : {},
  );
  const composition = sanitizeComposition(
    isRecord(input.composition) ? (input.composition as Partial<CompositionSettings>) : {},
  );

  const preset: FieldworkPreset = {
    schemaVersion: PRESET_SCHEMA_VERSION,
    id: safeId,
    name: input.name.trim().slice(0, 48),
    kind: options?.forceCustomKind ? 'custom' : input.kind === 'factory' ? 'factory' : 'custom',
    generatorId: 'topography',
    generatorParams,
    analysisParams,
    composition,
    createdAt: typeof input.createdAt === 'string' ? input.createdAt : nowIso,
    updatedAt: typeof input.updatedAt === 'string' ? input.updatedAt : nowIso,
    description:
      typeof input.description === 'string' ? input.description.trim().slice(0, 160) : undefined,
  };

  return { ok: true, preset };
}

export function serializePresetToJson(preset: FieldworkPreset): string {
  return JSON.stringify(preset, null, 2);
}

export function parsePresetFromJson(
  jsonText: string,
): PresetValidationResult | PresetValidationError {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    return validatePresetObject(parsed, { forceCustomKind: true });
  } catch {
    return { ok: false, error: 'Malformed JSON file. Unable to parse preset.' };
  }
}

export function downloadPresetJson(preset: FieldworkPreset): string {
  const slug = preset.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'preset';
  const filename = `fieldwork-preset-${slug}.json`;
  const blob = new Blob([serializePresetToJson(preset)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function loadCustomPresets(storage?: Storage): FieldworkPreset[] {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return [];
  try {
    const raw = store.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: FieldworkPreset[] = [];
    for (const item of parsed) {
      const res = validatePresetObject(item, { forceCustomKind: true });
      if (res.ok) {
        valid.push(res.preset);
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: FieldworkPreset[], storage?: Storage): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    const customOnly = presets.filter((p) => p.kind === 'custom' && !isFactoryPresetId(p.id));
    store.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota / privacy mode failures silently
  }
}

export function loadLastSession(storage?: Storage): PersistedSession | null {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return null;
  try {
    const raw = store.getItem(LAST_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.schemaVersion !== PRESET_SCHEMA_VERSION) {
      return null;
    }

    return {
      schemaVersion: PRESET_SCHEMA_VERSION,
      activePresetId:
        typeof parsed.activePresetId === 'string' ? parsed.activePresetId : DEFAULT_FACTORY_PRESET.id,
      generatorId: 'topography',
      generatorParams: clampTopographyGeneratorParams(
        isRecord(parsed.generatorParams) ? parsed.generatorParams : {},
      ),
      analysisParams: clampAnalysisParams(
        isRecord(parsed.analysisParams) ? parsed.analysisParams : {},
      ),
      composition: sanitizeComposition(
        isRecord(parsed.composition) ? (parsed.composition as Partial<CompositionSettings>) : {},
      ),
    };
  } catch {
    return null;
  }
}

export function saveLastSession(session: PersistedSession, storage?: Storage): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(LAST_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors in private contexts
  }
}
