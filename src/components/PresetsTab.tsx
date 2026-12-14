import { useRef, useState, type ChangeEvent } from 'react';
import { FACTORY_PRESETS } from '@/presets/factoryPresets';
import { downloadPresetJson } from '@/presets/presetStorage';
import { useFieldworkStore } from '@/stores/useFieldworkStore';
import type { FieldworkPreset } from '@/types';

interface PresetsTabProps {
  onNotify: (message: string) => void;
}

export function PresetsTab({ onNotify }: PresetsTabProps) {
  const customPresets = useFieldworkStore((s) => s.customPresets);
  const activePresetId = useFieldworkStore((s) => s.activePresetId);
  const presetDirty = useFieldworkStore((s) => s.presetDirty);
  const selectPreset = useFieldworkStore((s) => s.selectPreset);
  const cyclePreset = useFieldworkStore((s) => s.cyclePreset);
  const saveNewPreset = useFieldworkStore((s) => s.saveNewPreset);
  const duplicatePreset = useFieldworkStore((s) => s.duplicatePreset);
  const renameCustomPreset = useFieldworkStore((s) => s.renameCustomPreset);
  const deleteCustomPreset = useFieldworkStore((s) => s.deleteCustomPreset);
  const importPresetJson = useFieldworkStore((s) => s.importPresetJson);

  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const activePreset =
    [...FACTORY_PRESETS, ...customPresets].find((p) => p.id === activePresetId) ?? null;

  const handleSave = () => {
    const created = saveNewPreset(newName || `STUDY ${customPresets.length + 1}`);
    setNewName('');
    onNotify(`SAVED PRESET: ${created.name}`);
  };

  const handleExportActive = () => {
    if (!activePreset) return;
    const filename = downloadPresetJson(activePreset);
    onNotify(`EXPORTED ${filename}`);
  };

  const handleImportChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = importPresetJson(text);
      if (result.ok) {
        onNotify(`IMPORTED PRESET: ${result.preset.name}`);
      } else {
        onNotify(result.error.toUpperCase());
      }
    } catch {
      onNotify('FAILED TO READ PRESET FILE');
    }
  };

  const renderPresetRow = (preset: FieldworkPreset) => {
    const isActive = preset.id === activePresetId;
    const isCustom = preset.kind === 'custom';
    const isRenaming = renamingId === preset.id;

    return (
      <div key={preset.id} className={`fw-preset-row ${isActive ? 'is-active' : ''}`}>
        {isRenaming ? (
          <div className="fw-preset-rename-row">
            <input
              type="text"
              className="fw-text-input"
              value={renameDraft}
              autoFocus
              maxLength={48}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (renameCustomPreset(preset.id, renameDraft)) {
                    onNotify(`RENAMED TO ${renameDraft.trim().toUpperCase()}`);
                  }
                  setRenamingId(null);
                } else if (e.key === 'Escape') {
                  setRenamingId(null);
                }
              }}
              onBlur={() => setRenamingId(null)}
            />
          </div>
        ) : (
          <button
            type="button"
            className="fw-preset-select"
            onClick={() => {
              selectPreset(preset.id);
              onNotify(`PRESET: ${preset.code ? `${preset.code} ` : ''}${preset.name}`);
            }}
          >
            <span className="fw-preset-title">
              {preset.code ? <span className="fw-gen-item-code tabular">{preset.code}</span> : null}
              <span>{preset.name}</span>
              {isActive && presetDirty ? <span className="fw-preset-dirty">*</span> : null}
            </span>
            {preset.description ? (
              <span className="fw-preset-desc">{preset.description}</span>
            ) : null}
          </button>
        )}

        <div className="fw-preset-actions">
          <button
            type="button"
            className="fw-mini-btn"
            title="Duplicate as custom preset"
            onClick={() => {
              const dup = duplicatePreset(preset.id);
              if (dup) onNotify(`DUPLICATED: ${dup.name}`);
            }}
          >
            DUP
          </button>
          {isCustom ? (
            <>
              <button
                type="button"
                className="fw-mini-btn"
                title="Rename custom preset"
                onClick={() => {
                  setRenamingId(preset.id);
                  setRenameDraft(preset.name);
                }}
              >
                REN
              </button>
              <button
                type="button"
                className="fw-mini-btn is-danger"
                title="Delete custom preset"
                onClick={() => {
                  if (deleteCustomPreset(preset.id)) {
                    onNotify(`DELETED: ${preset.name}`);
                  }
                }}
              >
                DEL
              </button>
            </>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <>
      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        className="fw-sr-only"
        aria-label="Import preset JSON"
        onChange={(e) => void handleImportChange(e)}
      />

      <section className="fw-section" aria-label="Save and transfer presets">
        <div className="fw-section-title">SAVE CURRENT CONFIGURATION</div>
        <div className="fw-preset-save-row">
          <input
            type="text"
            className="fw-text-input"
            placeholder="NEW PRESET NAME"
            aria-label="New preset name"
            maxLength={48}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleSave();
                e.currentTarget.blur();
              }
            }}
          />
          <button type="button" className="fw-action-btn is-accent" onClick={handleSave}>
            SAVE
          </button>
        </div>

        <div className="fw-action-grid-2">
          <button
            type="button"
            className="fw-grid-btn"
            onClick={() => {
              const prev = cyclePreset(-1);
              onNotify(`PRESET: ${prev.code ? `${prev.code} ` : ''}${prev.name}`);
            }}
          >
            PREV [ [ ]
          </button>
          <button
            type="button"
            className="fw-grid-btn"
            onClick={() => {
              const next = cyclePreset(1);
              onNotify(`PRESET: ${next.code ? `${next.code} ` : ''}${next.name}`);
            }}
          >
            NEXT [ ] ]
          </button>
        </div>

        <div className="fw-action-grid-2">
          <button type="button" className="fw-grid-btn" onClick={() => importInputRef.current?.click()}>
            IMPORT JSON
          </button>
          <button
            type="button"
            className="fw-grid-btn"
            disabled={!activePreset}
            onClick={handleExportActive}
          >
            EXPORT JSON
          </button>
        </div>
      </section>

      <section className="fw-section" aria-label="Factory artist presets">
        <div className="fw-section-title">FACTORY PRESETS (08)</div>
        <div className="fw-preset-list">{FACTORY_PRESETS.map(renderPresetRow)}</div>
      </section>

      <section className="fw-section" aria-label="Custom local presets">
        <div className="fw-section-title">CUSTOM PRESETS ({customPresets.length})</div>
        {customPresets.length === 0 ? (
          <div className="fw-signal-note">
            No custom presets saved yet. Enter a name above to store your current parameters and
            composition locally.
          </div>
        ) : (
          <div className="fw-preset-list">{customPresets.map(renderPresetRow)}</div>
        )}
      </section>
    </>
  );
}
