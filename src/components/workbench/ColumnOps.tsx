import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Columns3, Pencil, Trash2, RefreshCw, ClipboardCopy } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { renameColumn, dropColumn, castColumn, cloneColumn } from '@/services/columnOps';
import type { CastTarget } from '@/services/columnOps';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface ColumnOpsProps {
  open: boolean;
  onClose: () => void;
}

type ActiveOp = 'rename' | 'cast' | null;

export function ColumnOps({ open, onClose }: ColumnOpsProps) {
  const { state, dispatch } = useSession();
  const [selectedCol, setSelectedCol] = useState('');
  const [activeOp, setActiveOp] = useState<ActiveOp>(null);
  const [renameValue, setRenameValue] = useState('');
  const [castTarget, setCastTarget] = useState<CastTarget>('number');

  const columns = state.currentData?.columns || [];

  const applyOp = (result: ReturnType<typeof renameColumn>) => {
    dispatch({ type: 'UPDATE_DATA', payload: result.newData });
    dispatch({
      type: 'ADD_LINEAGE_STATE',
      payload: {
        id: `lineage-${Date.now()}`,
        description: result.description,
        timestamp: Date.now(),
        dataSnapshot: result.newData,
      },
    });
    navigator.clipboard.writeText(result.pythonCode);
    toast.success(result.description);
    setActiveOp(null);
    setSelectedCol('');
  };

  const handleRename = () => {
    if (!state.currentData || !selectedCol || !renameValue.trim()) return;
    try {
      applyOp(renameColumn(state.currentData, selectedCol, renameValue.trim()));
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleDrop = () => {
    if (!state.currentData || !selectedCol) return;
    applyOp(dropColumn(state.currentData, selectedCol));
  };

  const handleCast = () => {
    if (!state.currentData || !selectedCol) return;
    try {
      applyOp(castColumn(state.currentData, selectedCol, castTarget));
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleClone = () => {
    if (!state.currentData || !selectedCol) return;
    try {
      applyOp(cloneColumn(state.currentData, selectedCol));
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="w-[480px] max-h-[75vh] bg-card dark:bg-surface-1 border border-border/40 rounded-xl shadow-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/40">
            <div className="flex items-center gap-2">
              <Columns3 className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Column Operations</h3>
            </div>
            <button onClick={onClose} className="p-1 rounded-md hover:bg-secondary/60 text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Column list */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Select Column</label>
              <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                {columns.map(col => (
                  <button
                    key={col.name}
                    onClick={() => { setSelectedCol(col.name); setActiveOp(null); }}
                    className={cn(
                      "flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs text-left transition-all",
                      selectedCol === col.name
                        ? "bg-primary/15 text-primary border border-primary/20"
                        : "bg-secondary/30 text-foreground hover:bg-secondary/60 border border-transparent"
                    )}
                  >
                    <span className="w-6 text-[10px] text-muted-foreground uppercase">{col.type.slice(0, 3)}</span>
                    <span className="truncate">{col.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Operations */}
            {selectedCol && (
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Operations for "{selectedCol}"</label>
                <div className="grid grid-cols-4 gap-2">
                  <button onClick={() => { setActiveOp('rename'); setRenameValue(selectedCol); }}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-lg bg-secondary/30 hover:bg-secondary/60 text-foreground transition-colors text-xs">
                    <Pencil className="w-4 h-4" />
                    Rename
                  </button>
                  <button onClick={handleDrop}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors text-xs">
                    <Trash2 className="w-4 h-4" />
                    Drop
                  </button>
                  <button onClick={() => setActiveOp('cast')}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-lg bg-secondary/30 hover:bg-secondary/60 text-foreground transition-colors text-xs">
                    <RefreshCw className="w-4 h-4" />
                    Cast
                  </button>
                  <button onClick={handleClone}
                    className="flex flex-col items-center gap-1 p-2.5 rounded-lg bg-secondary/30 hover:bg-secondary/60 text-foreground transition-colors text-xs">
                    <ClipboardCopy className="w-4 h-4" />
                    Clone
                  </button>
                </div>

                {/* Rename form */}
                {activeOp === 'rename' && (
                  <div className="mt-3 flex gap-2">
                    <input
                      value={renameValue}
                      onChange={e => setRenameValue(e.target.value)}
                      placeholder="New column name"
                      className="flex-1 px-3 py-1.5 text-sm bg-secondary/40 dark:bg-surface-2/40 border border-border/40 rounded-lg text-foreground"
                    />
                    <button onClick={handleRename}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-white hover:bg-primary/90">
                      Apply
                    </button>
                  </div>
                )}

                {/* Cast form */}
                {activeOp === 'cast' && (
                  <div className="mt-3 flex gap-2">
                    <select
                      value={castTarget}
                      onChange={e => setCastTarget(e.target.value as CastTarget)}
                      className="flex-1 px-3 py-1.5 text-sm bg-secondary/40 dark:bg-surface-2/40 border border-border/40 rounded-lg text-foreground"
                    >
                      <option value="number">Number</option>
                      <option value="string">String</option>
                      <option value="category">Category</option>
                      <option value="datetime">Datetime</option>
                    </select>
                    <button onClick={handleCast}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-white hover:bg-primary/90">
                      Cast
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
