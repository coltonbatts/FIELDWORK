import { useEffect, useState, type CSSProperties } from 'react';

interface PrecisionSliderProps {
  id: string;
  label: string;
  value: number;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  decimals: number;
  unit?: string;
  onChange: (value: number) => void;
}

export function PrecisionSlider({
  id,
  label,
  value,
  defaultValue,
  min,
  max,
  step,
  decimals,
  unit,
  onChange,
}: PrecisionSliderProps) {
  const [draft, setDraft] = useState(() => value.toFixed(decimals));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) {
      setDraft(value.toFixed(decimals));
    }
  }, [value, decimals, editing]);

  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;

  const commitDraft = () => {
    setEditing(false);
    const parsed = Number.parseFloat(draft);
    if (Number.isNaN(parsed)) {
      setDraft(value.toFixed(decimals));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    const snapped = Math.round((clamped - min) / step) * step + min;
    const rounded = Number(snapped.toFixed(Math.max(decimals, 4)));
    onChange(rounded);
    setDraft(rounded.toFixed(decimals));
  };

  return (
    <div className="fw-control-row">
      <div className="fw-control-header">
        <label
          className="fw-control-label"
          htmlFor={id}
          title="Double-click to restore default"
          onDoubleClick={() => onChange(defaultValue)}
        >
          {label}
        </label>
        <div className="fw-num-wrap">
          <input
            type="text"
            inputMode="decimal"
            className="fw-num-input tabular"
            aria-label={`${label} numeric value`}
            value={draft}
            onFocus={(e) => {
              setEditing(true);
              e.currentTarget.select();
            }}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitDraft();
                e.currentTarget.blur();
              } else if (e.key === 'Escape') {
                setEditing(false);
                setDraft(value.toFixed(decimals));
                e.currentTarget.blur();
              }
            }}
          />
          {unit ? <span className="fw-num-unit">{unit}</span> : null}
        </div>
      </div>

      <input
        id={id}
        type="range"
        className="fw-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--slider-pct': `${pct}%` } as CSSProperties}
        onChange={(e) => onChange(Number.parseFloat(e.target.value))}
        onDoubleClick={() => onChange(defaultValue)}
      />
    </div>
  );
}
