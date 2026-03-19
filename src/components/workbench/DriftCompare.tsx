import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, GitCompareArrows } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { computeDriftReport } from '@/services/driftAnalyzer';
import type { ColumnDrift } from '@/services/driftAnalyzer';
import { cn } from '@/lib/utils';

interface DriftCompareProps {
  open: boolean;
  onClose: () => void;
}

const SEVERITY_STYLES = {
  none: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  low: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  medium: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  high: 'bg-red-500/10 text-red-400 border-red-500/20',
} as const;

export function DriftCompare({ open, onClose }: DriftCompareProps) {
  const { state } = useSession();
  const [expandedCol, setExpandedCol] = useState<string | null>(null);

  const report = useMemo(() => {
    if (!state.currentData) return null;
    // Use first lineage state as "original" snapshot
    const original = state.lineage?.[0]?.dataSnapshot;
    if (!original) return null;
    return computeDriftReport(original, state.currentData);
  }, [state.currentData, state.lineage]);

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
          className="w-[600px] max-h-[80vh] bg-card dark:bg-surface-1 border border-border/40 rounded-xl shadow-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/40">
            <div className="flex items-center gap-2">
              <GitCompareArrows className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Data Drift Snapshot</h3>
            </div>
            <button onClick={onClose} className="p-1 rounded-md hover:bg-secondary/60 text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {!report ? (
              <div className="text-center py-12">
                <GitCompareArrows className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  No lineage data available for comparison.
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Apply some cleaning operations first to see drift analysis.
                </p>
              </div>
            ) : (
              <>
                {/* Overall Score */}
                <div className="flex items-center gap-4 p-4 rounded-lg bg-secondary/20 border border-border/30">
                  <div className="relative w-16 h-16">
                    <svg className="w-16 h-16 -rotate-90" viewBox="0 0 36 36">
                      <path
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="currentColor"
                        className="text-border/30"
                        strokeWidth="3"
                      />
                      <path
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="currentColor"
                        className={report.overallDriftScore > 50 ? 'text-red-400' : report.overallDriftScore > 25 ? 'text-amber-400' : 'text-emerald-400'}
                        strokeWidth="3"
                        strokeDasharray={`${report.overallDriftScore}, 100`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-sm font-bold text-foreground">{report.overallDriftScore}</span>
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-foreground">Overall Drift Score</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">{report.summary}</p>
                    <div className="flex gap-3 mt-2 text-xs text-muted-foreground">
                      <span>{report.columns.filter(c => c.severity === 'high').length} high</span>
                      <span>{report.columns.filter(c => c.severity === 'medium').length} medium</span>
                      <span>{report.columns.filter(c => c.severity === 'low').length} low</span>
                    </div>
                  </div>
                </div>

                {/* Column drift list */}
                <div className="space-y-1.5">
                  {report.columns.map((col: ColumnDrift) => (
                    <div key={col.column} className="rounded-lg border border-border/20 overflow-hidden">
                      <button
                        onClick={() => setExpandedCol(expandedCol === col.column ? null : col.column)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-secondary/10 transition-colors"
                      >
                        {/* Severity dot */}
                        <div className={cn(
                          "w-2 h-2 rounded-full flex-shrink-0",
                          col.severity === 'none' && 'bg-emerald-400',
                          col.severity === 'low' && 'bg-blue-400',
                          col.severity === 'medium' && 'bg-amber-400',
                          col.severity === 'high' && 'bg-red-400',
                        )} />

                        <span className="text-xs font-medium text-foreground flex-1 truncate">{col.column}</span>

                        <span className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-mono border",
                          SEVERITY_STYLES[col.severity]
                        )}>
                          {col.driftScore}%
                        </span>

                        <span className="text-[10px] text-muted-foreground uppercase">{col.type.slice(0, 3)}</span>
                      </button>

                      {/* Expanded details */}
                      {expandedCol === col.column && col.changes.length > 0 && (
                        <div className="px-3 pb-3 border-t border-border/10">
                          <table className="w-full text-xs mt-2">
                            <thead>
                              <tr className="text-muted-foreground">
                                <th className="text-left py-1 font-medium">Metric</th>
                                <th className="text-right py-1 font-medium">Original</th>
                                <th className="text-right py-1 font-medium">Current</th>
                                <th className="text-right py-1 font-medium">Change</th>
                              </tr>
                            </thead>
                            <tbody>
                              {col.changes.map(change => (
                                <tr key={change.metric} className="border-t border-border/10">
                                  <td className="py-1 text-foreground">{change.metric}</td>
                                  <td className="py-1 text-right text-muted-foreground font-mono">{change.original}</td>
                                  <td className="py-1 text-right text-foreground font-mono">{change.current}</td>
                                  <td className="py-1 text-right font-mono">
                                    <span className={cn(
                                      change.delta.startsWith('+') ? 'text-emerald-400' :
                                      change.delta.startsWith('-') ? 'text-red-400' : 'text-muted-foreground'
                                    )}>
                                      {change.delta}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
