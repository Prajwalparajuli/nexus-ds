import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, BookOpen, Download, Copy, Check, Pencil } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface DataDictionaryProps {
  open: boolean;
  onClose: () => void;
}

interface DictEntry {
  column: string;
  type: string;
  nonNullPct: string;
  unique: number;
  min: string;
  max: string;
  mean: string;
  description: string;
}

export function DataDictionary({ open, onClose }: DataDictionaryProps) {
  const { state } = useSession();
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [editingCol, setEditingCol] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const entries: DictEntry[] = useMemo(() => {
    if (!state.currentData) return [];
    return state.currentData.columns.map(col => {
      const total = state.currentData!.rowCount;
      const nonNull = total - (col.nullCount || 0);
      const pct = total > 0 ? ((nonNull / total) * 100).toFixed(1) : '0.0';

      const numStats = col.stats && 'min' in col.stats ? col.stats : null;

      return {
        column: col.name,
        type: col.type,
        nonNullPct: `${pct}%`,
        unique: col.uniqueCount || 0,
        min: numStats?.min !== undefined ? String(numStats.min) : '—',
        max: numStats?.max !== undefined ? String(numStats.max) : '—',
        mean: numStats?.mean !== undefined ? Number(numStats.mean).toFixed(2) : '—',
        description: descriptions[col.name] || autoDescribe(col.name, col.type),
      };
    });
  }, [state.currentData, descriptions]);

  function autoDescribe(name: string, type: string): string {
    const lower = name.toLowerCase();
    if (lower.includes('id') || lower.includes('_id')) return 'Identifier column';
    if (lower.includes('date') || lower.includes('time')) return 'Temporal field';
    if (lower.includes('email')) return 'Email address (PII)';
    if (lower.includes('name')) return 'Name field (PII)';
    if (lower.includes('price') || lower.includes('cost') || lower.includes('revenue')) return 'Monetary value';
    if (lower.includes('age')) return 'Age value';
    if (lower.includes('category') || lower.includes('type')) return 'Categorical label';
    if (lower.includes('lat') || lower.includes('lng') || lower.includes('lon')) return 'Geographic coordinate';
    if (type === 'number') return 'Numeric feature';
    if (type === 'string' || type === 'category') return 'Text/categorical field';
    return 'Data field';
  }

  const exportCSV = () => {
    const header = 'Column,Type,Non-Null %,Unique,Min,Max,Mean,Description';
    const rows = entries.map(e =>
      `"${e.column}","${e.type}","${e.nonNullPct}",${e.unique},"${e.min}","${e.max}","${e.mean}","${e.description}"`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data_dictionary.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Data dictionary exported as CSV');
  };

  const handleCopy = () => {
    const text = entries.map(e =>
      `${e.column} (${e.type}) — ${e.nonNullPct} non-null, ${e.unique} unique — ${e.description}`
    ).join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Copied to clipboard');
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
          className="w-[700px] max-h-[80vh] bg-card dark:bg-surface-1 border border-border/40 rounded-xl shadow-2xl overflow-hidden flex flex-col"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-border/40">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">
                Data Dictionary
                {state.currentData && (
                  <span className="ml-2 text-xs text-muted-foreground font-normal">
                    {state.currentData.columnCount} columns
                  </span>
                )}
              </h3>
            </div>
            <button onClick={onClose} className="p-1 rounded-md hover:bg-secondary/60 text-muted-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Table */}
          <div className="flex-1 overflow-auto">
            <table className="w-full text-xs">
              <thead className="bg-secondary/20 sticky top-0">
                <tr>
                  <th className="text-left px-3 py-2 text-muted-foreground font-medium">Column</th>
                  <th className="text-left px-3 py-2 text-muted-foreground font-medium">Type</th>
                  <th className="text-right px-3 py-2 text-muted-foreground font-medium">Non-Null</th>
                  <th className="text-right px-3 py-2 text-muted-foreground font-medium">Unique</th>
                  <th className="text-right px-3 py-2 text-muted-foreground font-medium">Min</th>
                  <th className="text-right px-3 py-2 text-muted-foreground font-medium">Max</th>
                  <th className="text-left px-3 py-2 text-muted-foreground font-medium">Description</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, i) => (
                  <tr key={entry.column} className={cn(
                    "border-t border-border/20 hover:bg-secondary/10 transition-colors",
                    i % 2 === 0 && "bg-secondary/5"
                  )}>
                    <td className="px-3 py-2 font-medium text-foreground">{entry.column}</td>
                    <td className="px-3 py-2">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-primary/10 text-primary">
                        {entry.type}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-muted-foreground">{entry.nonNullPct}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground">{entry.unique.toLocaleString()}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground font-mono">{entry.min}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground font-mono">{entry.max}</td>
                    <td className="px-3 py-2">
                      {editingCol === entry.column ? (
                        <input
                          autoFocus
                          value={descriptions[entry.column] ?? entry.description}
                          onChange={e => setDescriptions(d => ({ ...d, [entry.column]: e.target.value }))}
                          onBlur={() => setEditingCol(null)}
                          onKeyDown={e => e.key === 'Enter' && setEditingCol(null)}
                          className="w-full px-1.5 py-0.5 text-xs bg-secondary/40 border border-border/40 rounded text-foreground"
                        />
                      ) : (
                        <span
                          className="text-muted-foreground cursor-pointer hover:text-foreground flex items-center gap-1 group"
                          onClick={() => setEditingCol(entry.column)}
                        >
                          {entry.description}
                          <Pencil className="w-2.5 h-2.5 opacity-0 group-hover:opacity-50" />
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-border/40 flex justify-between">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-secondary/60 hover:bg-secondary text-foreground transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'Copy Text'}
            </button>
            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
