import { useEffect, useRef } from 'react';
import { GENERATOR_CATALOG } from '@/engine/generators/registry';
import { useFieldworkStore } from '@/stores/useFieldworkStore';

interface ShortcutHandlers {
  onQuickCapture: () => void;
  onToggleFullscreen: () => void;
  onReset: () => void;
  onCyclePreset: (dir: 1 | -1) => void;
  onNotify: (msg: string) => void;
  spaceStateRef: React.MutableRefObject<{ held: boolean; dragged: boolean }>;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  return target.isContentEditable;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers): void {
  const {
    onQuickCapture,
    onToggleFullscreen,
    onReset,
    onCyclePreset,
    onNotify,
    spaceStateRef,
  } = handlers;

  const lastSpaceEditableRef = useRef(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      const key = event.key;

      // Escape always exits Darkroom mode or closes export dialog cleanly
      if (key === 'Escape') {
        const state = useFieldworkStore.getState();
        if (state.darkroomMode) {
          event.preventDefault();
          state.setDarkroomMode(false);
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => undefined);
          }
          onNotify('EXITED DARKROOM');
          return;
        }
        if (state.exportDialogOpen) {
          event.preventDefault();
          state.setExportDialogOpen(false);
          return;
        }
        return;
      }

      if (isEditableElement(event.target)) {
        if (event.code === 'Space' || key === ' ') {
          lastSpaceEditableRef.current = true;
        }
        return;
      }

      // Space: hold + drag pans preview; clean tap toggles Freeze/Resume on keyup
      if (event.code === 'Space' || key === ' ') {
        event.preventDefault();
        lastSpaceEditableRef.current = false;
        if (!event.repeat) {
          spaceStateRef.current.held = true;
          spaceStateRef.current.dragged = false;
        }
        return;
      }

      const lower = key.toLowerCase();

      // Shift+D toggles Developer Diagnostics Overlay
      if (event.shiftKey && lower === 'd') {
        event.preventDefault();
        useFieldworkStore.getState().toggleDiagnostics();
        return;
      }

      // D toggles Darkroom Mode
      if (!event.shiftKey && lower === 'd') {
        event.preventDefault();
        const store = useFieldworkStore.getState();
        const entering = !store.darkroomMode;
        store.setDarkroomMode(entering);
        if (!entering) {
          onNotify('EXITED DARKROOM');
        }
        return;
      }

      // Preset cycling with [ and ]
      if (key === '[') {
        event.preventDefault();
        onCyclePreset(-1);
        return;
      }
      if (key === ']') {
        event.preventDefault();
        onCyclePreset(1);
        return;
      }

      if (lower === 'f') {
        event.preventDefault();
        onToggleFullscreen();
        return;
      }

      if (lower === 'h') {
        event.preventDefault();
        const store = useFieldworkStore.getState();
        if (store.darkroomMode) {
          store.setDarkroomMode(false);
          onNotify('INTERFACE VISIBLE');
        } else {
          store.toggleUiHidden();
          const hidden = useFieldworkStore.getState().uiHidden;
          onNotify(hidden ? 'INTERFACE HIDDEN — PRESS H TO RESTORE' : 'INTERFACE VISIBLE');
        }
        return;
      }

      if (lower === 'r') {
        event.preventDefault();
        onReset();
        return;
      }

      if (lower === 's') {
        event.preventDefault();
        onQuickCapture();
        return;
      }

      if (key >= '1' && key <= '5') {
        const index = Number(key) - 1;
        const descriptor = GENERATOR_CATALOG[index];
        if (!descriptor) return;

        event.preventDefault();
        if (descriptor.status === 'implemented') {
          useFieldworkStore.getState().setActiveGenerator(descriptor.id);
          onNotify(`${descriptor.code} ${descriptor.name}`);
        } else {
          onNotify(`${descriptor.code} ${descriptor.name} — SCHEDULED FOR ${descriptor.phase}`);
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.key === ' ') {
        if (lastSpaceEditableRef.current) {
          lastSpaceEditableRef.current = false;
          return;
        }
        if (spaceStateRef.current.held) {
          const didDrag = spaceStateRef.current.dragged;
          spaceStateRef.current.held = false;
          spaceStateRef.current.dragged = false;
          if (!didDrag) {
            useFieldworkStore.getState().toggleFreeze();
            const frozen = useFieldworkStore.getState().topography.freeze;
            onNotify(frozen ? 'FRAME FROZEN' : 'LIVE RESUMED');
          }
        }
      }
    };

    const handleWindowBlur = () => {
      spaceStateRef.current.held = false;
      spaceStateRef.current.dragged = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [onQuickCapture, onToggleFullscreen, onReset, onCyclePreset, onNotify, spaceStateRef]);
}
