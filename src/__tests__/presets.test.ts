import { describe, expect, it } from 'vitest';
import { FACTORY_PRESETS } from '@/presets/factoryPresets';
import {
  loadCustomPresets,
  loadLastSession,
  parsePresetFromJson,
  saveCustomPresets,
  saveLastSession,
  serializePresetToJson,
  validatePresetObject,
} from '@/presets/presetStorage';
import { clampAnalysisParams, clampTopographyGeneratorParams } from '@/utils/parameters';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('Preset serialization, validation, clamping, and persistence', () => {
  it('provides 8 distinct, valid factory presets', () => {
    expect(FACTORY_PRESETS).toHaveLength(8);
    const names = new Set(FACTORY_PRESETS.map((p) => p.name));
    expect(names.size).toBe(8);
    for (const preset of FACTORY_PRESETS) {
      const check = validatePresetObject(preset);
      expect(check.ok).toBe(true);
    }
  });

  it('round-trips JSON serialization and prevents overwriting factory IDs on import', () => {
    const carbon = FACTORY_PRESETS.find((p) => p.name === 'CARBON')!;
    const json = serializePresetToJson(carbon);
    const parsed = parsePresetFromJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.preset.kind).toBe('custom');
      expect(parsed.preset.id).not.toBe(carbon.id);
      expect(parsed.preset.generatorParams.backgroundColor).toBe('#EAE4D8');
    }
  });

  it('rejects malformed JSON, incompatible schema versions, and missing fields', () => {
    expect(parsePresetFromJson('{not valid json')).toMatchObject({ ok: false });
    expect(validatePresetObject({ schemaVersion: 99, name: 'Bad' })).toMatchObject({ ok: false });
    expect(validatePresetObject({ schemaVersion: 1, name: '', generatorId: 'topography' })).toMatchObject({
      ok: false,
    });
    expect(
      validatePresetObject({
        schemaVersion: 1,
        name: 'Future Gen',
        generatorId: 'point-field',
        generatorParams: {},
      }),
    ).toMatchObject({ ok: false });
  });

  it('clamps out-of-range generator and analysis parameters cleanly', () => {
    const gen = clampTopographyGeneratorParams({
      lineCount: 999,
      lineThickness: -5,
      amplitude: 4.5,
      sampleResolution: 1000,
      perspective: -1,
      backgroundColor: 'not-a-hex',
      foregroundColor: '#abc123',
    });
    expect(gen.lineCount).toBe(160);
    expect(gen.lineThickness).toBe(0.4);
    expect(gen.amplitude).toBe(1.0);
    expect(gen.sampleResolution).toBe(512);
    expect(gen.perspective).toBe(0);
    expect(gen.backgroundColor).toBe('#050505');
    expect(gen.foregroundColor).toBe('#ABC123');

    const ana = clampAnalysisParams({
      brightness: 10,
      contrast: -3,
      smoothing: 2,
      quality: 'invalid' as never,
    });
    expect(ana.brightness).toBe(0.5);
    expect(ana.contrast).toBe(0.2);
    expect(ana.smoothing).toBe(0.96);
    expect(ana.quality).toBe('standard');
  });

  it('persists custom presets and recovers cleanly from corrupted localStorage', () => {
    const storage = createMemoryStorage();
    const parsed = parsePresetFromJson(serializePresetToJson(FACTORY_PRESETS[3]));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      saveCustomPresets([parsed.preset, FACTORY_PRESETS[0]], storage);
      const loaded = loadCustomPresets(storage);
      // Factory preset filtered out; custom preset persisted
      expect(loaded).toHaveLength(1);
      expect(loaded[0].name).toBe('CARBON');

      saveLastSession(
        {
          schemaVersion: 1,
          activePresetId: loaded[0].id,
          generatorId: 'topography',
          generatorParams: loaded[0].generatorParams,
          analysisParams: loaded[0].analysisParams,
          composition: { ...loaded[0].composition, format: '1:1' },
        },
        storage,
      );
      const restored = loadLastSession(storage);
      expect(restored?.composition.format).toBe('1:1');
      expect(restored?.activePresetId).toBe(loaded[0].id);
    }

    // Corrupted storage recovery
    storage.setItem('fieldwork.customPresets.v1', 'CORRUPTED{{{');
    storage.setItem('fieldwork.lastSession.v1', '{"schemaVersion": 999}');
    expect(loadCustomPresets(storage)).toEqual([]);
    expect(loadLastSession(storage)).toBeNull();
  });
});
