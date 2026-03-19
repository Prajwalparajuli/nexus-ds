import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Target, ArrowUpDown } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { cn } from '@/lib/utils';

interface TargetAnalysisProps {
  open: boolean;
  onClose: () => void;
}

interface FeatureRank {
  column: string;
  type: string;
  correlation: number;
  importance: number;
  direction: 'positive' | 'negative' | 'neutral';
}

export function TargetAnalysis({ open, onClose }: TargetAnalysisProps) {
  const { state } = useSession();
  const [target, setTarget] = useState<string>('');

  const allColumns = useMemo(() => {
    if (!state.currentData) return [];
    return state.currentData.columns.map(c => c.name);
  }, [state.currentData]);

  const rankings = useMemo((): FeatureRank[] => {
    if (!state.currentData || !target) return [];

    const df = state.currentData;
    const targetVals = df.rows.map(r => {
      const v = r[target];
      return typeof v === 'number' ? v : parseFloat(String(v));
    });
    const validTarget = targetVals.filter(v => !isNaN(v));
    if (validTarget.length === 0) return [];

    const results: FeatureRank[] = [];

    for (const col of df.columns) {
      if (col.name === target) continue;

      if (col.type === 'number') {
        // Pearson correlation
        const pairs = df.rows
          .map(r => [
            typeof r[col.name] === 'number' ? r[col.name] as number : parseFloat(String(r[col.name])),
            typeof r[target] === 'number' ? r[target] as number : parseFloat(String(r[target])),
          ])
          .filter(([a, b]) => !isNaN(a) && !isNaN(b));

        if (pairs.length < 3) continue;

        const xMean = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
        const yMean = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;

        let num = 0, dx2 = 0, dy2 = 0;
        for (const [x, y] of pairs) {
          num += (x - xMean) * (y - yMean);
          dx2 += (x - xMean) ** 2;
          dy2 += (y - yMean) ** 2;
        }
        const denom = Math.sqrt(dx2 * dy2);
        const corr = denom > 0 ? num / denom : 0;

        results.push({
          column: col.name,
          type: col.type,
          correlation: parseFloat(corr.toFixed(4)),
          importance: parseFloat(Math.abs(corr).toFixed(4)),
          direction: corr > 0.05 ? 'positive' : corr < -0.05 ? 'negative' : 'neutral',
        });
      } else {
        // Categorical — use eta-squared (correlation ratio)
        const groups = new Map<string, number[]>();
        df.rows.forEach(r => {
          const cat = String(r[col.name] ?? '');
          const tv = typeof r[target] === 'number' ? r[target] as number : parseFloat(String(r[target]));
          if (isNaN(tv)) return;
          if (!groups.has(cat)) groups.set(cat, []);
          groups.get(cat)!.push(tv);
        });

        let ssb = 0;
        let sst = 0;
        const allVals: number[] = [];
        groups.forEach(vals => allVals.push(...vals));
        const grandMean = allVals.reduce((a, b) => a + b, 0) / allVals.length;

        groups.forEach(vals => {
          const gMean = vals.reduce((a, b) => a + b, 0) / vals.length;
          ssb += vals.length * (gMean - grandMean) ** 2;
        });
        allVals.forEach(v => sst += (v - grandMean) ** 2);

        const eta2 = sst > 0 ? ssb / sst : 0;

        results.push({
          column: col.name,
          type: col.type,
          correlation: parseFloat(eta2.toFixed(4)),
          importance: parseFloat(eta2.toFixed(4)),
          direction: 'neutral',
        });
      }
    }

    results.sort((a, b) => b.importance - a.importance);
    return results;
  }, [state.currentData, target]);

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
          className="w-[560px] max-h-[80vh] bg-card dark:bg-surface-1 border border-border/40 rounded-xl shadow-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/40">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Target Variable Analysis</h3>
            </div>
            <button onClick={onClose} className="p-1 rounded-md hover:bg-secondary/60 text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Target selector */}
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Select Target Column</label>
              <select
                value={target}
                onChange={e => setTarget(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-secondary/30 border border-border/30 text-foreground"
              >
                <option value="">Choose a column…</option>
                {allColumns.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Rankings */}
            {target && rankings.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                  <ArrowUpDown className="w-3 h-3" />
                  <span>Features ranked by correlation with <strong className="text-foreground">{target}</strong></span>
                </div>
                {rankings.map((feat, i) => {
                  const barWidth = Math.round(feat.importance * 100);
                  return (
                    <div key={feat.column} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-secondary/10 transition-colors">
                      <span className="text-[10px] text-muted-foreground w-4 text-right">{i + 1}</span>
                      <span className="text-xs font-medium text-foreground flex-1 truncate">{feat.column}</span>
                      <div className="w-32 h-1.5 bg-secondary/20 rounded-full overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            feat.direction === 'positive' ? 'bg-emerald-400' :
                            feat.direction === 'negative' ? 'bg-red-400' : 'bg-blue-400'
                          )}
                          style={{ width: `${Math.max(barWidth, 2)}%` }}
                        />
                      </div>
                      <span className={cn(
                        "text-[11px] font-mono w-14 text-right",
                        feat.importance > 0.5 ? 'text-emerald-400' :
                        feat.importance > 0.2 ? 'text-foreground' : 'text-muted-foreground'
                      )}>
                        {feat.correlation.toFixed(3)}
                      </span>
                      <span className={cn(
                        "text-[9px] px-1 py-0.5 rounded border",
                        feat.type === 'number' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                        'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      )}>
                        {feat.type.slice(0, 3)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {target && rankings.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-8">
                No numeric data available to compute correlations.
              </p>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
