# FIELDWORK — Preset Format Specification (`schemaVersion: 1`)

FIELDWORK presets are self-contained, local JSON documents that reproduce an artistic configuration without embedding private photographs, camera frames, or device identifiers.

---

## Schema v1

```json
{
  "schemaVersion": 1,
  "id": "custom-m8z1a2-9k4f1b",
  "name": "CARBON SQUARE STUDY",
  "kind": "custom",
  "generatorId": "topography",
  "generatorParams": {
    "lineCount": 96,
    "lineThickness": 1.35,
    "amplitude": 0.48,
    "sampleResolution": 280,
    "perspective": 0.28,
    "occlusion": true,
    "backgroundColor": "#EAE4D8",
    "foregroundColor": "#141311"
  },
  "analysisParams": {
    "brightness": 0.0,
    "contrast": 1.42,
    "invert": false,
    "smoothing": 0.5,
    "mirror": false,
    "quality": "high"
  },
  "composition": {
    "format": "1:1",
    "customAspectWidth": 4,
    "customAspectHeight": 5,
    "fitMode": "contain",
    "scale": 1.15,
    "offsetX": 0.0,
    "offsetY": 0.0,
    "rotation": 0
  },
  "createdAt": "2026-12-13T19:50:00.000Z",
  "updatedAt": "2026-12-13T19:50:00.000Z",
  "description": "Optional artistic note."
}
```

---

## Field Rules & Validation

Implemented in `src/presets/presetStorage.ts`:

- **`schemaVersion`**: Must equal `1`. Unsupported versions are rejected cleanly with an explicit error message.
- **`id`**: Unique preset string. Factory preset IDs (`factory-*`) are immutable; importing a file carrying a factory ID automatically assigns a new custom ID so factory presets can never be overwritten.
- **`name`**: Non-empty string, trimmed and capped at 48 characters.
- **`generatorId`**: Currently `'topography'` (future phases will accept additional registered generator IDs).
- **`generatorParams`**: Validated and clamped via `clampTopographyGeneratorParams()` (safe ranges for counts, thickness, amplitude, resolution, perspective, and 6-digit `#RRGGBB` hex colors).
- **`analysisParams`**: Validated and clamped via `clampAnalysisParams()`. Note that `freeze` is intentionally omitted from saved presets so loading a preset does not unexpectedly stall live playback.
- **`composition`**: Validated via `sanitizeComposition()`. Factory presets preserve the user's current canvas format when selected, while custom presets restore their saved format and framing transforms.

---

## Local Persistence

- Custom presets are stored locally under `localStorage["fieldwork.customPresets.v1"]`.
- The last active session configuration is stored under `localStorage["fieldwork.lastSession.v1"]`.
- Corrupted or incompatible storage entries are discarded gracefully and fall back to `001 SURVEY` factory defaults.
- **Privacy Guarantee**: Input media and webcam state are never stored in presets or restored automatically on startup.
