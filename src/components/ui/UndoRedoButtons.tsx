import { Undo2, Redo2 } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface UndoRedoButtonsProps {
  className?: string;
}

export function UndoRedoButtons({ className }: UndoRedoButtonsProps) {
  const { state, dispatch } = useSession();

  const canUndo = state.lineage.length > 0;
  const canRedo = state.redoStack && state.redoStack.length > 0;

  const handleUndo = () => {
    if (!canUndo) {
      toast.info('Nothing to undo');
      return;
    }

    const lastState = state.lineage[state.lineage.length - 1];
    dispatch({ type: 'UNDO' });
    toast.success(`Undo: ${lastState.description || 'Reverted to previous state'}`);
  };

  const handleRedo = () => {
    if (!canRedo) {
      toast.info('Nothing to redo');
      return;
    }
    const nextState = state.redoStack[state.redoStack.length - 1];
    dispatch({ type: 'REDO' });
    toast.success(`Redo: ${nextState.description || 'Reapplied changes'}`);
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <button
        onClick={handleUndo}
        disabled={!canUndo}
        className={cn(
          "p-2 rounded-lg transition-colors",
          canUndo
            ? "text-muted-foreground hover:text-foreground hover:bg-surface-2"
            : "text-muted-foreground cursor-not-allowed"
        )}
        title="Undo (⌘Z)"
      >
        <Undo2 className="w-4 h-4" />
      </button>
      <button
        onClick={handleRedo}
        disabled={!canRedo}
        className={cn(
          "p-2 rounded-lg transition-colors",
          canRedo
            ? "text-muted-foreground hover:text-foreground hover:bg-surface-2"
            : "text-muted-foreground cursor-not-allowed"
        )}
        title="Redo (⌘⇧Z)"
      >
        <Redo2 className="w-4 h-4" />
      </button>
    </div>
  );
}
