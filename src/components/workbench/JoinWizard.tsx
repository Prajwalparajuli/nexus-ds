// ─── Join Wizard ─────────────────────────────────────────
// Modal for merging two datasets with visual key selector

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Upload,
  ArrowRight,
  Check,
  AlertCircle,
  Copy,
  Merge,
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import {
  mergeDataFrames,
  previewJoin,
  suggestJoinKeys,
  generateJoinCode,
  type JoinType,
  type JoinConfig,
  type JoinPreview,
} from '@/services/joinService';
import { parseCSVFile } from '@/services/dataService';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { DataFrame } from '@/types/nexus';

interface JoinWizardProps {
  open: boolean;
  onClose: () => void;
}

const JOIN_TYPES: { id: JoinType; label: string; desc: string; icon: string }[] = [
  { id: 'inner', label: 'Inner', desc: 'Only matching rows', icon: '∩' },
  { id: 'left', label: 'Left', desc: 'All left + matching right', icon: '⊂' },
  { id: 'right', label: 'Right', desc: 'All right + matching left', icon: '⊃' },
  { id: 'outer', label: 'Outer', desc: 'All rows from both', icon: '∪' },
];

export function JoinWizard({ open, onClose }: JoinWizardProps) {
  const { state, dispatch } = useSession();
  const [step, setStep] = useState(0);
  const [rightData, setRightData] = useState<DataFrame | null>(null);
  const [rightFileName, setRightFileName] = useState('');
  const [leftKey, setLeftKey] = useState('');
  const [rightKey, setRightKey] = useState('');
  const [joinType, setJoinType] = useState<JoinType>('inner');
  const [preview, setPreview] = useState<JoinPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const parsed = await parseCSVFile(file);
      setRightData(parsed);
      setRightFileName(file.name);

      // Auto-suggest keys
      if (state.currentData) {
        const suggestions = suggestJoinKeys(state.currentData, parsed);
        if (suggestions.length > 0) {
          setLeftKey(suggestions[0].leftKey);
          setRightKey(suggestions[0].rightKey);
        }
      }
      setStep(1);
      toast.success(`Loaded ${file.name}: ${parsed.rowCount} rows × ${parsed.columnCount} cols`);
    } catch {
      toast.error('Failed to parse CSV file');
    }
    setLoading(false);
  }, [state.currentData]);

  const handlePreview = useCallback(() => {
    if (!state.currentData || !rightData || !leftKey || !rightKey) return;
    const config: JoinConfig = { leftKey, rightKey, joinType, suffixLeft: '_left', suffixRight: '_right' };
    const result = previewJoin(state.currentData, rightData, config);
    setPreview(result);
    setStep(2);
  }, [state.currentData, rightData, leftKey, rightKey, joinType]);

  const handleApply = useCallback(() => {
    if (!state.currentData || !rightData || !leftKey || !rightKey) return;
    const config: JoinConfig = { leftKey, rightKey, joinType, suffixLeft: '_left', suffixRight: '_right' };
    const merged = mergeDataFrames(state.currentData, rightData, config);
    dispatch({ type: 'UPDATE_DATA', payload: merged });
    dispatch({
      type: 'ADD_LINEAGE_STATE',
      payload: {
        id: `join-${Date.now()}`,
        timestamp: Date.now(),
        description: `${joinType.toUpperCase()} JOIN on ${leftKey} = ${rightKey} (${rightFileName})`,
        dataSnapshot: merged,
      },
    });
    toast.success(`Joined: ${merged.rowCount} rows × ${merged.columnCount} cols`);
    onClose();
  }, [state.currentData, rightData, leftKey, rightKey, joinType, rightFileName, dispatch, onClose]);

  const handleCopyCode = () => {
    const code = generateJoinCode({ leftKey, rightKey, joinType, suffixLeft: '_left', suffixRight: '_right' });
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Python code copied');
    setTimeout(() => setCopied(false), 2000);
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={e => e.stopPropagation()}
          className="bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <Merge className="w-4 h-4 text-[var(--primary)]" />
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Join Datasets</h2>
              <div className="flex items-center gap-1 ml-3">
                {[0, 1, 2].map(s => (
                  <div key={s} className={cn(
                    'w-2 h-2 rounded-full transition-colors',
                    s <= step ? 'bg-[var(--primary)]' : 'bg-[var(--bg-tertiary)]'
                  )} />
                ))}
              </div>
            </div>
            <button onClick={onClose} className="p-1 hover:bg-[var(--bg-secondary)] rounded">
              <X className="w-4 h-4 text-[var(--text-muted)]" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5">
            {/* Step 0: Upload */}
            {step === 0 && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">
                  Upload a second CSV to join with your current dataset
                  ({state.currentData?.rowCount} rows × {state.currentData?.columnCount} cols).
                </p>
                <label className={cn(
                  "flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg cursor-pointer transition-colors",
                  "border-[var(--border-subtle)] hover:border-[var(--primary)] hover:bg-[var(--bg-secondary)]"
                )}>
                  <Upload className="w-8 h-8 text-[var(--text-muted)] mb-2" />
                  <span className="text-sm text-[var(--text-secondary)]">
                    {loading ? 'Parsing...' : 'Click to upload CSV'}
                  </span>
                  <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
                </label>
              </div>
            )}

            {/* Step 1: Configure */}
            {step === 1 && rightData && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
                  <span className="px-2 py-1 bg-[var(--bg-secondary)] rounded font-mono">
                    {state.currentData?.rowCount} × {state.currentData?.columnCount}
                  </span>
                  <ArrowRight className="w-3 h-3" />
                  <span className="px-2 py-1 bg-[var(--bg-secondary)] rounded font-mono">
                    {rightData.rowCount} × {rightData.columnCount}
                  </span>
                  <span className="text-[var(--text-muted)]">{rightFileName}</span>
                </div>

                {/* Key Selection */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Left Key</label>
                    <select
                      value={leftKey}
                      onChange={e => setLeftKey(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]"
                    >
                      <option value="">Select column...</option>
                      {state.currentData?.columns.map(c => (
                        <option key={c.name} value={c.name}>{c.name} ({c.type})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Right Key</label>
                    <select
                      value={rightKey}
                      onChange={e => setRightKey(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]"
                    >
                      <option value="">Select column...</option>
                      {rightData.columns.map(c => (
                        <option key={c.name} value={c.name}>{c.name} ({c.type})</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Join Type */}
                <div>
                  <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Join Type</label>
                  <div className="grid grid-cols-4 gap-2">
                    {JOIN_TYPES.map(jt => (
                      <button
                        key={jt.id}
                        onClick={() => setJoinType(jt.id)}
                        className={cn(
                          'flex flex-col items-center p-3 rounded-lg border text-xs transition-all',
                          joinType === jt.id
                            ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'
                        )}
                      >
                        <span className="text-lg font-mono mb-1">{jt.icon}</span>
                        <span className="font-medium">{jt.label}</span>
                        <span className="text-[9px] text-[var(--text-muted)] mt-0.5">{jt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handlePreview}
                  disabled={!leftKey || !rightKey}
                  className="w-full py-2 text-xs font-medium rounded-lg bg-[var(--primary)] text-white disabled:opacity-40 transition-opacity"
                >
                  Preview Join
                </button>
              </div>
            )}

            {/* Step 2: Preview */}
            {step === 2 && preview && (
              <div className="space-y-3">
                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-[var(--bg-secondary)] rounded-lg">
                    <div className="text-lg font-bold text-[var(--text-primary)]">{preview.rowCount.toLocaleString()}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Result Rows</div>
                  </div>
                  <div className="p-2 bg-[var(--bg-secondary)] rounded-lg">
                    <div className="text-lg font-bold text-emerald-400">{preview.matchedRows}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Matched Keys</div>
                  </div>
                  <div className="p-2 bg-[var(--bg-secondary)] rounded-lg">
                    <div className="text-lg font-bold text-[var(--text-primary)]">{preview.columnCount}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Result Cols</div>
                  </div>
                </div>

                {preview.unmatchedLeft > 0 && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/10 rounded-lg text-[11px] text-amber-300">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    {preview.unmatchedLeft} unmatched key(s) in left dataset
                  </div>
                )}

                {/* Preview Table */}
                <div className="overflow-x-auto border border-[var(--border-subtle)] rounded-lg">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="bg-[var(--bg-secondary)]">
                        {preview.columns.map(c => (
                          <th key={c.name} className="px-2 py-1.5 text-left text-[var(--text-muted)] font-medium whitespace-nowrap">
                            {c.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.rows.slice(0, 5).map((row, i) => (
                        <tr key={i} className="border-t border-[var(--border-subtle)]">
                          {preview.columns.map(c => (
                            <td key={c.name} className="px-2 py-1 text-[var(--text-secondary)] whitespace-nowrap">
                              {row[c.name] === null ? <span className="text-[var(--text-muted)] italic">null</span> : String(row[c.name])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--border-subtle)]">
            <button
              onClick={handleCopyCode}
              disabled={step < 1}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors disabled:opacity-30"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              Copy Python
            </button>
            <div className="flex gap-2">
              {step > 0 && (
                <button
                  onClick={() => setStep(step - 1)}
                  className="px-4 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] rounded-lg"
                >
                  Back
                </button>
              )}
              {step === 2 && (
                <button
                  onClick={handleApply}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[var(--primary)] text-white rounded-lg hover:opacity-90"
                >
                  <Check className="w-3 h-3" /> Apply Join
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
