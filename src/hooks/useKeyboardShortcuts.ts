import { useEffect } from 'react';
import { GENERATOR_CATALOG } from '@/engine/generators/registry';
import { useFieldworkStore } from '@/stores/useFieldworkStore';

interface ShortcutHandlers {
  onCapture: () => void;
  onToggleFullscreen: () => void;
  onReset: () => void;
  onNotify: (msg: string) => void;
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
  const { onCapture, onToggleFullscreen, onReset, onNotify } = handlers;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (isEditableElement(event.target)) {
        return;
      }

      const key = event.key;

      if (event.code === 'Space' || key === ' ') {
        event.preventDefault();
        useFieldworkStore.getState().toggleFreeze();
        const frozen = useFieldworkStore.getState().topography.freeze;
        onNotify(frozen ? 'FRAME FROZEN' : 'LIVE RESUMED');
        return;
      }

      const lower = key.toLowerCase();

      if (lower === 'f') {
        event.preventDefault();
        onToggleFullscreen();
        return;
      }

      if (lower === 'h') {
        event.preventDefault();
        useFieldworkStore.getState().toggleUiHidden();
        const hidden = useFieldworkStore.getState().uiHidden;
        onNotify(hidden ? 'INTERFACE HIDDEN — PRESS H TO RESTORE' : 'INTERFACE VISIBLE');
        return;
      }

      if (lower === 'r') {
        event.preventDefault();
        onReset();
        return;
      }

      if (lower === 's') {
        event.preventDefault();
        onCapture();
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

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCapture, onToggleFullscreen, onReset, onNotify]);
}
