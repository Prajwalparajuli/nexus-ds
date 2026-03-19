import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X, Download, ChevronDown } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { analyzeDatasetSize, applySampling } from '@/services/datasetSizeHandler';
import type { SamplingOption } from '@/services/datasetSizeHandler';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export function SizeWarningBanner() {
  const { state, dispatch } = useSession();
  const [dismissed, setDismissed] = useState(false);
  const [showSampling, setShowSampling] = useState(false);

  const report = useMemo(() => {
    if (!state.currentData) return null;
    return analyzeDatasetSize(state.currentData);
  }, [state.currentData]);

  if (!report || !report.isLarge || dismissed) return null;

  const handleSample = (option: SamplingOption) => {
    if (!state.currentData) return;
    const sampled = applySampling(state.currentData, option);
    dispatch({ type: 'UPDATE_DATA', payload: sampled });
    toast.success(`Sampled to ${sampled.rowCount.toLocaleString()} rows (${option.name})`);
    setShowSampling(false);
  };

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className="border-b border-amber-500/20 bg-amber-500/5"
    >
      <div className="flex items-start gap-3 px-4 py-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-xs text-amber-200 font-medium">
              Large Dataset: {report.totalRows.toLocaleString()} rows × {report.totalColumns} columns
              <span className="text-amber-400/60 ml-1">({report.estimatedMemoryMB} MB est.)</span>
            </p>
          </div>
          {report.recommendations.length > 0 && (
            <p className="text-[11px] text-amber-400/70 mt-0.5">{report.recommendations[0]}</p>
          )}

          {/* Sampling dropdown */}
          {report.samplingOptions.length > 0 && (
            <div className="mt-1.5">
              <button
                onClick={() => setShowSampling(!showSampling)}
                className="flex items-center gap-1 text-[11px] text-amber-300 hover:text-amber-200 transition-colors"
              >
                <Download className="w-3 h-3" />
                Sample data for faster exploration
                <ChevronDown className={cn("w-3 h-3 transition-transform", showSampling && "rotate-180")} />
              </button>

              <AnimatePresence>
                {showSampling && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="flex gap-2 mt-1.5 flex-wrap"
                  >
                    {report.samplingOptions.map(option => (
                      <button
                        key={option.id}
                        onClick={() => handleSample(option)}
                        className="px-2 py-1 text-[10px] rounded bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 border border-amber-500/20 transition-colors"
                      >
                        {option.name}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        <button
          onClick={() => setDismissed(true)}
          className="p-1 rounded hover:bg-amber-500/15 text-amber-400/60 hover:text-amber-400"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </motion.div>
  );
}
