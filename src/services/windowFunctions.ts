// ─── Window Functions & Aggregation Service ──────────────
// Rolling avg, cumulative sum, lead/lag, rank, group-by aggregations

import type { DataFrame, DataRow } from '@/types/nexus';

export type AggFunction = 'sum' | 'mean' | 'count' | 'min' | 'max' | 'std' | 'median';
export type WindowFunction = 'rolling_avg' | 'rolling_sum' | 'cumsum' | 'cumprod' | 'lead' | 'lag' | 'rank' | 'pct_change';

export interface WindowConfig {
  column: string;
  func: WindowFunction;
  groupBy?: string[];
  windowSize?: number;   // for rolling
  period?: number;       // for lead/lag
  outputName?: string;
}

export interface AggConfig {
  groupBy: string[];
  aggregations: { column: string; func: AggFunction }[];
}

// ─── Window Function Implementations ─────────────────────

export function applyWindowFunction(
  data: DataFrame,
  config: WindowConfig
): { newColumn: string; values: (number | null)[] } {
  const { column, func, groupBy, windowSize = 3, period = 1 } = config;
  const outputName = config.outputName || `${column}_${func}`;
  const rows = data.rows;
  const values: (number | null)[] = new Array(rows.length).fill(null);

  if (groupBy && groupBy.length > 0) {
    // Group rows by key, apply window within each group
    const groups = groupRows(rows, groupBy);
    for (const indices of groups.values()) {
      const groupValues = indices.map(i => rows[i][column]);
      const result = computeWindow(groupValues, func, windowSize, period);
      indices.forEach((rowIdx, i) => {
        values[rowIdx] = result[i];
      });
    }
  } else {
    const colValues = rows.map(r => r[column]);
    const result = computeWindow(colValues, func, windowSize, period);
    result.forEach((v, i) => {
      values[i] = v;
    });
  }

  return { newColumn: outputName, values };
}

function groupRows(rows: DataRow[], groupBy: string[]): Map<string, number[]> {
  const groups = new Map<string, number[]>();
  rows.forEach((row, idx) => {
    const key = groupBy.map(g => String(row[g] ?? '')).join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(idx);
  });
  return groups;
}

function computeWindow(
  values: any[],
  func: WindowFunction,
  windowSize: number,
  period: number
): (number | null)[] {
  const nums = values.map(v => (typeof v === 'number' ? v : null));

  switch (func) {
    case 'rolling_avg':
      return rollingAgg(nums, windowSize, 'mean');
    case 'rolling_sum':
      return rollingAgg(nums, windowSize, 'sum');
    case 'cumsum':
      return cumulativeOp(nums, 'sum');
    case 'cumprod':
      return cumulativeOp(nums, 'prod');
    case 'lead':
      return shiftValues(nums, -period);
    case 'lag':
      return shiftValues(nums, period);
    case 'rank':
      return rankValues(nums);
    case 'pct_change':
      return pctChange(nums);
    default:
      return nums;
  }
}

function rollingAgg(values: (number | null)[], window: number, agg: 'mean' | 'sum'): (number | null)[] {
  return values.map((_, i) => {
    if (i < window - 1) return null;
    const windowVals = values.slice(i - window + 1, i + 1).filter((v): v is number => v !== null);
    if (windowVals.length === 0) return null;
    const sum = windowVals.reduce((a, b) => a + b, 0);
    return agg === 'mean' ? sum / windowVals.length : sum;
  });
}

function cumulativeOp(values: (number | null)[], op: 'sum' | 'prod'): (number | null)[] {
  let acc = op === 'sum' ? 0 : 1;
  return values.map(v => {
    if (v === null) return null;
    acc = op === 'sum' ? acc + v : acc * v;
    return acc;
  });
}

function shiftValues(values: (number | null)[], shift: number): (number | null)[] {
  return values.map((_, i) => {
    const srcIdx = i - shift;
    if (srcIdx < 0 || srcIdx >= values.length) return null;
    return values[srcIdx];
  });
}

function rankValues(values: (number | null)[]): (number | null)[] {
  const indexed = values.map((v, i) => ({ v, i }));
  const sorted = indexed
    .filter(x => x.v !== null)
    .sort((a, b) => (a.v as number) - (b.v as number));
  const ranks: (number | null)[] = new Array(values.length).fill(null);
  sorted.forEach((x, rank) => {
    ranks[x.i] = rank + 1;
  });
  return ranks;
}

function pctChange(values: (number | null)[]): (number | null)[] {
  return values.map((v, i) => {
    if (i === 0 || v === null || values[i - 1] === null) return null;
    const prev = values[i - 1] as number;
    if (prev === 0) return null;
    return ((v - prev) / Math.abs(prev)) * 100;
  });
}

// ─── Group-By Aggregation ─────────────────────────────────

export function groupByAggregate(
  data: DataFrame,
  config: AggConfig
): DataFrame {
  const groups = groupRows(data.rows, config.groupBy);
  const resultRows: DataRow[] = [];

  for (const [key, indices] of groups) {
    const keyParts = key.split('|');
    const row: DataRow = {};

    // Group-by columns
    config.groupBy.forEach((col, i) => {
      row[col] = keyParts[i];
    });

    // Aggregations
    for (const agg of config.aggregations) {
      const vals = indices.map(i => data.rows[i][agg.column]).filter((v): v is number => typeof v === 'number');
      const colName = `${agg.column}_${agg.func}`;
      row[colName] = computeAgg(vals, agg.func);
    }

    resultRows.push(row);
  }

  // Build columns
  const columns = [
    ...config.groupBy.map(name => {
      const orig = data.columns.find(c => c.name === name);
      return {
        name,
        type: orig?.type || 'string' as const,
        nullable: false,
        uniqueCount: new Set(resultRows.map(r => r[name])).size,
        nullCount: 0,
        sampleValues: resultRows.slice(0, 3).map(r => r[name]),
      };
    }),
    ...config.aggregations.map(agg => ({
      name: `${agg.column}_${agg.func}`,
      type: 'number' as const,
      nullable: false,
      uniqueCount: new Set(resultRows.map(r => r[`${agg.column}_${agg.func}`])).size,
      nullCount: 0,
      sampleValues: resultRows.slice(0, 3).map(r => r[`${agg.column}_${agg.func}`]),
    })),
  ];

  return {
    columns,
    rows: resultRows,
    rowCount: resultRows.length,
    columnCount: columns.length,
  };
}

function computeAgg(values: number[], func: AggFunction): number | null {
  if (values.length === 0) return null;
  switch (func) {
    case 'sum': return values.reduce((a, b) => a + b, 0);
    case 'mean': return values.reduce((a, b) => a + b, 0) / values.length;
    case 'count': return values.length;
    case 'min': return Math.min(...values);
    case 'max': return Math.max(...values);
    case 'std': {
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
      return Math.sqrt(variance);
    }
    case 'median': {
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }
    default: return null;
  }
}

// ─── Code Generation ──────────────────────────────────────

export function generateWindowCode(config: WindowConfig): string {
  const { column, func, groupBy, windowSize = 3, period = 1 } = config;
  const outputName = config.outputName || `${column}_${func}`;
  const groupStr = groupBy?.length ? `.groupby(${JSON.stringify(groupBy)})` : '';

  const codeMap: Record<WindowFunction, string> = {
    rolling_avg: `df['${outputName}'] = df${groupStr}['${column}'].rolling(window=${windowSize}).mean()`,
    rolling_sum: `df['${outputName}'] = df${groupStr}['${column}'].rolling(window=${windowSize}).sum()`,
    cumsum: `df['${outputName}'] = df${groupStr}['${column}'].cumsum()`,
    cumprod: `df['${outputName}'] = df${groupStr}['${column}'].cumprod()`,
    lead: `df['${outputName}'] = df${groupStr}['${column}'].shift(-${period})`,
    lag: `df['${outputName}'] = df${groupStr}['${column}'].shift(${period})`,
    rank: `df['${outputName}'] = df${groupStr}['${column}'].rank()`,
    pct_change: `df['${outputName}'] = df${groupStr}['${column}'].pct_change() * 100`,
  };

  return `# ${func.replace(/_/g, ' ')} on ${column}\n${codeMap[func]}`;
}

export function generateAggCode(config: AggConfig): string {
  const aggDict = config.aggregations
    .map(a => `    '${a.column}': '${a.func}'`)
    .join(',\n');

  return `# Group-by aggregation
df_agg = df.groupby(${JSON.stringify(config.groupBy)}).agg({
${aggDict}
}).reset_index()
print(f"Aggregated: {df_agg.shape[0]} groups")`;
}
