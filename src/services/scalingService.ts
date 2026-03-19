// ─── Scaling & Normalization Service ──────────────────────
// Min-Max, Z-Score, Robust, Log transforms applied in-browser

import type { DataFrame, DataColumn } from '@/types/nexus';

export type ScalingMethod = 'min_max' | 'z_score' | 'robust' | 'log';

export interface ScalingResult {
  column: string;
  method: ScalingMethod;
  newColumnName: string;
  values: number[];
  stats: { min?: number; max?: number; mean?: number; std?: number; median?: number; iqr?: number };
  pythonCode: string;
}

function getNumericValues(df: DataFrame, colName: string): number[] {
  const col = df.columns.find(c => c.name === colName);
  if (!col) return [];
  return df.rows.map(r => {
    const v = r[colName];
    return typeof v === 'number' ? v : parseFloat(String(v));
  }).filter(n => !isNaN(n));
}

export function applyScaling(
  df: DataFrame,
  column: string,
  method: ScalingMethod
): ScalingResult {
  const values = getNumericValues(df, column);
  if (values.length === 0) throw new Error(`No numeric values in "${column}"`);

  let scaled: number[];
  let stats: ScalingResult['stats'] = {};
  let code: string;

  switch (method) {
    case 'min_max': {
      const min = Math.min(...values);
      const max = Math.max(...values);
      const range = max - min || 1;
      scaled = values.map(v => (v - min) / range);
      stats = { min, max };
      code = `from sklearn.preprocessing import MinMaxScaler
scaler = MinMaxScaler()
df['${column}_scaled'] = scaler.fit_transform(df[['${column}']])`;
      break;
    }
    case 'z_score': {
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const std = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length) || 1;
      scaled = values.map(v => (v - mean) / std);
      stats = { mean, std };
      code = `from sklearn.preprocessing import StandardScaler
scaler = StandardScaler()
df['${column}_scaled'] = scaler.fit_transform(df[['${column}']])`;
      break;
    }
    case 'robust': {
      const sorted = [...values].sort((a, b) => a - b);
      const q1 = sorted[Math.floor(sorted.length * 0.25)];
      const median = sorted[Math.floor(sorted.length * 0.5)];
      const q3 = sorted[Math.floor(sorted.length * 0.75)];
      const iqr = q3 - q1 || 1;
      scaled = values.map(v => (v - median) / iqr);
      stats = { median, iqr };
      code = `from sklearn.preprocessing import RobustScaler
scaler = RobustScaler()
df['${column}_scaled'] = scaler.fit_transform(df[['${column}']])`;
      break;
    }
    case 'log': {
      scaled = values.map(v => Math.log1p(Math.max(0, v)));
      code = `import numpy as np
df['${column}_log'] = np.log1p(df['${column}'].clip(lower=0))`;
      break;
    }
    default:
      throw new Error(`Unknown scaling method: ${method}`);
  }

  const suffix = method === 'log' ? '_log' : '_scaled';
  return {
    column,
    method,
    newColumnName: `${column}${suffix}`,
    values: scaled,
    stats,
    pythonCode: code,
  };
}

export function applyScalingToDataFrame(df: DataFrame, result: ScalingResult): DataFrame {
  const col = df.columns.find(c => c.name === result.column);
  const newCol: DataColumn = {
    name: result.newColumnName,
    type: 'number',
    nullable: col?.nullable ?? false,
    uniqueCount: result.values.length,
    missingCount: 0,
    stats: {
      min: Math.min(...result.values),
      max: Math.max(...result.values),
      mean: result.values.reduce((a, b) => a + b, 0) / result.values.length,
    },
  };

  const newRows = df.rows.map((row, i) => ({
    ...row,
    [result.newColumnName]: result.values[i] ?? null,
  }));

  return {
    ...df,
    columns: [...df.columns, newCol],
    columnCount: df.columnCount + 1,
    rows: newRows,
  };
}

export const SCALING_METHODS: { id: ScalingMethod; name: string; description: string }[] = [
  { id: 'min_max', name: 'Min-Max (0–1)', description: 'Scale to [0, 1] range' },
  { id: 'z_score', name: 'Z-Score (Standard)', description: 'Mean=0, Std=1 — best for normally distributed data' },
  { id: 'robust', name: 'Robust (Median/IQR)', description: 'Outlier-resistant scaling using median & IQR' },
  { id: 'log', name: 'Log Transform', description: 'Reduce right-skewness with log1p' },
];
