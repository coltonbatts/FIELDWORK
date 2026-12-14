import { ColorControl } from '@/components/controls/ColorControl';
import { PrecisionSlider } from '@/components/controls/PrecisionSlider';
import { ToggleSwitch } from '@/components/controls/ToggleSwitch';
import {
  DEFAULT_TOPOGRAPHY_PARAMS,
  TOPOGRAPHY_GEOMETRY_SPECS,
  TOPOGRAPHY_SIGNAL_SPECS,
} from '@/presets/topographyPresets';
import { useFieldworkStore } from '@/stores/useFieldworkStore';

interface RightPanelProps {
  onReset: () => void;
}

export function RightPanel({ onReset }: RightPanelProps) {
  const params = useFieldworkStore((s) => s.topography);
  const setParam = useFieldworkStore((s) => s.setTopographyParam);

  return (
    <aside className="fw-right-panel" aria-label="Generator parameters">
      <div className="fw-panel-header">
        <span>PARAMETERS</span>
        <span className="tabular">001 TOPOGRAPHY</span>
      </div>

      <div className="fw-panel-scroll">
        <section className="fw-section" aria-label="Geometry controls">
          <div className="fw-section-title">GEOMETRY</div>
          {TOPOGRAPHY_GEOMETRY_SPECS.map((spec) => (
            <PrecisionSlider
              key={spec.key}
              id={`param-${spec.key}`}
              label={spec.label}
              value={params[spec.key]}
              defaultValue={DEFAULT_TOPOGRAPHY_PARAMS[spec.key]}
              min={spec.min}
              max={spec.max}
              step={spec.step}
              decimals={spec.decimals}
              unit={spec.unit}
              onChange={(val) => setParam(spec.key, val)}
            />
          ))}
          <ToggleSwitch
            label="DEPTH OCCLUSION"
            checked={params.occlusion}
            onChange={(val) => setParam('occlusion', val)}
          />
        </section>

        <section className="fw-section" aria-label="Signal conditioning controls">
          <div className="fw-section-title">SIGNAL</div>
          {TOPOGRAPHY_SIGNAL_SPECS.map((spec) => (
            <PrecisionSlider
              key={spec.key}
              id={`param-${spec.key}`}
              label={spec.label}
              value={params[spec.key]}
              defaultValue={DEFAULT_TOPOGRAPHY_PARAMS[spec.key]}
              min={spec.min}
              max={spec.max}
              step={spec.step}
              decimals={spec.decimals}
              unit={spec.unit}
              onChange={(val) => setParam(spec.key, val)}
            />
          ))}
          <ToggleSwitch
            label="INVERT SIGNAL"
            checked={params.invert}
            onChange={(val) => setParam('invert', val)}
          />
          <ToggleSwitch
            label="MIRROR INPUT"
            checked={params.mirror}
            onChange={(val) => setParam('mirror', val)}
          />
          <ToggleSwitch
            label="FREEZE FRAME"
            checked={params.freeze}
            onLabel="FROZEN"
            offLabel="LIVE"
            onChange={(val) => setParam('freeze', val)}
          />
        </section>

        <section className="fw-section" aria-label="Appearance controls">
          <div className="fw-section-title">APPEARANCE</div>
          <ColorControl
            label="BACKGROUND"
            value={params.backgroundColor}
            onChange={(hex) => setParam('backgroundColor', hex)}
          />
          <ColorControl
            label="FOREGROUND"
            value={params.foregroundColor}
            onChange={(hex) => setParam('foregroundColor', hex)}
          />
        </section>
      </div>

      <div className="fw-panel-footer">
        <button
          type="button"
          className="fw-full-btn"
          onClick={onReset}
          title="Restore default preset (R)"
        >
          <span>RESET DEFAULTS</span>
          <span className="fw-readout-label">[R]</span>
        </button>
      </div>
    </aside>
  );
}
