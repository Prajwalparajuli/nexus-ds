// ─── Binning / Discretization Service ─────────────────────
// Equal-width, equal-frequency, custom-edge binning + code gen

import type { DataFrame, DataColumn } from '@/types/nexus';

export type BinMethod = 'equal_width' | 'equal_freq' | 'custom';

export interface BinConfig {
  column: string;
  method: BinMethod;
  numBins?: number;       // for equal_width / equal_freq
  customEdges?: number[]; // for custom
  labels?: string[];      // optional bin labels
}

export interface BinResult {
  column: string;
  newColumnName: string;
  binEdges: number[];
  binCounts: { label: string; count: number }[];
  newData: DataFrame;
  pythonCode: string;
}

function getNumVals(df: DataFrame, col: string): number[] {
  return df.rows.map(r => {
    const v = r[col];
    return typeof v === 'number' ? v : parseFloat(String(v));
  }).filter(n => !isNaN(n));
}

function computeEdges(values: number[], method: BinMethod, numBins: number, customEdges?: number[]): number[] {
  if (method === 'custom' && customEdges) return customEdges;

  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];

  if (method === 'equal_width') {
    const step = (max - min) / numBins;
    return Array.from({ length: numBins + 1 }, (_, i) => parseFloat((min + step * i).toFixed(4)));
  }

  // equal_freq — quantile-based
  return Array.from({ length: numBins + 1 }, (_, i) => {
    const idx = Math.min(Math.floor((i / numBins) * sorted.length), sorted.length - 1);
    return sorted[idx];
  });
}

function assignBin(value: number, edges: number[], labels: string[]): string {
  for (let i = 0; i < edges.length - 1; i++) {
    if (value >= edges[i] && (i === edges.length - 2 ? value <= edges[i + 1] : value < edges[i + 1])) {
      return labels[i];
    }
  }
  return labels[labels.length - 1];
}

export function applyBinning(df: DataFrame, config: BinConfig): BinResult {
  const { column, method, numBins = 5, customEdges } = config;
  const values = getNumVals(df, column);
  if (values.length === 0) throw new Error(`No numeric values in "${column}"`);

  const edges = computeEdges(values, method, numBins, customEdges);
  const binCount = edges.length - 1;

  const labels = config.labels?.length === binCount
    ? config.labels
    : Array.from({ length: binCount }, (_, i) => {
        const lo = edges[i].toFixed(1);
        const hi = edges[i + 1].toFixed(1);
        return i === binCount - 1 ? `[${lo}, ${hi}]` : `[${lo}, ${hi})`;
      });

  const newName = `${column}_binned`;
  const binMap = new Map<string, number>();

  const newRows = df.rows.map(r => {
    const v = r[column];
    const num = typeof v === 'number' ? v : parseFloat(String(v));
    const label = isNaN(num) ? 'NaN' : assignBin(num, edges, labels);
    binMap.set(label, (binMap.get(label) || 0) + 1);
    return { ...r, [newName]: label };
  });

  const binCounts = labels.map(label => ({
    label,
    count: binMap.get(label) || 0,
  }));

  const newCol: DataColumn = {
    name: newName,
    type: 'category',
    nullable: false,
    uniqueCount: binCount,
    nullCount: 0,
    sampleValues: labels.slice(0, 5),
  };

  const edgesStr = `[${edges.join(', ')}]`;
  const pythonCode = method === 'equal_freq'
    ? `df['${newName}'] = pd.qcut(df['${column}'], q=${numBins}, duplicates='drop')`
    : method === 'custom'
      ? `df['${newName}'] = pd.cut(df['${column}'], bins=${edgesStr})`
      : `df['${newName}'] = pd.cut(df['${column}'], bins=${numBins})`;

  return {
    column,
    newColumnName: newName,
    binEdges: edges,
    binCounts,
    newData: {
      ...df,
      columns: [...df.columns, newCol],
      columnCount: df.columnCount + 1,
      rows: newRows,
    },
    pythonCode,
  };
}

export const BIN_METHODS: { id: BinMethod; name: string; description: string }[] = [
  { id: 'equal_width', name: 'Equal Width', description: 'Fixed-width bins spanning min to max' },
  { id: 'equal_freq', name: 'Equal Frequency', description: 'Quantile-based bins with equal sample counts' },
  { id: 'custom', name: 'Custom Edges', description: 'Define your own bin boundaries' },
];
