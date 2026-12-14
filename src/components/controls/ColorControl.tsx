import { useEffect, useState } from 'react';

interface ColorControlProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

const HEX_PATTERN = /^#?[0-9a-fA-F]{6}$/;

export function ColorControl({ label, value, onChange }: ColorControlProps) {
  const [draft, setDraft] = useState(value.toUpperCase());
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) {
      setDraft(value.toUpperCase());
    }
  }, [value, editing]);

  const commit = () => {
    setEditing(false);
    const trimmed = draft.trim();
    if (HEX_PATTERN.test(trimmed)) {
      const normalized = trimmed.startsWith('#') ? trimmed.toUpperCase() : `#${trimmed.toUpperCase()}`;
      onChange(normalized);
      setDraft(normalized);
    } else {
      setDraft(value.toUpperCase());
    }
  };

  return (
    <div className="fw-color-row">
      <span className="fw-control-label">{label}</span>
      <div className="fw-color-inputs">
        <span className="fw-color-swatch" style={{ backgroundColor: value }}>
          <input
            type="color"
            aria-label={`${label} swatch`}
            value={value}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
          />
        </span>
        <input
          type="text"
          className="fw-color-hex tabular"
          aria-label={`${label} hex`}
          value={draft}
          maxLength={7}
          onFocus={(e) => {
            setEditing(true);
            e.currentTarget.select();
          }}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commit();
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              setEditing(false);
              setDraft(value.toUpperCase());
              e.currentTarget.blur();
            }
          }}
        />
      </div>
    </div>
  );
}
