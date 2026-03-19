import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Plus, 
  Minus, 
  Divide, 
  Calendar,
  Hash,
  Text,
  RotateCcw,
  Check,
  Wand2,
  Trash2,
  Scaling,
  Scissors,
  BarChart4
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { applyFeatureEngineering } from '@/services/dataService';
import { cn } from '@/lib/utils';

type OperationType = 'math' | 'date' | 'text' | 'encode' | 'scale' | 'string' | 'bin';

interface Operation {
  id: string;
  type: OperationType;
  name: string;
  icon: React.ReactNode;
  description: string;
}

interface FeatureNode {
  id: string;
  operation: Operation;
  inputs: string[];
  outputName: string;
  params: Record<string, any>;
}

const OPERATIONS: Operation[] = [
  {
    id: 'add',
    type: 'math',
    name: 'Add',
    icon: <Plus className="w-4 h-4" />,
    description: 'Add two columns together',
  },
  {
    id: 'subtract',
    type: 'math',
    name: 'Subtract',
    icon: <Minus className="w-4 h-4" />,
    description: 'Subtract one column from another',
  },
  {
    id: 'multiply',
    type: 'math',
    name: 'Multiply',
    icon: <div className="text-sm font-bold">×</div>,
    description: 'Multiply two columns',
  },
  {
    id: 'divide',
    type: 'math',
    name: 'Divide',
    icon: <Divide className="w-4 h-4" />,
    description: 'Divide one column by another',
  },
  {
    id: 'extract_year',
    type: 'date',
    name: 'Extract Year',
    icon: <Calendar className="w-4 h-4" />,
    description: 'Extract year from date column',
  },
  {
    id: 'extract_month',
    type: 'date',
    name: 'Extract Month',
    icon: <Calendar className="w-4 h-4" />,
    description: 'Extract month from date column',
  },
  {
    id: 'extract_day',
    type: 'date',
    name: 'Extract Day',
    icon: <Calendar className="w-4 h-4" />,
    description: 'Extract day of week from date column',
  },
  {
    id: 'log_transform',
    type: 'math',
    name: 'Log Transform',
    icon: <div className="text-xs font-mono">log</div>,
    description: 'Apply natural log transformation',
  },
  {
    id: 'one_hot',
    type: 'encode',
    name: 'One-Hot Encode',
    icon: <Hash className="w-4 h-4" />,
    description: 'Convert categorical to binary columns',
  },
  {
    id: 'label_encode',
    type: 'encode',
    name: 'Label Encode',
    icon: <Text className="w-4 h-4" />,
    description: 'Convert categories to integers',
  },
  // ─── Scaling ─────────────────────────
  {
    id: 'min_max_scale',
    type: 'scale',
    name: 'Min-Max Scale',
    icon: <Scaling className="w-4 h-4" />,
    description: 'Normalize to [0, 1] range',
  },
  {
    id: 'z_score_scale',
    type: 'scale',
    name: 'Z-Score Scale',
    icon: <Scaling className="w-4 h-4" />,
    description: 'Standardize to μ=0, σ=1',
  },
  {
    id: 'robust_scale',
    type: 'scale',
    name: 'Robust Scale',
    icon: <Scaling className="w-4 h-4" />,
    description: 'IQR-based scaling (outlier-resilient)',
  },
  // ─── String Ops ──────────────────────
  {
    id: 'str_extract',
    type: 'string',
    name: 'Regex Extract',
    icon: <Text className="w-4 h-4" />,
    description: 'Extract pattern into new column',
  },
  {
    id: 'str_replace',
    type: 'string',
    name: 'Find & Replace',
    icon: <Text className="w-4 h-4" />,
    description: 'Replace text/regex in column',
  },
  {
    id: 'str_split',
    type: 'string',
    name: 'Split Column',
    icon: <Scissors className="w-4 h-4" />,
    description: 'Split by delimiter into parts',
  },
  // ─── Binning ─────────────────────────
  {
    id: 'bin_equal_width',
    type: 'bin',
    name: 'Equal-Width Bins',
    icon: <BarChart4 className="w-4 h-4" />,
    description: 'Fixed-width bins from min to max',
  },
  {
    id: 'bin_equal_freq',
    type: 'bin',
    name: 'Equal-Freq Bins',
    icon: <BarChart4 className="w-4 h-4" />,
    description: 'Quantile-based equal-count bins',
  },
  {
    id: 'bin_custom',
    type: 'bin',
    name: 'Custom Bins',
    icon: <BarChart4 className="w-4 h-4" />,
    description: 'Define your own bin boundaries',
  },
];

interface FeatureForgeProps {
  isOpen: boolean;
  onClose: () => void;
  inline?: boolean;
}

export function FeatureForge({ isOpen, onClose, inline }: FeatureForgeProps) {
  const { state, dispatch } = useSession();
  const [nodes, setNodes] = useState<FeatureNode[]>([]);
  const [, setSelectedOperation] = useState<Operation | null>(null);
  // Preview data state - used for future enhancements
  useState<any[] | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const columns = state.currentData?.columns.map(c => c.name) || [];
  const numericColumns = state.currentData?.columns.filter(c => c.type === 'number').map(c => c.name) || [];
  const dateColumns = state.currentData?.columns.filter(c => c.type === 'datetime').map(c => c.name) || [];
  const categoricalColumns = state.currentData?.columns.filter(c => c.type === 'category' || c.type === 'string').map(c => c.name) || [];

  const addNode = (operation: Operation) => {
    const newNode: FeatureNode = {
      id: `node-${Date.now()}`,
      operation,
      inputs: [],
      outputName: `feature_${nodes.length + 1}`,
      params: {},
    };
    setNodes([...nodes, newNode]);
    setSelectedOperation(null);
  };

  const updateNode = (id: string, updates: Partial<FeatureNode>) => {
    setNodes(nodes.map(n => n.id === id ? { ...n, ...updates } : n));
  };

  const removeNode = (id: string) => {
    setNodes(nodes.filter(n => n.id !== id));
  };

  // ... rest of functions unchanged ...

  const generateCode = (node: FeatureNode): string => {
    const templates: Record<string, string> = {
      add: `df['${node.outputName}'] = df['${node.inputs[0]}'] + df['${node.inputs[1]}']`,
      subtract: `df['${node.outputName}'] = df['${node.inputs[0]}'] - df['${node.inputs[1]}']`,
      multiply: `df['${node.outputName}'] = df['${node.inputs[0]}'] * df['${node.inputs[1]}']`,
      divide: `df['${node.outputName}'] = df['${node.inputs[0]}'] / df['${node.inputs[1]}'].replace(0, np.nan)`,
      extract_year: `df['${node.outputName}'] = pd.to_datetime(df['${node.inputs[0]}']).dt.year`,
      extract_month: `df['${node.outputName}'] = pd.to_datetime(df['${node.inputs[0]}']).dt.month`,
      extract_day: `df['${node.outputName}'] = pd.to_datetime(df['${node.inputs[0]}']).dt.dayofweek`,
      log_transform: `df['${node.outputName}'] = np.log1p(df['${node.inputs[0]}'])`,
      one_hot: `df = pd.get_dummies(df, columns=['${node.inputs[0]}'], prefix='${node.outputName}')`,
      label_encode: `from sklearn.preprocessing import LabelEncoder\nle = LabelEncoder()\ndf['${node.outputName}'] = le.fit_transform(df['${node.inputs[0]}'])`,
      min_max_scale: `from sklearn.preprocessing import MinMaxScaler\ndf['${node.outputName}'] = MinMaxScaler().fit_transform(df[['${node.inputs[0]}']])`,
      z_score_scale: `from sklearn.preprocessing import StandardScaler\ndf['${node.outputName}'] = StandardScaler().fit_transform(df[['${node.inputs[0]}']])`,
      robust_scale: `from sklearn.preprocessing import RobustScaler\ndf['${node.outputName}'] = RobustScaler().fit_transform(df[['${node.inputs[0]}']])`,
      str_extract: `df['${node.outputName}'] = df['${node.inputs[0]}'].str.extract(r'(\\w+)')`,
      str_replace: `df['${node.outputName}'] = df['${node.inputs[0]}'].str.replace(r'pattern', 'replacement', regex=True)`,
      str_split: `df[['${node.outputName}_1', '${node.outputName}_2']] = df['${node.inputs[0]}'].str.split(' ', n=1, expand=True)`,
      bin_equal_width: `df['${node.outputName}'] = pd.cut(df['${node.inputs[0]}'], bins=5)`,
      bin_equal_freq: `df['${node.outputName}'] = pd.qcut(df['${node.inputs[0]}'], q=5, duplicates='drop')`,
      bin_custom: `df['${node.outputName}'] = pd.cut(df['${node.inputs[0]}'], bins=[0, 25, 50, 75, 100])`,
    };
    return templates[node.operation.id] || `# ${node.operation.name}`;
  };

  const handleApply = async () => {
    if (!state.currentData) return;
    setIsGenerating(true);
    
    // Simulate feature generation delay
    await new Promise(resolve => setTimeout(resolve, 800));
    
    let newData = state.currentData;
    
    // Add features to session and apply to data
    nodes.forEach(node => {
      newData = applyFeatureEngineering(newData, node);
      dispatch({
        type: 'ADD_FEATURE',
        payload: {
          id: node.id,
          name: node.outputName,
          description: node.operation.description,
          inputColumns: node.inputs,
          outputColumn: node.outputName,
          code: generateCode(node),
          preview: Array.from({ length: 5 }, () => Math.random() * 100),
        },
      });
    });
    
    dispatch({ type: 'UPDATE_DATA', payload: newData });
    setIsGenerating(false);
    onClose();
  };

  const getCompatibleColumns = (operation: Operation): string[] => {
    switch (operation.type) {
      case 'math':
      case 'scale':
      case 'bin':
        return numericColumns;
      case 'date':
        return dateColumns;
      case 'encode':
      case 'string':
        return operation.type === 'string' ? [...categoricalColumns, ...columns.filter(c => !categoricalColumns.includes(c))] : categoricalColumns;
      default:
        return columns;
    }
  };
  // ─── Inline Mode: render as page content ───
  if (inline) {
    return (
      <div className="h-full flex flex-col bg-card dark:bg-surface-1">
        <div className="h-12 border-b border-border flex items-center px-6 bg-card dark:bg-surface-1">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/20 flex items-center justify-center">
              <Wand2 className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">Feature Forge</h2>
              <p className="text-[10px] text-muted-foreground">Create new features from existing columns</p>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-auto custom-scrollbar p-6">
          <div className="mb-8">
            <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">Operations</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {OPERATIONS.map(op => (
                <button key={op.id} onClick={() => addNode(op)} className="p-3 rounded-lg border border-border bg-card dark:bg-surface-2 hover:border-primary/40 hover:bg-primary/5 transition-all text-left group">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center text-muted-foreground group-hover:text-primary group-hover:bg-primary/20 transition-colors">{op.icon}</div>
                    <span className="text-xs font-medium text-foreground">{op.name}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-tight">{op.description}</p>
                </button>
              ))}
            </div>
          </div>
          {nodes.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">Pipeline ({nodes.length} step{nodes.length !== 1 ? 's' : ''})</h3>
              <div className="space-y-3">
                {nodes.map(node => {
                  const compatibleCols = getCompatibleColumns(node.operation);
                  return (
                    <div key={node.id} className="p-4 rounded-lg border border-border bg-card dark:bg-surface-2">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-md bg-primary/20 flex items-center justify-center text-primary">{node.operation.icon}</div>
                          <span className="text-sm font-medium text-foreground">{node.operation.name}</span>
                        </div>
                        <button onClick={() => removeNode(node.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-400/10 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                      <div className="space-y-2">
                        {(node.operation.type === 'math' ? [0, 1] : [0]).map(idx => (
                          <div key={idx}>
                            <label className="text-[10px] text-muted-foreground uppercase tracking-wider">Column {idx + 1}</label>
                            <select value={node.inputs[idx] || ''} onChange={e => { const ni = [...node.inputs]; ni[idx] = e.target.value; updateNode(node.id, { inputs: ni }); }} className="w-full mt-1 px-3 py-1.5 bg-secondary dark:bg-surface-3 border border-border rounded-lg text-sm text-foreground">
                              <option value="">Select column</option>
                              {compatibleCols.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </div>
                        ))}
                        <div>
                          <label className="text-[10px] text-muted-foreground uppercase tracking-wider">Output Name</label>
                          <input value={node.outputName} onChange={e => updateNode(node.id, { outputName: e.target.value })} className="w-full mt-1 px-3 py-1.5 bg-secondary dark:bg-surface-3 border border-border rounded-lg text-sm text-foreground" />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {nodes.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Wand2 className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Select an operation above to start building your feature pipeline.</p>
            </div>
          )}
        </div>
        {nodes.length > 0 && (
          <div className="h-14 border-t border-border flex items-center justify-between px-6 bg-card dark:bg-surface-1">
            <button onClick={() => setNodes([])} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"><RotateCcw className="w-3.5 h-3.5" /> Clear</button>
            <button onClick={handleApply} disabled={nodes.length === 0 || isGenerating} className={cn("flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium transition-colors", nodes.length === 0 || isGenerating ? "bg-surface-3 text-muted-foreground cursor-not-allowed" : "bg-primary text-primary-foreground hover:opacity-90")}>
              {isGenerating ? (<><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Generating...</>) : (<><Check className="w-3.5 h-3.5" /> Apply {nodes.length} Feature{nodes.length !== 1 ? 's' : ''}</>)}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 h-full w-full max-w-2xl bg-slate-950 border-l border-border z-50 flex flex-col"
          >
            {/* Header */}
            <div className="h-16 border-b border-border flex items-center justify-between px-6 bg-surface-1/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  <Wand2 className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Feature Forge</h2>
                  <p className="text-sm text-muted-foreground">Create new features from existing columns</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto custom-scrollbar p-6">
              {/* Available Operations */}
              <div className="mb-8">
                <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">
                  Operations
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {OPERATIONS.map(op => (
                    <button
                      key={op.id}
                      onClick={() => addNode(op)}
                      className="flex items-center gap-3 p-3 rounded-lg border border-border bg-surface-1/50 hover:border-primary/50 hover:bg-surface-2/50 transition-colors text-left"
                    >
                      <div className="w-8 h-8 rounded-lg bg-surface-2 flex items-center justify-center text-muted-foreground">
                        {op.icon}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{op.name}</p>
                        <p className="text-xs text-muted-foreground">{op.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Feature Pipeline */}
              {nodes.length > 0 && (
                <div className="mb-8">
                  <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4">
                    Feature Pipeline
                  </h3>
                  <div className="space-y-3">
                    {nodes.map((node) => (
                      <motion.div
                        key={node.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-4 rounded-xl border border-border bg-surface-1/50"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center text-primary flex-shrink-0">
                            {node.operation.icon}
                          </div>
                          
                          <div className="flex-1 min-w-0 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-foreground">{node.operation.name}</span>
                              <button
                                onClick={() => removeNode(node.id)}
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-400/10 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Input Selection */}
                            <div className="space-y-2">
                              <label className="text-xs text-muted-foreground">Input Columns</label>
                              <div className="flex flex-wrap gap-2">
                                {getCompatibleColumns(node.operation).map(col => (
                                  <button
                                    key={col}
                                    onClick={() => {
                                      const inputs = node.inputs.includes(col)
                                        ? node.inputs.filter(c => c !== col)
                                        : [...node.inputs, col].slice(0, 2);
                                      updateNode(node.id, { inputs });
                                    }}
                                    className={cn(
                                      "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                                      node.inputs.includes(col)
                                        ? "bg-primary/20 text-primary border border-primary/50"
                                        : "bg-surface-2 text-muted-foreground border border-border hover:border-border"
                                    )}
                                  >
                                    {col}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Output Name */}
                            <div className="space-y-2">
                              <label className="text-xs text-muted-foreground">Output Column Name</label>
                              <input
                                type="text"
                                value={node.outputName}
                                onChange={(e) => updateNode(node.id, { outputName: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary/50"
                              />
                            </div>

                            {/* Code Preview */}
                            <div className="p-3 rounded-lg bg-slate-950 font-mono text-xs text-muted-foreground overflow-x-auto">
                              {generateCode(node)}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              )}

              {/* Empty State */}
              {nodes.length === 0 && (
                <div className="text-center py-12">
                  <Wand2 className="w-16 h-16 text-slate-700 mx-auto mb-4" />
                  <p className="text-muted-foreground mb-2">No features created yet</p>
                  <p className="text-sm text-muted-foreground">
                    Select an operation above to get started
                  </p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="h-16 border-t border-border flex items-center justify-between px-6 bg-surface-1/50">
              <button
                onClick={() => setNodes([])}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                Clear All
              </button>
              
              <button
                onClick={handleApply}
                disabled={nodes.length === 0 || isGenerating}
                className={cn(
                  "flex items-center gap-2 px-6 py-2 rounded-lg font-medium transition-colors",
                  nodes.length === 0 || isGenerating
                    ? "bg-surface-3 text-muted-foreground cursor-not-allowed"
                    : "bg-primary hover:bg-primary text-white"
                )}
              >
                {isGenerating ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Apply {nodes.length} Feature{nodes.length !== 1 ? 's' : ''}
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
