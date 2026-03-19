import { useEffect, useCallback } from 'react';
import { useSession } from '@/store/SessionContext';
import { toast } from 'sonner';

interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
  callback: () => void;
  description: string;
}

export function useKeyboardShortcuts() {
  const { state, dispatch } = useSession();

  const undo = useCallback(() => {
    if (state.lineage.length > 0) {
      dispatch({ type: 'UNDO' });
      const lastState = state.lineage[state.lineage.length - 1];
      toast.success(`Undo: ${lastState.description || 'Reverted to previous state'}`);
    } else {
      toast.info('Nothing to undo');
    }
  }, [state.lineage, dispatch]);

  const redo = useCallback(() => {
    if (state.redoStack && state.redoStack.length > 0) {
      dispatch({ type: 'REDO' });
      const nextState = state.redoStack[state.redoStack.length - 1];
      toast.success(`Redo: ${nextState.description || 'Reapplied changes'}`);
    } else {
      toast.info('Nothing to redo');
    }
  }, [state.redoStack, dispatch]);

  const shortcuts: ShortcutConfig[] = [
    {
      key: 'k',
      meta: true,
      callback: () => {
        document.dispatchEvent(new CustomEvent('open-command-palette'));
      },
      description: 'Open Command Palette',
    },
    {
      key: 'z',
      meta: true,
      callback: undo,
      description: 'Undo last action',
    },
    {
      key: 'z',
      meta: true,
      shift: true,
      callback: redo,
      description: 'Redo last action',
    },
    {
      key: 'e',
      meta: true,
      callback: () => {
        document.dispatchEvent(new CustomEvent('execute-code'));
      },
      description: 'Execute code in editor',
    },
    {
      key: 's',
      meta: true,
      callback: () => {
        toast.success('Session auto-saved');
      },
      description: 'Save session',
    },
    {
      key: '1',
      meta: true,
      callback: () => {
        document.dispatchEvent(new CustomEvent('navigate-to', { detail: 'ingestion' }));
      },
      description: 'Go to Data Ingestion',
    },
    {
      key: '2',
      meta: true,
      callback: () => {
        document.dispatchEvent(new CustomEvent('navigate-to', { detail: 'workbench' }));
      },
      description: 'Go to Cleaning Lab',
    },
    {
      key: '3',
      meta: true,
      callback: () => {
        document.dispatchEvent(new CustomEvent('navigate-to', { detail: 'eda' }));
      },
      description: 'Go to EDA & Insights',
    },
    {
      key: '?',
      shift: true,
      callback: () => {
        document.dispatchEvent(new CustomEvent('show-shortcuts'));
      },
      description: 'Show keyboard shortcuts',
    },
  ];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger shortcuts when typing in inputs
      if (event.target instanceof HTMLInputElement || 
          event.target instanceof HTMLTextAreaElement ||
          (event.target as HTMLElement)?.classList?.contains('monaco-editor')) {
        return;
      }

      for (const shortcut of shortcuts) {
        const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
        const ctrlMatch = !!shortcut.ctrl === event.ctrlKey;
        const metaMatch = !!shortcut.meta === event.metaKey;
        const shiftMatch = !!shortcut.shift === event.shiftKey;
        const altMatch = !!shortcut.alt === event.altKey;

        if (keyMatch && ctrlMatch && metaMatch && shiftMatch && altMatch) {
          event.preventDefault();
          shortcut.callback();
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);

  return { shortcuts, undo, redo };
}

export const shortcutList = [
  { keys: ['⌘', 'K'], description: 'Open Command Palette' },
  { keys: ['⌘', 'Z'], description: 'Undo' },
  { keys: ['⌘', '⇧', 'Z'], description: 'Redo' },
  { keys: ['⌘', 'E'], description: 'Execute Code' },
  { keys: ['⌘', 'S'], description: 'Save Session' },
  { keys: ['⌘', '1'], description: 'Data Ingestion' },
  { keys: ['⌘', '2'], description: 'Cleaning Lab' },
  { keys: ['⌘', '3'], description: 'EDA & Insights' },
  { keys: ['⇧', '?'], description: 'Show Shortcuts' },
];
