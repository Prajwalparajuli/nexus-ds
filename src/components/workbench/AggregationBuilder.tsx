// ─── Aggregation Builder ──────────────────────────────────
// UI for group-by aggregations and window functions

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Check,
  Plus,
  Trash2,
  Copy,
  BarChart3,
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import {
  applyWindowFunction,
  groupByAggregate,
  generateWindowCode,
  generateAggCode,
  type WindowFunction,
  type AggFunction,
  type WindowConfig,
  type AggConfig,
} from '@/services/windowFunctions';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface AggregationBuilderProps {
  open: boolean;
  onClose: () => void;
}

type Mode = 'window' | 'groupby';

const WINDOW_FUNCTIONS: { id: WindowFunction; label: string; desc: string }[] = [
  { id: 'rolling_avg', label: 'Rolling Average', desc: 'Smoothed moving average' },
  { id: 'rolling_sum', label: 'Rolling Sum', desc: 'Moving sum over window' },
  { id: 'cumsum', label: 'Cumulative Sum', desc: 'Running total' },
  { id: 'lag', label: 'Lag', desc: 'Previous row value' },
  { id: 'lead', label: 'Lead', desc: 'Next row value' },
  { id: 'rank', label: 'Rank', desc: 'Position ordering' },
  { id: 'pct_change', label: '% Change', desc: 'Period-over-period change' },
];

const AGG_FUNCTIONS: { id: AggFunction; label: string }[] = [
  { id: 'sum', label: 'Sum' },
  { id: 'mean', label: 'Mean' },
  { id: 'count', label: 'Count' },
  { id: 'min', label: 'Min' },
  { id: 'max', label: 'Max' },
  { id: 'median', label: 'Median' },
  { id: 'std', label: 'Std Dev' },
];

export function AggregationBuilder({ open, onClose }: AggregationBuilderProps) {
  const { state, dispatch } = useSession();
  const [mode, setMode] = useState<Mode>('window');
  const [copied, setCopied] = useState(false);

  // Window state
  const [winColumn, setWinColumn] = useState('');
  const [winFunc, setWinFunc] = useState<WindowFunction>('rolling_avg');
  const [winGroupBy, setWinGroupBy] = useState<string[]>([]);
  const [winSize, setWinSize] = useState(3);
  const [winPeriod, setWinPeriod] = useState(1);
  const [winOutputName, setWinOutputName] = useState('');

  // Group-by state
  const [aggGroupBy, setAggGroupBy] = useState<string[]>([]);
  const [aggPairs, setAggPairs] = useState<{ column: string; func: AggFunction }[]>([{ column: '', func: 'mean' }]);

  const numericCols = state.currentData?.columns.filter(c => c.type === 'number') || [];
  const allCols = state.currentData?.columns || [];

  const handleApplyWindow = useCallback(() => {
    if (!state.currentData || !winColumn) return;
    const config: WindowConfig = {
      column: winColumn,
      func: winFunc,
      groupBy: winGroupBy.length > 0 ? winGroupBy : undefined,
      windowSize: winSize,
      period: winPeriod,
      outputName: winOutputName || `${winColumn}_${winFunc}`,
    };

    const { newColumn, values } = applyWindowFunction(state.currentData, config);

    // Add column to data
    const newData = { ...state.currentData };
    const colDef = {
      name: newColumn,
      type: 'number' as const,
      nullable: true,
      uniqueCount: new Set(values).size,
      nullCount: values.filter(v => v === null).length,
      sampleValues: values.slice(0, 5),
    };
    newData.columns = [...newData.columns, colDef];
    newData.columnCount = newData.columns.length;
    newData.rows = newData.rows.map((row, i) => ({ ...row, [newColumn]: values[i] }));

    dispatch({ type: 'UPDATE_DATA', payload: newData });
    dispatch({
      type: 'ADD_LINEAGE_STATE',
      payload: {
        id: `window-${Date.now()}`,
        timestamp: Date.now(),
        description: `Added ${winFunc.replace(/_/g, ' ')} on "${winColumn}" → "${newColumn}"`,
        dataSnapshot: newData,
      },
    });

    toast.success(`Created column "${newColumn}"`);
    onClose();
  }, [state.currentData, winColumn, winFunc, winGroupBy, winSize, winPeriod, winOutputName, dispatch, onClose]);

  const handleApplyGroupBy = useCallback(() => {
    if (!state.currentData || aggGroupBy.length === 0) return;
    const validPairs = aggPairs.filter(p => p.column);
    if (validPairs.length === 0) return;

    const config: AggConfig = { groupBy: aggGroupBy, aggregations: validPairs };
    const result = groupByAggregate(state.currentData, config);

    dispatch({ type: 'UPDATE_DATA', payload: result });
    dispatch({
      type: 'ADD_LINEAGE_STATE',
      payload: {
        id: `agg-${Date.now()}`,
        timestamp: Date.now(),
        description: `Group by ${aggGroupBy.join(', ')} → ${result.rowCount} groups`,
        dataSnapshot: result,
      },
    });

    toast.success(`Aggregated: ${result.rowCount} groups × ${result.columnCount} cols`);
    onClose();
  }, [state.currentData, aggGroupBy, aggPairs, dispatch, onClose]);

  const handleCopyCode = () => {
    let code: string;
    if (mode === 'window') {
      code = generateWindowCode({
        column: winColumn, func: winFunc, groupBy: winGroupBy.length > 0 ? winGroupBy : undefined,
        windowSize: winSize, period: winPeriod, outputName: winOutputName || `${winColumn}_${winFunc}`,
      });
    } else {
      const validPairs = aggPairs.filter(p => p.column);
      code = generateAggCode({ groupBy: aggGroupBy, aggregations: validPairs });
    }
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
          className="bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl w-full max-w-lg max-h-[80vh] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[var(--primary)]" />
              <h2 className="text-sm font-bold text-[var(--text-primary)]">Aggregation Builder</h2>
            </div>
            <button onClick={onClose} className="p-1 hover:bg-[var(--bg-secondary)] rounded">
              <X className="w-4 h-4 text-[var(--text-muted)]" />
            </button>
          </div>

          {/* Mode Toggle */}
          <div className="flex border-b border-[var(--border-subtle)]">
            {(['window', 'groupby'] as Mode[]).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn(
                  'flex-1 px-4 py-2 text-xs font-medium transition-colors relative',
                  mode === m ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                )}
              >
                {m === 'window' ? 'Window Functions' : 'Group By'}
                {mode === m && (
                  <motion.div layoutId="agg-tab" className="absolute bottom-0 left-2 right-2 h-0.5 bg-[var(--primary)] rounded-full" />
                )}
              </button>
            ))}
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {mode === 'window' ? (
              <>
                {/* Column */}
                <div>
                  <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Target Column</label>
                  <select
                    value={winColumn}
                    onChange={e => setWinColumn(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]"
                  >
                    <option value="">Select numeric column...</option>
                    {numericCols.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </div>

                {/* Function */}
                <div>
                  <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Function</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {WINDOW_FUNCTIONS.map(wf => (
                      <button
                        key={wf.id}
                        onClick={() => setWinFunc(wf.id)}
                        className={cn(
                          'text-left px-3 py-2 rounded-lg border text-xs transition-all',
                          winFunc === wf.id
                            ? 'border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]'
                            : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'
                        )}
                      >
                        <div className="font-medium">{wf.label}</div>
                        <div className="text-[9px] text-[var(--text-muted)] mt-0.5">{wf.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Window Size / Period */}
                {(winFunc === 'rolling_avg' || winFunc === 'rolling_sum') && (
                  <div>
                    <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Window Size</label>
                    <input
                      type="number" min={2} max={100} value={winSize}
                      onChange={e => setWinSize(parseInt(e.target.value) || 3)}
                      className="w-24 px-3 py-2 text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]"
                    />
                  </div>
                )}
                {(winFunc === 'lead' || winFunc === 'lag') && (
                  <div>
                    <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Periods</label>
                    <input
                      type="number" min={1} max={50} value={winPeriod}
                      onChange={e => setWinPeriod(parseInt(e.target.value) || 1)}
                      className="w-24 px-3 py-2 text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]"
                    />
                  </div>
                )}

                {/* Group By (optional) */}
                <div>
                  <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Group By (Optional)</label>
                  <div className="flex flex-wrap gap-1.5">
                    {allCols.filter(c => c.type !== 'number').map(c => (
                      <button
                        key={c.name}
                        onClick={() => {
                          setWinGroupBy(prev =>
                            prev.includes(c.name) ? prev.filter(x => x !== c.name) : [...prev, c.name]
                          );
                        }}
                        className={cn(
                          'px-2 py-1 text-[10px] rounded-full border transition-colors',
                          winGroupBy.includes(c.name)
                            ? 'bg-[var(--primary)]/15 text-[var(--primary)] border-[var(--primary)]/30'
                            : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                        )}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Output Name */}
                <div>
                  <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Output Column Name</label>
                  <input
                    type="text"
                    value={winOutputName}
                    onChange={e => setWinOutputName(e.target.value)}
                    placeholder={`${winColumn}_${winFunc}`}
                    className="w-full px-3 py-2 text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
              </>
            ) : (
              <>
                {/* Group-by columns */}
                <div>
                  <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-1 block">Group By Columns</label>
                  <div className="flex flex-wrap gap-1.5">
                    {allCols.map(c => (
                      <button
                        key={c.name}
                        onClick={() => {
                          setAggGroupBy(prev =>
                            prev.includes(c.name) ? prev.filter(x => x !== c.name) : [...prev, c.name]
                          );
                        }}
                        className={cn(
                          'px-2 py-1 text-[10px] rounded-full border transition-colors',
                          aggGroupBy.includes(c.name)
                            ? 'bg-[var(--primary)]/15 text-[var(--primary)] border-[var(--primary)]/30'
                            : 'border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                        )}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aggregation pairs */}
                <div>
                  <label className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider mb-2 block">Aggregations</label>
                  <div className="space-y-2">
                    {aggPairs.map((pair, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <select
                          value={pair.column}
                          onChange={e => {
                            const next = [...aggPairs];
                            next[i] = { ...pair, column: e.target.value };
                            setAggPairs(next);
                          }}
                          className="flex-1 px-2 py-1.5 text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded text-[var(--text-primary)]"
                        >
                          <option value="">Column...</option>
                          {numericCols.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                        </select>
                        <select
                          value={pair.func}
                          onChange={e => {
                            const next = [...aggPairs];
                            next[i] = { ...pair, func: e.target.value as AggFunction };
                            setAggPairs(next);
                          }}
                          className="w-24 px-2 py-1.5 text-xs bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded text-[var(--text-primary)]"
                        >
                          {AGG_FUNCTIONS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                        </select>
                        <button
                          onClick={() => setAggPairs(aggPairs.filter((_, j) => j !== i))}
                          className="p-1 text-[var(--text-muted)] hover:text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => setAggPairs([...aggPairs, { column: '', func: 'mean' }])}
                      className="flex items-center gap-1 text-[10px] text-[var(--primary)] hover:underline"
                    >
                      <Plus className="w-3 h-3" /> Add aggregation
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--border-subtle)]">
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              Copy Python
            </button>
            <button
              onClick={mode === 'window' ? handleApplyWindow : handleApplyGroupBy}
              disabled={mode === 'window' ? !winColumn : aggGroupBy.length === 0}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-[var(--primary)] text-white rounded-lg hover:opacity-90 disabled:opacity-40"
            >
              <Check className="w-3 h-3" /> Apply
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
