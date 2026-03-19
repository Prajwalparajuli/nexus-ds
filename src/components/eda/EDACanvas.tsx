import React, { useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Area,
  AreaChart,
  ScatterChart,
  Scatter,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { 
  BarChart3, 
  PieChart as PieChartIcon, 
  ScatterChart as ScatterChartIcon,
  TrendingUp,
  Download,
  Maximize2,
  Info,
  ChevronRight,
  Plus,
  X,
  Columns3,
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { generateEDACharts, generateFeatureSuggestions, generateModelRecommendations, applyFeatureEngineering, generateDataSummary, generateBoxPlotData } from '@/services/dataService';
import { cn } from '@/lib/utils';
import type { FeatureEngineeringOp, ModelRecommendation } from '@/types/nexus';
import { toast } from 'sonner';

// ── Nexus-harmonized color palette ─────────────────────────────
const NEXUS_CHART_COLORS = [
  'hsl(153, 25%, 42%)',   // forest
  'hsl(105, 20%, 58%)',   // sage (primary)
  'hsl(165, 30%, 45%)',   // teal
  'hsl(30, 35%, 65%)',    // sand
  'hsl(14, 58%, 55%)',    // terracotta
  'hsl(0, 0%, 55%)',      // stone
  'hsl(153, 25%, 55%)',   // forest-light
  'hsl(105, 20%, 70%)',   // sage-light
];

const NEXUS_GRADIENT_PAIRS = [
  { stroke: 'hsl(153, 25%, 42%)', fill: 'hsl(153, 25%, 42%)' },
  { stroke: 'hsl(105, 20%, 58%)', fill: 'hsl(105, 20%, 58%)' },
  { stroke: 'hsl(165, 30%, 45%)', fill: 'hsl(165, 30%, 45%)' },
  { stroke: 'hsl(30, 35%, 65%)', fill: 'hsl(30, 35%, 65%)' },
  { stroke: 'hsl(14, 58%, 55%)', fill: 'hsl(14, 58%, 55%)' },
];

type ChartType = 'distribution' | 'correlation' | 'trends' | 'categorical';
type UserChartType = 'bar' | 'line' | 'area' | 'scatter' | 'pie';

interface UserChart {
  id: string;
  type: UserChartType;
  columns: string[];
  title: string;
}

// ── Tooltip style ──────────────────────────────────────────────
const getTooltipStyle = (isDark: boolean) => ({
  backgroundColor: isDark ? 'hsl(0, 0%, 12%)' : 'hsl(0, 0%, 100%)',
  border: `1px solid ${isDark ? 'hsl(0, 0%, 18%)' : 'hsl(0, 0%, 88%)'}`,
  borderRadius: '10px',
  boxShadow: isDark
    ? '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
    : '0 25px 50px -12px rgba(0, 0, 0, 0.15)',
  color: isDark ? 'hsl(0, 0%, 91%)' : 'hsl(0, 0%, 10%)',
});

const getGridColor = (isDark: boolean) =>
  isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(148, 163, 184, 0.25)';

const getAxisColor = (isDark: boolean) =>
  isDark ? 'hsl(0, 0%, 40%)' : 'hsl(0, 0%, 60%)';

// ── Chart Card ─────────────────────────────────────────────────
interface ChartCardProps {
  title: string;
  type: string;
  children: React.ReactNode;
  insights?: string[];
  delay?: number;
  onRemove?: () => void;
}

function ChartCard({ title, type, children, insights, delay = 0, onRemove }: ChartCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.4, delay, ease: [0.4, 0, 0.2, 1] }}
      className={cn(
        "rounded-xl bg-card dark:bg-[hsl(0,0%,11%)] border border-border overflow-hidden transition-all duration-300",
        expanded ? "col-span-2 row-span-2" : ""
      )}
    >
      {/* Header */}
      <div className="h-11 px-4 flex items-center justify-between border-b border-border/50">
        <div className="flex items-center gap-2.5">
          <span className="text-[10px] font-semibold text-primary uppercase tracking-[0.1em] px-2 py-0.5 rounded-md bg-primary/10 border border-primary/15">{type}</span>
          <h3 className="font-medium text-foreground text-sm">{title}</h3>
        </div>
        <div className="flex items-center gap-1">
          <button 
            onClick={() => setExpanded(!expanded)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-all duration-200"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button 
            onClick={() => {
              const chart = React.Children.toArray(children).find((c: any) => c.props?.data || c.props?.children?.props?.data) as any;
              const data = chart?.props?.data || chart?.props?.children?.props?.data;
              if (data && Array.isArray(data)) {
                const csvContent = [
                  Object.keys(data[0] || {}).join(','),
                  ...data.map((row: any) => Object.values(row).join(','))
                ].join('\n');
                const blob = new Blob([csvContent], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${title.toLowerCase().replace(/ /g, '_')}_data.csv`;
                a.click();
                URL.revokeObjectURL(url);
              } else {
                toast.error('No data found for this chart');
              }
            }}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-all duration-200"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
          {onRemove && (
            <button 
              onClick={onRemove}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-all duration-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Chart */}
      <div className={cn("p-4", expanded ? "h-96" : "h-64")}>
        {children}
      </div>

      {/* Insights */}
      {insights && insights.length > 0 && (
        <div className="px-4 py-2.5 border-t border-border/30 bg-secondary/30">
          <div className="flex items-start gap-2">
            <Info className="w-3.5 h-3.5 text-primary/60 mt-0.5 flex-shrink-0" />
            <div className="space-y-0.5">
              {insights.map((insight, i) => (
                <p key={i} className="text-xs text-muted-foreground">{insight}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Create Chart Modal ──────────────────────────────────────────
interface CreateChartModalProps {
  open: boolean;
  onClose: () => void;
  columns: { name: string; type: string }[];
  onCreateChart: (chart: UserChart) => void;
}

function CreateChartModal({ open, onClose, columns, onCreateChart }: CreateChartModalProps) {
  const [chartType, setChartType] = useState<UserChartType>('bar');
  const [selectedCols, setSelectedCols] = useState<string[]>([]);
  const [chartTitle, setChartTitle] = useState('');

  const chartTypes: { id: UserChartType; label: string; icon: React.ReactNode; desc: string }[] = [
    { id: 'bar', label: 'Bar Chart', icon: <BarChart3 className="w-4 h-4" />, desc: 'Compare values across categories' },
    { id: 'line', label: 'Line Chart', icon: <TrendingUp className="w-4 h-4" />, desc: 'Show trends over time' },
    { id: 'area', label: 'Area Chart', icon: <TrendingUp className="w-4 h-4" />, desc: 'Filled line for volume' },
    { id: 'scatter', label: 'Scatter Plot', icon: <ScatterChartIcon className="w-4 h-4" />, desc: 'Show relationships between variables' },
    { id: 'pie', label: 'Pie Chart', icon: <PieChartIcon className="w-4 h-4" />, desc: 'Show proportions of categories' },
  ];

  const numericCols = columns.filter(c => c.type === 'number');
  const categoricalCols = columns.filter(c => c.type !== 'number');

  const toggleColumn = (colName: string) => {
    setSelectedCols(prev => 
      prev.includes(colName) ? prev.filter(c => c !== colName) : [...prev, colName]
    );
  };

  const handleCreate = () => {
    if (selectedCols.length === 0) {
      toast.error('Select at least one column');
      return;
    }
    const title = chartTitle || `${chartType.charAt(0).toUpperCase() + chartType.slice(1)} — ${selectedCols.join(' vs ')}`;
    onCreateChart({
      id: `user-${Date.now()}`,
      type: chartType,
      columns: selectedCols,
      title,
    });
    setSelectedCols([]);
    setChartTitle('');
    onClose();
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
          className="bg-card dark:bg-[hsl(0,0%,12%)] border border-border rounded-xl w-full max-w-lg max-h-[80vh] overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-3 border-b border-border">
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground">Create Chart</h2>
            </div>
            <button onClick={onClose} className="p-1 hover:bg-secondary rounded-lg">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* Chart Type */}
            <div>
              <label className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2 block">Chart Type</label>
              <div className="grid grid-cols-3 gap-2">
                {chartTypes.map(ct => (
                  <button
                    key={ct.id}
                    onClick={() => setChartType(ct.id)}
                    className={cn(
                      'text-left px-3 py-2.5 rounded-lg border text-xs transition-all',
                      chartType === ct.id
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground hover:bg-secondary/60'
                    )}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">{ct.icon}<span className="font-medium">{ct.label}</span></div>
                    <div className="text-[9px] text-muted-foreground">{ct.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Column Selection */}
            <div>
              <label className="text-[10px] text-muted-foreground uppercase tracking-wider mb-2 block">
                Select Columns <span className="text-primary ml-1">({selectedCols.length} selected)</span>
              </label>
              
              {numericCols.length > 0 && (
                <div className="mb-3">
                  <p className="text-[9px] text-muted-foreground uppercase tracking-wider mb-1.5">Numeric</p>
                  <div className="flex flex-wrap gap-1.5">
                    {numericCols.map(col => (
                      <button
                        key={col.name}
                        onClick={() => toggleColumn(col.name)}
                        className={cn(
                          'px-2.5 py-1 text-[11px] rounded-full border transition-all',
                          selectedCols.includes(col.name)
                            ? 'bg-primary/15 text-primary border-primary/30 font-medium'
                            : 'border-border text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                        )}
                      >
                        # {col.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {categoricalCols.length > 0 && (
                <div>
                  <p className="text-[9px] text-muted-foreground uppercase tracking-wider mb-1.5">Categorical</p>
                  <div className="flex flex-wrap gap-1.5">
                    {categoricalCols.map(col => (
                      <button
                        key={col.name}
                        onClick={() => toggleColumn(col.name)}
                        className={cn(
                          'px-2.5 py-1 text-[11px] rounded-full border transition-all',
                          selectedCols.includes(col.name)
                            ? 'bg-primary/15 text-primary border-primary/30 font-medium'
                            : 'border-border text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                        )}
                      >
                        Aa {col.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Title */}
            <div>
              <label className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 block">Chart Title (optional)</label>
              <input
                type="text"
                value={chartTitle}
                onChange={e => setChartTitle(e.target.value)}
                placeholder="Auto-generated from columns..."
                className="w-full px-3 py-2 text-xs bg-secondary border border-border rounded-lg text-foreground placeholder:text-muted-foreground"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end px-5 py-3 border-t border-border gap-2">
            <button onClick={onClose} className="px-4 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
            <button
              onClick={handleCreate}
              disabled={selectedCols.length === 0}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-40 transition-all"
            >
              <Plus className="w-3 h-3" /> Create Chart
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// ── User Chart Renderer ─────────────────────────────────────────
function UserChartRenderer({ chart, data, isDark, onRemove }: { 
  chart: UserChart; 
  data: any; 
  isDark: boolean;
  onRemove: () => void;
}) {
  const chartData = useMemo(() => {
    if (!data) return [];
    const rows = data.rows.slice(0, 200);
    
    if (chart.type === 'pie') {
      // For pie: group by first column, count
      const col = chart.columns[0];
      const counts: Record<string, number> = {};
      rows.forEach((row: any) => {
        const val = String(row[col] ?? 'null');
        counts[val] = (counts[val] || 0) + 1;
      });
      return Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name, value]) => ({ name, value }));
    }
    
    if (chart.type === 'scatter' && chart.columns.length >= 2) {
      return rows.map((row: any) => ({
        x: Number(row[chart.columns[0]]) || 0,
        y: Number(row[chart.columns[1]]) || 0,
      }));
    }

    // For bar/line/area — if one categorical + one numeric, group by categorical
    const catCol = chart.columns.find(c => data.columns.find((dc: any) => dc.name === c && dc.type !== 'number'));
    const numCols = chart.columns.filter(c => data.columns.find((dc: any) => dc.name === c && dc.type === 'number'));
    
    if (catCol && numCols.length > 0) {
      const groups: Record<string, any> = {};
      rows.forEach((row: any) => {
        const key = String(row[catCol] ?? 'null');
        if (!groups[key]) groups[key] = { name: key };
        numCols.forEach(nc => {
          groups[key][nc] = (groups[key][nc] || 0) + Number(row[nc] || 0);
        });
      });
      return Object.values(groups).slice(0, 30);
    }
    
    // All numeric — use row index
    return rows.slice(0, 100).map((row: any, i: number) => {
      const point: any = { index: i + 1 };
      chart.columns.forEach(col => { point[col] = Number(row[col]) || 0; });
      return point;
    });
  }, [chart, data]);

  const tooltipStyle = getTooltipStyle(isDark);
  const gridColor = getGridColor(isDark);
  const axisColor = getAxisColor(isDark);
  const dataKeys = chart.columns.filter(c => {
    if (chart.type === 'pie') return false;
    const colDef = data?.columns?.find((dc: any) => dc.name === c);
    return colDef?.type === 'number';
  });
  const xKey = chartData[0] && ('name' in chartData[0] ? 'name' : 'index');

  const renderChart = () => {
    switch (chart.type) {
      case 'bar':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey={xKey} stroke={axisColor} fontSize={10} />
              <YAxis stroke={axisColor} fontSize={10} />
              <Tooltip contentStyle={tooltipStyle} />
              {dataKeys.length > 1 && <Legend />}
              {dataKeys.map((key, i) => (
                <Bar key={key} dataKey={key} fill={NEXUS_CHART_COLORS[i % NEXUS_CHART_COLORS.length]} radius={[4, 4, 0, 0]} />
              ))}
              {dataKeys.length === 0 && <Bar dataKey="value" fill={NEXUS_CHART_COLORS[0]} radius={[4, 4, 0, 0]} />}
            </BarChart>
          </ResponsiveContainer>
        );

      case 'line':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey={xKey} stroke={axisColor} fontSize={10} />
              <YAxis stroke={axisColor} fontSize={10} />
              <Tooltip contentStyle={tooltipStyle} />
              {dataKeys.length > 1 && <Legend />}
              {dataKeys.map((key, i) => (
                <Line key={key} type="monotone" dataKey={key} stroke={NEXUS_CHART_COLORS[i % NEXUS_CHART_COLORS.length]} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        );

      case 'area':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                {dataKeys.map((key, i) => (
                  <linearGradient key={key} id={`grad-${chart.id}-${i}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={NEXUS_CHART_COLORS[i % NEXUS_CHART_COLORS.length]} stopOpacity={0.3}/>
                    <stop offset="95%" stopColor={NEXUS_CHART_COLORS[i % NEXUS_CHART_COLORS.length]} stopOpacity={0}/>
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey={xKey} stroke={axisColor} fontSize={10} />
              <YAxis stroke={axisColor} fontSize={10} />
              <Tooltip contentStyle={tooltipStyle} />
              {dataKeys.length > 1 && <Legend />}
              {dataKeys.map((key, i) => (
                <Area key={key} type="monotone" dataKey={key} stroke={NEXUS_CHART_COLORS[i % NEXUS_CHART_COLORS.length]} fillOpacity={1} fill={`url(#grad-${chart.id}-${i})`} />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        );

      case 'scatter':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
              <XAxis dataKey="x" name={chart.columns[0]} stroke={axisColor} fontSize={10} />
              <YAxis dataKey="y" name={chart.columns[1]} stroke={axisColor} fontSize={10} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ strokeDasharray: '3 3' }} />
              <Scatter data={chartData} fill={NEXUS_CHART_COLORS[2]}>
                {chartData.map((_: any, i: number) => (
                  <Cell key={i} fill={NEXUS_CHART_COLORS[i % NEXUS_CHART_COLORS.length]} fillOpacity={0.7} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        );

      case 'pie':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip contentStyle={tooltipStyle} />
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius="75%"
                innerRadius="35%"
                paddingAngle={2}
                label={({ name, percent }: any) => `${name} (${(percent * 100).toFixed(0)}%)`}
                labelLine={{ stroke: axisColor }}
              >
                {chartData.map((_: any, i: number) => (
                  <Cell key={i} fill={NEXUS_CHART_COLORS[i % NEXUS_CHART_COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        );
    }
  };

  return (
    <ChartCard title={chart.title} type={chart.type.charAt(0).toUpperCase() + chart.type.slice(1)} onRemove={onRemove}>
      {renderChart()}
    </ChartCard>
  );
}

// ── Feature & Model Cards ──────────────────────────────────────
interface FeatureCardProps {
  feature: FeatureEngineeringOp;
  delay?: number;
  onApply: (feature: FeatureEngineeringOp) => void;
}

function FeatureCard({ feature, delay = 0, onApply }: FeatureCardProps) {
  const [isApplied, setIsApplied] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay }}
      className="p-4 rounded-xl bg-card dark:bg-[hsl(0,0%,11%)] border border-border hover:border-primary/20 transition-all duration-300"
    >
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="font-medium text-foreground">{feature.name}</h4>
          <p className="text-sm text-muted-foreground">{feature.description}</p>
        </div>
        <button
          onClick={() => { if (!isApplied) { onApply(feature); setIsApplied(true); } }}
          disabled={isApplied}
          className={cn(
            "px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300",
            isApplied
              ? "bg-nexus-teal-400/15 text-nexus-teal-400 cursor-not-allowed border border-emerald-500/15"
              : "bg-primary/15 text-primary hover:bg-primary/25 border border-primary/15"
          )}
        >
          {isApplied ? 'Applied' : 'Apply'}
        </button>
      </div>
      <div className="space-y-1 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Input:</span>
          <span className="text-foreground">{feature.inputColumns.join(', ')}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Output:</span>
          <span className="text-nexus-teal-400 font-mono">{feature.outputColumn}</span>
        </div>
      </div>
      <div className="mt-3 p-2 rounded-lg bg-secondary/50 font-mono text-xs">
        <p className="text-muted-foreground mb-1">Preview:</p>
        <p className="text-muted-foreground">{feature.preview.slice(0, 5).join(', ')}...</p>
      </div>
    </motion.div>
  );
}

function ModelCard({ model, rank }: { model: ModelRecommendation; rank: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-xl bg-card dark:bg-[hsl(0,0%,11%)] border border-border">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold",
            rank === 1 ? "bg-nexus-sand-400/15 text-nexus-sand-400 border border-amber-500/15" :
            rank === 2 ? "bg-slate-500/15 text-muted-foreground border border-border/15" :
            "bg-orange-500/15 text-orange-400 border border-orange-500/15"
          )}>#{rank}</div>
          <div>
            <h4 className="font-medium text-foreground">{model.algorithm}</h4>
            <div className="flex items-center gap-2">
              <div className="w-20 h-1.5 rounded-full bg-secondary overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-nexus-teal-400" style={{ width: `${model.suitabilityScore * 100}%` }} />
              </div>
              <span className="text-xs text-muted-foreground">{(model.suitabilityScore * 100).toFixed(0)}% match</span>
            </div>
          </div>
        </div>
      </div>
      <p className="text-sm text-muted-foreground mb-3">{model.description}</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-nexus-teal-400 mb-1">Pros</p>
          <ul className="space-y-0.5">{model.pros.map((p, i) => <li key={i} className="text-xs text-muted-foreground">• {p}</li>)}</ul>
        </div>
        <div>
          <p className="text-xs text-nexus-sand-400 mb-1">Cons</p>
          <ul className="space-y-0.5">{model.cons.map((c, i) => <li key={i} className="text-xs text-muted-foreground">• {c}</li>)}</ul>
        </div>
      </div>
    </motion.div>
  );
}

// ══════════════════════════════════════════════════════════════════
// MAIN EDA CANVAS
// ══════════════════════════════════════════════════════════════════
export function EDACanvas() {
  const { state, dispatch } = useSession();
  const [activeTab, setActiveTab] = useState<ChartType>('distribution');
  const [userCharts, setUserCharts] = useState<UserChart[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  
  // Detect theme from document class list
  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const charts = useMemo(() => {
    if (!state.currentData) return [];
    return generateEDACharts(state.currentData);
  }, [state.currentData]);

  const summary = useMemo(() => {
    if (!state.currentData) return null;
    return generateDataSummary(state.currentData);
  }, [state.currentData]);

  const boxPlots = useMemo(() => {
    if (!state.currentData) return [];
    return state.currentData.columns
      .filter(c => c.type === 'number')
      .map(c => generateBoxPlotData(state.currentData!, c))
      .filter(Boolean) as NonNullable<ReturnType<typeof generateBoxPlotData>>[];
  }, [state.currentData]);

  const features = useMemo(() => {
    if (!state.currentData) return [];
    return generateFeatureSuggestions(state.currentData);
  }, [state.currentData]);

  const models = useMemo(() => {
    if (!state.currentData) return [];
    return generateModelRecommendations(state.currentData);
  }, [state.currentData]);

  const handleApplyFeature = useCallback((feature: FeatureEngineeringOp) => {
    if (!state.currentData) return;
    let opId = 'add';
    if (feature.id.includes('interaction')) opId = 'divide';
    if (feature.id.includes('date-1')) opId = 'extract_month';
    if (feature.id.includes('date-2')) opId = 'extract_day';
    if (feature.id.includes('log')) opId = 'log_transform';

    const op = { operation: { id: opId, description: feature.description }, inputs: feature.inputColumns, outputName: feature.outputColumn };
    const newData = applyFeatureEngineering(state.currentData, op);
    dispatch({ type: 'ADD_FEATURE', payload: feature });
    dispatch({ type: 'UPDATE_DATA', payload: newData });
    toast.success(`Feature "${feature.name}" applied!`);
  }, [state.currentData, dispatch]);

  const removeUserChart = (id: string) => setUserCharts(prev => prev.filter(c => c.id !== id));

  const histograms = charts.filter(c => c.type === 'histogram');
  const correlations = charts.filter(c => c.type === 'correlation');
  const bars = charts.filter(c => c.type === 'bar');

  // Generate trend data from actual numeric columns
  const trendData = useMemo(() => {
    if (!state.currentData) return [];
    const numCols = state.currentData.columns.filter(c => c.type === 'number').slice(0, 2);
    if (numCols.length === 0) return [];
    return state.currentData.rows.slice(0, 50).map((row, i) => {
      const point: any = { index: i + 1 };
      numCols.forEach(col => { point[col.name] = Number(row[col.name]) || 0; });
      return point;
    });
  }, [state.currentData]);

  const trendColumns = useMemo(() => {
    if (!state.currentData) return [];
    return state.currentData.columns.filter(c => c.type === 'number').slice(0, 2).map(c => c.name);
  }, [state.currentData]);

  const tooltipStyle = getTooltipStyle(isDark);
  const gridColor = getGridColor(isDark);
  const axisColor = getAxisColor(isDark);

  if (!state.currentData) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-muted-foreground">No data loaded</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-auto custom-scrollbar">
      {/* Tabs */}
      <div className="h-14 border-b border-border flex items-center justify-between px-4 bg-card dark:bg-surface-1 sticky top-0 z-10">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-secondary/50">
          {([
            { key: 'distribution' as ChartType, icon: BarChart3, label: 'Distributions' },
            { key: 'correlation' as ChartType, icon: ScatterChartIcon, label: 'Correlations' },
            { key: 'trends' as ChartType, icon: TrendingUp, label: 'Trends' },
            { key: 'categorical' as ChartType, icon: PieChartIcon, label: 'Categorical' },
          ]).map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 flex items-center gap-2",
                activeTab === tab.key 
                  ? "bg-primary/15 text-primary border border-primary/20 shadow-soft" 
                  : "text-muted-foreground hover:text-foreground border border-transparent"
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:opacity-90 transition-all"
        >
          <Plus className="w-3.5 h-3.5" />
          Create Chart
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 p-6">
        {/* Summary Cards */}
        {summary && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6"
          >
            {[
              { label: 'Rows', value: summary.totalRows.toLocaleString(), color: 'text-foreground' },
              { label: 'Columns', value: summary.totalCols.toString(), color: 'text-foreground' },
              { label: 'Missing', value: `${summary.missingPct}%`, color: summary.missingPct > 5 ? 'text-amber-500' : 'text-nexus-teal-400' },
              { label: 'Duplicates', value: `${summary.duplicatePct}%`, color: summary.duplicatePct > 0 ? 'text-amber-500' : 'text-nexus-teal-400' },
              { label: 'Numeric', value: summary.numericCols.toString(), color: 'text-primary' },
              { label: 'Categorical', value: summary.categoricalCols.toString(), color: 'text-primary' },
            ].map((card, i) => (
              <div
                key={card.label}
                className="rounded-lg bg-card dark:bg-[hsl(0,0%,11%)] border border-border px-4 py-3"
              >
                <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">{card.label}</p>
                <p className={cn('text-xl font-bold mt-0.5', card.color)}>{card.value}</p>
              </div>
            ))}
          </motion.div>
        )}

        {/* User-created charts (always visible at top when present) */}
        {userCharts.length > 0 && (
          <div className="mb-6">
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Columns3 className="w-4 h-4 text-primary" />
              Your Charts
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <AnimatePresence>
                {userCharts.map(chart => (
                  <UserChartRenderer 
                    key={chart.id}
                    chart={chart}
                    data={state.currentData}
                    isDark={isDark}
                    onRemove={() => removeUserChart(chart.id)}
                  />
                ))}
              </AnimatePresence>
            </div>
          </div>
        )}

        {activeTab === 'distribution' && (
          <div className="space-y-6">
            {/* Box Plots for numeric columns */}
            {boxPlots.length > 0 && (
              <div className="rounded-xl bg-card dark:bg-[hsl(0,0%,11%)] border border-border p-5">
                <h3 className="text-sm font-semibold text-foreground mb-4">Box Plots — Numeric Columns</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {boxPlots.map(bp => {
                    const range = bp.max - bp.min || 1;
                    const pad = range * 0.1;
                    const lo = bp.min - pad;
                    const fullRange = range + pad * 2;
                    const pct = (v: number) => `${((v - lo) / fullRange * 100).toFixed(1)}%`;
                    return (
                      <div key={bp.column} className="flex flex-col items-center">
                        <p className="text-[10px] font-medium text-muted-foreground mb-2 truncate w-full text-center">{bp.column}</p>
                        <div className="relative w-full h-40 flex items-center justify-center">
                          {/* Vertical box plot */}
                          <div className="relative w-10 h-full">
                            {/* Whisker line */}
                            <div className="absolute left-1/2 -translate-x-1/2 w-px bg-muted-foreground/40" style={{ top: pct(bp.min), bottom: `${100 - parseFloat(pct(bp.max))}%` }} />
                            {/* Min cap */}
                            <div className="absolute left-1/2 -translate-x-1/2 w-3 h-px bg-muted-foreground/60" style={{ top: pct(bp.min) }} />
                            {/* Max cap */}
                            <div className="absolute left-1/2 -translate-x-1/2 w-3 h-px bg-muted-foreground/60" style={{ top: pct(bp.max) }} />
                            {/* Box Q1-Q3 */}
                            <div className="absolute left-0 right-0 rounded-sm bg-primary/20 border border-primary/30" style={{ top: pct(bp.q1), height: `${((bp.q3 - bp.q1) / fullRange * 100).toFixed(1)}%` }} />
                            {/* Median line */}
                            <div className="absolute left-0 right-0 h-0.5 bg-primary" style={{ top: pct(bp.median) }} />
                            {/* Outlier dots */}
                            {bp.outliers.slice(0, 5).map((v, i) => (
                              <div key={i} className="absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-red-400" style={{ top: pct(v) }} />
                            ))}
                          </div>
                        </div>
                        <div className="text-[9px] text-muted-foreground mt-1 font-mono">
                          Q1:{bp.q1.toFixed(0)} Med:{bp.median.toFixed(0)} Q3:{bp.q3.toFixed(0)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {histograms.slice(0, 4).map((chart, index) => (
                <ChartCard key={chart.id} title={chart.title} type="Histogram" insights={chart.insights} delay={index * 0.1}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chart.data}>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="bin" stroke={axisColor} fontSize={10} label={{ value: 'Value Range', position: 'insideBottom', offset: -2, fontSize: 10, fill: axisColor }} />
                      <YAxis stroke={axisColor} fontSize={10} label={{ value: 'Frequency', angle: -90, position: 'insideLeft', offset: 10, fontSize: 10, fill: axisColor }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill={NEXUS_CHART_COLORS[0]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              ))}

              {trendData.length > 0 && (
                <ChartCard
                  title={`${trendColumns[0] || 'Value'} Distribution`}
                  type="Area"
                  insights={[
                    `Showing first 50 rows of ${trendColumns.join(', ')}`,
                    'Area chart highlights volume distribution',
                  ]}
                  delay={0.2}
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData}>
                      <defs>
                        <linearGradient id="nexusAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={NEXUS_CHART_COLORS[2]} stopOpacity={0.3}/>
                          <stop offset="95%" stopColor={NEXUS_CHART_COLORS[2]} stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis dataKey="index" stroke={axisColor} fontSize={10} label={{ value: 'Row Index', position: 'insideBottom', offset: -2, fontSize: 10, fill: axisColor }} />
                      <YAxis stroke={axisColor} fontSize={10} label={{ value: 'Value', angle: -90, position: 'insideLeft', offset: 10, fontSize: 10, fill: axisColor }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      {trendColumns.map((col, i) => (
                        <Area key={col} type="monotone" dataKey={col} stroke={NEXUS_CHART_COLORS[i + 2]} fillOpacity={1} fill={`url(#nexusAreaGrad)`} />
                      ))}
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>
              )}
            </div>

            {/* Column Profiles — comprehensive stats per column */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="rounded-xl bg-card dark:bg-[hsl(0,0%,11%)] border border-border p-6"
            >
              <h3 className="text-lg font-medium text-foreground mb-1">Column Profiles</h3>
              <p className="text-xs text-muted-foreground mb-4">Comprehensive statistics computed from actual data</p>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {state.currentData.columns
                  .filter(col => col.type === 'number' && col.stats && 'mean' in col.stats)
                  .map(col => {
                    const s = col.stats as import('@/types/nexus').NumericStats;
                    const nullPct = state.currentData ? ((col.nullCount / state.currentData.rowCount) * 100).toFixed(1) : '0';
                    return (
                      <div key={col.name} className="p-4 rounded-lg bg-secondary/50 border border-border/50 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-foreground">{col.name}</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold uppercase">numeric</span>
                          </div>
                          <div className="flex gap-1.5">
                            {s.skewness > 1 && <span className="text-[8px] px-1 py-0.5 rounded bg-amber-500/10 text-amber-500">skewed</span>}
                            {parseFloat(nullPct) > 5 && <span className="text-[8px] px-1 py-0.5 rounded bg-red-500/10 text-red-400">nulls</span>}
                            {s.outliers.length > 0 && <span className="text-[8px] px-1 py-0.5 rounded bg-orange-500/10 text-orange-400">outliers</span>}
                          </div>
                        </div>

                        {/* Distribution percentile bar */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[9px] text-muted-foreground font-mono">
                            <span>{s.min.toFixed(1)}</span>
                            <span>{s.max.toFixed(1)}</span>
                          </div>
                          <div className="relative h-2 rounded-full bg-muted/50 overflow-hidden">
                            <div 
                              className="absolute h-full bg-primary/30 rounded-full"
                              style={{
                                left: `${((s.p25 - s.min) / (s.max - s.min || 1)) * 100}%`, 
                                width: `${((s.p75 - s.p25) / (s.max - s.min || 1)) * 100}%`
                              }}
                            />
                            <div 
                              className="absolute top-0 h-full w-0.5 bg-primary"
                              style={{ left: `${((s.median - s.min) / (s.max - s.min || 1)) * 100}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[8px] text-muted-foreground">
                            <span>P5: {s.p5?.toFixed(1)}</span>
                            <span>Q1: {s.p25?.toFixed(1)}</span>
                            <span>Med: {s.median.toFixed(1)}</span>
                            <span>Q3: {s.p75?.toFixed(1)}</span>
                            <span>P95: {s.p95?.toFixed(1)}</span>
                          </div>
                        </div>

                        {/* Stat grid */}
                        <div className="grid grid-cols-3 gap-x-3 gap-y-1.5 text-[10px]">
                          <div><span className="text-muted-foreground">Mean</span> <span className="font-mono text-foreground ml-1">{s.mean.toFixed(2)}</span></div>
                          <div><span className="text-muted-foreground">Std</span> <span className="font-mono text-foreground ml-1">{s.std.toFixed(2)}</span></div>
                          <div><span className="text-muted-foreground">IQR</span> <span className="font-mono text-foreground ml-1">{s.iqr?.toFixed(2)}</span></div>
                          <div><span className="text-muted-foreground">Skew</span> <span className="font-mono text-foreground ml-1">{s.skewness.toFixed(2)}</span></div>
                          <div><span className="text-muted-foreground">Kurt</span> <span className="font-mono text-foreground ml-1">{s.kurtosis.toFixed(2)}</span></div>
                          <div><span className="text-muted-foreground">CV</span> <span className="font-mono text-foreground ml-1">{s.cv?.toFixed(1)}%</span></div>
                          <div><span className="text-muted-foreground">Nulls</span> <span className="font-mono text-foreground ml-1">{nullPct}%</span></div>
                          <div><span className="text-muted-foreground">Zeros</span> <span className="font-mono text-foreground ml-1">{s.zeroCount ?? 0}</span></div>
                          <div><span className="text-muted-foreground">Outliers</span> <span className="font-mono text-foreground ml-1">{s.outliers.length}</span></div>
                          <div><span className="text-muted-foreground">Distinct</span> <span className="font-mono text-foreground ml-1">{s.distinctPct?.toFixed(0)}%</span></div>
                          <div><span className="text-muted-foreground">Neg</span> <span className="font-mono text-foreground ml-1">{s.negativeCount ?? 0}</span></div>
                          <div><span className="text-muted-foreground">Unique</span> <span className="font-mono text-foreground ml-1">{col.uniqueCount}</span></div>
                        </div>
                      </div>
                    );
                  })}

                {/* Categorical column profiles */}
                {state.currentData.columns
                  .filter(col => (col.type === 'category' || col.type === 'string') && col.stats && 'topValues' in col.stats)
                  .map(col => {
                    const s = col.stats as import('@/types/nexus').CategoricalStats;
                    const total = s.topValues.reduce((sum, v) => sum + v.count, 0);
                    return (
                      <div key={col.name} className="p-4 rounded-lg bg-secondary/50 border border-border/50 space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-foreground">{col.name}</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-nexus-teal-400/10 text-nexus-teal-400 font-semibold uppercase">{col.type}</span>
                          <span className="text-[9px] text-muted-foreground ml-auto">{s.cardinality} unique</span>
                        </div>
                        <div className="space-y-1.5">
                          {s.topValues.slice(0, 5).map(v => (
                            <div key={v.value} className="flex items-center gap-2">
                              <span className="text-[10px] text-muted-foreground w-20 truncate" title={v.value}>{v.value}</span>
                              <div className="flex-1 h-1.5 bg-muted/50 rounded-full overflow-hidden">
                                <div className="h-full bg-nexus-teal-400/50 rounded-full" style={{ width: `${(v.count / total) * 100}%` }} />
                              </div>
                              <span className="text-[9px] font-mono text-muted-foreground w-10 text-right">{((v.count / total) * 100).toFixed(0)}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </motion.div>
          </div>
        )}

        {activeTab === 'correlation' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {correlations.map((chart, index) => (
                <ChartCard key={chart.id} title={chart.title} type="Matrix" insights={chart.insights} delay={index * 0.1}>
                  <div className="h-full flex items-center justify-center">
                    <div 
                      className="grid gap-1"
                      style={{ gridTemplateColumns: `repeat(${chart.columns.length}, minmax(0, 1fr))` }}
                    >
                      {chart.data.map((item: any, i: number) => {
                        const intensity = Math.abs(item.value);
                        const isPositive = item.value > 0;
                        return (
                          <div
                            key={i}
                            className="w-16 h-16 rounded flex flex-col items-center justify-center text-[8px] font-mono p-1"
                            title={`${item.x} vs ${item.y}`}
                            style={{
                              backgroundColor: isPositive 
                                ? `hsla(153, 25%, 42%, ${intensity * 0.5})`
                                : `hsla(14, 58%, 55%, ${intensity * 0.5})`,
                              color: isPositive ? 'hsl(153, 25%, 42%)' : 'hsl(14, 58%, 55%)'
                            }}
                          >
                            <span className="truncate w-full text-center opacity-40">{item.x}</span>
                            <span className="text-xs font-bold">{item.value.toFixed(2)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </ChartCard>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'trends' && (
          <div className="space-y-6">
            {trendData.length > 0 ? (
              <ChartCard
                title={`${trendColumns.join(' & ')} — Row Trend`}
                type="Line"
                insights={[
                  `Tracking ${trendColumns.join(', ')} across ${trendData.length} rows`,
                  'Use Create Chart for custom trend views',
                ]}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="index" stroke={axisColor} fontSize={10} label={{ value: 'Row Index', position: 'insideBottom', offset: -2, fontSize: 10, fill: axisColor }} />
                    <YAxis stroke={axisColor} fontSize={10} label={{ value: 'Value', angle: -90, position: 'insideLeft', offset: 10, fontSize: 10, fill: axisColor }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                    {trendColumns.map((col, i) => (
                      <Line key={col} type="monotone" dataKey={col} stroke={NEXUS_CHART_COLORS[i % NEXUS_CHART_COLORS.length]} strokeWidth={2} dot={false} name={col} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            ) : (
              <div className="text-center py-16">
                <TrendingUp className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">No numeric columns to visualize trends</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'categorical' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {bars.map((chart, index) => (
                <ChartCard key={chart.id} title={chart.title} type="Distribution" insights={chart.insights} delay={index * 0.1}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chart.data} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis type="number" stroke={axisColor} fontSize={10} label={{ value: 'Count', position: 'insideBottom', offset: -2, fontSize: 10, fill: axisColor }} />
                      <YAxis dataKey="value" type="category" stroke={axisColor} fontSize={10} width={80} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill={NEXUS_CHART_COLORS[1]} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              ))}
            </div>
          </div>
        )}

        {/* Feature Engineering Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="mt-8 rounded-xl bg-card dark:bg-[hsl(0,0%,11%)] border border-border p-6"
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-lg font-medium text-foreground">Feature Engineering Suggestions</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Derived features based on column types and statistical patterns</p>
            </div>
            <button className="flex items-center gap-2 text-sm text-primary hover:text-primary transition-all duration-200 group">
              View All
              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feature, index) => (
              <FeatureCard key={feature.id} feature={feature} delay={index * 0.1} onApply={handleApplyFeature} />
            ))}
          </div>
        </motion.div>

        {/* Model Recommendations */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="mt-8 rounded-xl bg-card dark:bg-[hsl(0,0%,11%)] border border-border p-6"
        >
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-lg font-medium text-foreground">Model Recommendations</h3>
              <p className="text-sm text-muted-foreground mt-0.5">Top algorithms for your data profile</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {models.map((model, index) => (
              <ModelCard key={model.algorithm} model={model} rank={index + 1} />
            ))}
          </div>
        </motion.div>
      </div>

      {/* Create Chart Modal */}
      <CreateChartModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        columns={state.currentData.columns.map(c => ({ name: c.name, type: c.type }))}
        onCreateChart={chart => setUserCharts(prev => [...prev, chart])}
      />
    </div>
  );
}
