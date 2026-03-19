import { motion, AnimatePresence } from 'framer-motion';
import { X, Hash, Type, Calendar, ToggleLeft, BarChart3 } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { cn } from '@/lib/utils';
import type { DataColumn } from '@/types/nexus';

interface ColumnProfilePanelProps {
  column: DataColumn | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ColumnProfilePanel({ column, isOpen, onClose }: ColumnProfilePanelProps) {
  const { state } = useSession();

  if (!column || !isOpen) return null;

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'number': return <Hash className="w-5 h-5 text-primary" />;
      case 'string': return <Type className="w-5 h-5 text-nexus-teal-400" />;
      case 'datetime': return <Calendar className="w-5 h-5 text-nexus-sand-400" />;
      case 'boolean': return <ToggleLeft className="w-5 h-5 text-purple-400" />;
      case 'category': return <BarChart3 className="w-5 h-5 text-nexus-terracotta-400" />;
      default: return <Hash className="w-5 h-5 text-muted-foreground" />;
    }
  };

  const stats = column.stats as any;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed top-16 right-0 bottom-8 w-80 bg-surface-1 border-l border-border shadow-2xl z-40 overflow-auto custom-scrollbar"
      >
        {/* Header */}
        <div className="sticky top-0 bg-surface-1/95 backdrop-blur border-b border-border p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-surface-2 flex items-center justify-center">
                {getTypeIcon(column.type)}
              </div>
              <div>
                <h3 className="font-semibold text-foreground truncate max-w-[180px]">{column.name}</h3>
                <p className="text-sm text-muted-foreground capitalize">{column.type}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 space-y-6">
          {/* Basic Stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-surface-2/50 border border-border/50">
              <p className="text-xs text-muted-foreground mb-1">Unique Values</p>
              <p className="text-xl font-semibold text-foreground">{column.uniqueCount.toLocaleString()}</p>
            </div>
            <div className="p-3 rounded-xl bg-surface-2/50 border border-border/50">
              <p className="text-xs text-muted-foreground mb-1">Missing</p>
              <p className={cn(
                "text-xl font-semibold",
                column.nullCount > 0 ? "text-nexus-sand-400" : "text-nexus-teal-400"
              )}>
                {column.nullCount.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Numeric Stats */}
          {column.type === 'number' && stats && (
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Statistics</h4>
              <div className="grid grid-cols-2 gap-3">
                <StatItem label="Mean" value={stats.mean?.toFixed(2)} />
                <StatItem label="Median" value={stats.median?.toFixed(2)} />
                <StatItem label="Std Dev" value={stats.std?.toFixed(2)} />
                <StatItem label="Min" value={stats.min?.toFixed(2)} />
                <StatItem label="Max" value={stats.max?.toFixed(2)} />
                <StatItem label="Skewness" value={stats.skewness?.toFixed(2)} />
              </div>

              {stats.outliers?.length > 0 && (
                <div className="p-3 rounded-xl bg-nexus-sand-400/10 border border-amber-400/20">
                  <p className="text-sm text-nexus-sand-400 font-medium mb-1">
                    {stats.outliers.length} Outliers Detected
                  </p>
                  <p className="text-xs text-nexus-sand-400/70">
                    Values outside 1.5×IQR range
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Categorical Stats */}
          {(column.type === 'category' || column.type === 'string') && stats?.topValues && (
            <div className="space-y-4">
              <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Top Values</h4>
              <div className="space-y-2">
                {stats.topValues.slice(0, 5).map((item: any, index: number) => (
                  <div key={index} className="flex items-center justify-between p-2 rounded-lg bg-surface-2/30">
                    <span className="text-sm text-foreground truncate max-w-[150px]">{item.value}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-surface-3 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${(item.count / state.currentData!.rowCount) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground w-10 text-right">{item.count}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sample Values */}
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Sample Values</h4>
            <div className="flex flex-wrap gap-2">
              {column.sampleValues.slice(0, 5).map((value, index) => (
                <span
                  key={index}
                  className="px-3 py-1.5 rounded-lg bg-surface-2 text-foreground text-sm font-mono"
                >
                  {value === null ? 'NULL' : String(value).slice(0, 20)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

function StatItem({ label, value }: { label: string; value: string | number | undefined }) {
  return (
    <div className="p-2 rounded-lg bg-surface-2/30">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-mono text-foreground">{value ?? 'N/A'}</p>
    </div>
  );
}
