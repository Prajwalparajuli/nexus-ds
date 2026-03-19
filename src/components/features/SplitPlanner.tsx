import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, SplitSquareVertical, AlertTriangle, Copy, Check } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { analyzeForSplit } from '@/services/splitPlanner';
import { toast } from 'sonner';

interface SplitPlannerProps {
  open: boolean;
  onClose: () => void;
}

export function SplitPlanner({ open, onClose }: SplitPlannerProps) {
  const { state } = useSession();
  const [targetCol, setTargetCol] = useState('');
  const [copied, setCopied] = useState(false);

  const columns = state.currentData?.columns.map(c => c.name) || [];

  const analysis = useMemo(() => {
    if (!targetCol || !state.currentData) return null;
    try {
      return analyzeForSplit(state.currentData, targetCol);
    } catch {
      return null;
    }
  }, [targetCol, state.currentData]);

  const handleCopy = () => {
    if (analysis) {
      navigator.clipboard.writeText(analysis.pythonCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success('Python code copied');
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
          transition={{ duration: 0.2 }}
          className="w-[520px] max-h-[80vh] bg-card dark:bg-surface-1 border border-border/40 rounded-xl shadow-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/40">
            <div className="flex items-center gap-2">
              <SplitSquareVertical className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Train / Test Split Planner</h3>
            </div>
            <button onClick={onClose} className="p-1 rounded-md hover:bg-secondary/60 text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Target selector */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Target Column</label>
              <select
                value={targetCol}
                onChange={e => setTargetCol(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-secondary/40 dark:bg-surface-2/40 border border-border/40 rounded-lg text-foreground"
              >
                <option value="">Select target variable...</option>
                {columns.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {analysis && (
              <>
                {/* Recommendation banner */}
                <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                  <p className="text-sm text-foreground">{analysis.reasoning}</p>
                  <div className="flex gap-4 mt-2">
                    <div className="text-center">
                      <div className="text-lg font-bold text-primary">
                        {((1 - analysis.testSize) * 100).toFixed(0)}%
                      </div>
                      <div className="text-xs text-muted-foreground">Train</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-bold text-primary">
                        {(analysis.testSize * 100).toFixed(0)}%
                      </div>
                      <div className="text-xs text-muted-foreground">Test</div>
                    </div>
                    {analysis.stratify && (
                      <div className="flex items-center gap-1 text-xs text-primary">
                        <Check className="w-3 h-3" />
                        Stratified
                      </div>
                    )}
                  </div>
                </div>

                {/* Warnings */}
                {analysis.warnings.length > 0 && (
                  <div className="space-y-1.5">
                    {analysis.warnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-2 p-2 rounded-md bg-amber-500/10 border border-amber-500/20">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                        <span className="text-xs text-amber-200">{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Class distribution */}
                <div>
                  <h4 className="text-xs font-medium text-muted-foreground mb-2">Class Distribution</h4>
                  <div className="space-y-1">
                    {analysis.classDistribution.slice(0, 10).map(cls => (
                      <div key={cls.value} className="flex items-center gap-2 text-xs">
                        <span className="w-24 truncate text-foreground font-medium">{cls.value}</span>
                        <div className="flex-1 h-4 bg-secondary/30 rounded overflow-hidden">
                          <div
                            className="h-full bg-primary/60 rounded"
                            style={{ width: `${cls.percentage}%` }}
                          />
                        </div>
                        <span className="w-16 text-right text-muted-foreground">
                          {cls.count.toLocaleString()} ({cls.percentage.toFixed(1)}%)
                        </span>
                      </div>
                    ))}
                    {analysis.classDistribution.length > 10 && (
                      <p className="text-xs text-muted-foreground mt-1">
                        +{analysis.classDistribution.length - 10} more classes
                      </p>
                    )}
                  </div>
                </div>

                {/* Python code */}
                <div>
                  <h4 className="text-xs font-medium text-muted-foreground mb-1.5">Generated Code</h4>
                  <pre className="p-3 bg-black/40 rounded-lg text-xs text-emerald-400 font-mono overflow-x-auto whitespace-pre">
                    {analysis.pythonCode}
                  </pre>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          {analysis && (
            <div className="px-5 py-3 border-t border-border/40 flex justify-end">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-secondary/60 hover:bg-secondary text-foreground transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy Python'}
              </button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
