import { useEffect } from 'react';
import type { ViewKey } from '../engine/types';

interface UseGameHotkeysArgs {
  onViewChange: (view: ViewKey) => void;
  onEndTurn: () => void;
  onSave: () => void;
  onLoad: () => void;
}

const viewMap: Record<string, ViewKey> = {
  '1': 'dashboard',
  '2': 'council',
  '3': 'research',
  '4': 'operations',
  '5': 'timeline',
  '6': 'decisionMap',
  '7': 'summary',
};

export const useGameHotkeys = ({
  onViewChange,
  onEndTurn,
  onSave,
  onLoad,
}: UseGameHotkeysArgs) => {
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return;
      }

      if (viewMap[event.key]) {
        onViewChange(viewMap[event.key]);
        return;
      }

      if (event.key === 'Enter') {
        onEndTurn();
      }

      if (event.key.toLowerCase() === 's') {
        onSave();
      }

      if (event.key.toLowerCase() === 'l') {
        onLoad();
      }
    };

    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [onEndTurn, onLoad, onSave, onViewChange]);
};
