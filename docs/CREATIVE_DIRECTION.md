# FIELDWORK — Creative Direction

## Visual Identity

FIELDWORK is designed as a precision artistic and scientific instrument — closer to an oscilloscope, darkroom enlarger timer, or topographic plotter than a consumer web application.

- **Palette**: Deep darkroom black (`#0B0B0B` shell, `#050505` default artwork field), matte charcoal panels (`#111111`), 1px structural hairlines (`#292929`), archival paper-white ink (`#E8E8E8` UI, `#F0F0EC` default line ink), muted instrument grey (`#888888`), and restrained vermilion signal accent (`#FF5C2A`).
- **Geometry**: Strictly square corners (`0px` radius), thin 1px borders, hairline slider tracks, and direct tabular numeric readouts.
- **Typography**: Locally bundled `Geist Mono` for technical labels, numeric readouts, and instrument status; `Geist Sans` for concise descriptive copy.
- **Restraint**: No gradients, no blur/glassmorphism, no decorative cards, no emoji, and no unimplemented fake controls. Unbuilt generators (`002`–`005`) are transparently labeled with their target roadmap phase and disabled.

## Artistic Intent for 001 — TOPOGRAPHY

`001 TOPOGRAPHY` translates luminance fields into elevated horizontal scanlines inspired by scientific survey plots, radio astronomy profiles, and early plotter graphics:

- **Default Preset**: 76 lines at `1.25px` stroke weight, `0.36` displacement amplitude, `240` horizontal samples, `0.34` perspective tilt, `0.52` temporal smoothing, and depth-based hidden-line occlusion enabled.
- **Negative Space**: Camera framing automatically balances margins across viewport aspect ratios so the field reads as a composed print plate both in docked workspace mode and in hidden-UI fullscreen mode.
- **Photographic Flexibility**: Swapping foreground and background hex values cleanly turns darkroom white-on-black waveforms into archival black-ink-on-paper survey plates, because stroke anti-aliasing and atmospheric depth modulation operate purely via alpha coverage.
