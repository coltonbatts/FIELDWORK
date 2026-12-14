import { PrecisionSlider } from '@/components/controls/PrecisionSlider';
import { ToggleSwitch } from '@/components/controls/ToggleSwitch';
import { useFieldworkStore } from '@/stores/useFieldworkStore';
import {
  COMPOSITION_FORMAT_OPTIONS,
  DEFAULT_COMPOSITION,
} from '@/utils/composition';

export function ComposeTab() {
  const composition = useFieldworkStore((s) => s.composition);
  const setComposition = useFieldworkStore((s) => s.setComposition);
  const fitComposition = useFieldworkStore((s) => s.fitComposition);
  const fillComposition = useFieldworkStore((s) => s.fillComposition);
  const centerComposition = useFieldworkStore((s) => s.centerComposition);
  const resetComposition = useFieldworkStore((s) => s.resetComposition);

  const guides = useFieldworkStore((s) => s.guides);
  const setGuide = useFieldworkStore((s) => s.setGuide);

  const navigation = useFieldworkStore((s) => s.navigation);
  const resetNavigation = useFieldworkStore((s) => s.resetNavigation);

  return (
    <>
      <section className="fw-section" aria-label="Canvas format">
        <div className="fw-section-title">CANVAS FORMAT</div>
        <div className="fw-format-grid">
          {COMPOSITION_FORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={`fw-grid-btn ${composition.format === opt.id ? 'is-active' : ''}`}
              onClick={() => setComposition({ format: opt.id })}
            >
              {opt.shortLabel}
            </button>
          ))}
        </div>

        {composition.format === 'custom' ? (
          <div className="fw-custom-ratio-row">
            <label className="fw-inline-field">
              <span>W</span>
              <input
                type="number"
                className="fw-num-input tabular"
                min={0.1}
                max={100}
                step={0.1}
                value={composition.customAspectWidth}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val) && val > 0) {
                    setComposition({ customAspectWidth: val });
                  }
                }}
              />
            </label>
            <span className="fw-readout-label">:</span>
            <label className="fw-inline-field">
              <span>H</span>
              <input
                type="number"
                className="fw-num-input tabular"
                min={0.1}
                max={100}
                step={0.1}
                value={composition.customAspectHeight}
                onChange={(e) => {
                  const val = Number.parseFloat(e.target.value);
                  if (Number.isFinite(val) && val > 0) {
                    setComposition({ customAspectHeight: val });
                  }
                }}
              />
            </label>
          </div>
        ) : null}
      </section>

      <section className="fw-section" aria-label="Artwork framing transforms">
        <div className="fw-section-title">FRAMING (NON-DESTRUCTIVE)</div>

        <div className="fw-action-grid-4">
          <button
            type="button"
            className={`fw-grid-btn ${composition.fitMode === 'contain' ? 'is-active' : ''}`}
            onClick={fitComposition}
          >
            FIT
          </button>
          <button
            type="button"
            className={`fw-grid-btn ${composition.fitMode === 'cover' ? 'is-active' : ''}`}
            onClick={fillComposition}
          >
            FILL
          </button>
          <button type="button" className="fw-grid-btn" onClick={centerComposition}>
            CENTER
          </button>
          <button type="button" className="fw-grid-btn" onClick={resetComposition}>
            RESET
          </button>
        </div>

        <PrecisionSlider
          id="comp-scale"
          label="SCALE"
          value={composition.scale}
          defaultValue={DEFAULT_COMPOSITION.scale}
          min={0.25}
          max={3.0}
          step={0.01}
          decimals={2}
          unit="X"
          onChange={(scale) => setComposition({ scale })}
        />
        <PrecisionSlider
          id="comp-offset-x"
          label="POSITION X"
          value={composition.offsetX}
          defaultValue={DEFAULT_COMPOSITION.offsetX}
          min={-1.0}
          max={1.0}
          step={0.01}
          decimals={2}
          onChange={(offsetX) => setComposition({ offsetX })}
        />
        <PrecisionSlider
          id="comp-offset-y"
          label="POSITION Y"
          value={composition.offsetY}
          defaultValue={DEFAULT_COMPOSITION.offsetY}
          min={-1.0}
          max={1.0}
          step={0.01}
          decimals={2}
          onChange={(offsetY) => setComposition({ offsetY })}
        />
        <PrecisionSlider
          id="comp-rotation"
          label="ROTATION"
          value={composition.rotation}
          defaultValue={DEFAULT_COMPOSITION.rotation}
          min={-180}
          max={180}
          step={1}
          decimals={0}
          unit="DEG"
          onChange={(rotation) => setComposition({ rotation })}
        />
      </section>

      <section className="fw-section" aria-label="Composition guides">
        <div className="fw-section-title">GUIDES (NEVER EXPORTED)</div>
        <ToggleSwitch
          label="RULE OF THIRDS"
          checked={guides.thirds}
          onChange={(v) => setGuide('thirds', v)}
        />
        <ToggleSwitch
          label="CENTER CROSSHAIR"
          checked={guides.crosshair}
          onChange={(v) => setGuide('crosshair', v)}
        />
        <ToggleSwitch
          label="SAFE MARGINS"
          checked={guides.safeMargins}
          onChange={(v) => setGuide('safeMargins', v)}
        />
      </section>

      <section className="fw-section" aria-label="Preview navigation">
        <div className="fw-section-title">VIEWPORT PREVIEW ONLY</div>
        <div className="fw-signal-meta tabular">
          <span className="fw-signal-key">ZOOM</span>
          <span className="fw-signal-val">{Math.round(navigation.zoom * 100)}%</span>
          <span className="fw-signal-key">PAN</span>
          <span className="fw-signal-val">
            {Math.round(navigation.panX)}, {Math.round(navigation.panY)} PX
          </span>
        </div>
        <button type="button" className="fw-full-btn" onClick={resetNavigation}>
          FIT PREVIEW (DBL-CLICK)
        </button>
        <div className="fw-signal-note">
          Scroll to zoom, Space+drag or middle-drag to pan. Preview navigation does not alter
          exported artwork.
        </div>
      </section>
    </>
  );
}
