// ─── Multicollinearity Detection ──────────────────────────
// Pearson correlation, VIF approximation, drop suggestions

import type { DataFrame } from '@/types/nexus';

export interface CorrelationPair {
  col1: string;
  col2: string;
  correlation: number;
  absCorrelation: number;
  suggestion: 'drop_first' | 'drop_second' | 'keep_both';
  reason: string;
}

export interface VIFResult {
  column: string;
  vif: number;
  risk: 'low' | 'medium' | 'high';
}

export interface MulticollinearityReport {
  highCorrelations: CorrelationPair[];
  vifScores: VIFResult[];
  summary: string;
  pythonCode: string;
}

function getNumericVals(df: DataFrame, col: string): number[] {
  return df.rows.map(r => {
    const v = r[col];
    return typeof v === 'number' ? v : parseFloat(String(v));
  }).filter(n => !isNaN(n));
}

function pearsonCorrelation(x: number[], y: number[]): number {
  const len = Math.min(x.length, y.length);
  if (len < 3) return 0;
  
  const meanX = x.slice(0, len).reduce((a, b) => a + b, 0) / len;
  const meanY = y.slice(0, len).reduce((a, b) => a + b, 0) / len;
  
  let sumXY = 0, sumX2 = 0, sumY2 = 0;
  for (let i = 0; i < len; i++) {
    const dx = x[i] - meanX;
    const dy = y[i] - meanY;
    sumXY += dx * dy;
    sumX2 += dx * dx;
    sumY2 += dy * dy;
  }
  
  const denom = Math.sqrt(sumX2 * sumY2);
  return denom === 0 ? 0 : sumXY / denom;
}

export function detectMulticollinearity(
  df: DataFrame,
  threshold = 0.85
): MulticollinearityReport {
  const numCols = df.columns
    .filter(c => c.type === 'number')
    .map(c => c.name);

  const colData = new Map<string, number[]>();
  for (const col of numCols) {
    colData.set(col, getNumericVals(df, col));
  }

  // Pairwise correlations
  const pairs: CorrelationPair[] = [];
  for (let i = 0; i < numCols.length; i++) {
    for (let j = i + 1; j < numCols.length; j++) {
      const x = colData.get(numCols[i])!;
      const y = colData.get(numCols[j])!;
      const r = pearsonCorrelation(x, y);
      const absR = Math.abs(r);

      if (absR >= threshold) {
        // Suggest dropping the one with lower unique count
        const c1 = df.columns.find(c => c.name === numCols[i])!;
        const c2 = df.columns.find(c => c.name === numCols[j])!;
        const dropFirst = (c1.uniqueCount || 0) < (c2.uniqueCount || 0);

        pairs.push({
          col1: numCols[i],
          col2: numCols[j],
          correlation: parseFloat(r.toFixed(4)),
          absCorrelation: parseFloat(absR.toFixed(4)),
          suggestion: dropFirst ? 'drop_first' : 'drop_second',
          reason: dropFirst
            ? `"${numCols[i]}" has fewer unique values (${c1.uniqueCount}) — drop it`
            : `"${numCols[j]}" has fewer unique values (${c2.uniqueCount}) — drop it`,
        });
      }
    }
  }

  pairs.sort((a, b) => b.absCorrelation - a.absCorrelation);

  // Simplified VIF — correlate each column with mean of all others
  const vifScores: VIFResult[] = [];
  for (const col of numCols) {
    const x = colData.get(col)!;
    let maxR2 = 0;
    for (const other of numCols) {
      if (other === col) continue;
      const y = colData.get(other)!;
      const r = pearsonCorrelation(x, y);
      maxR2 = Math.max(maxR2, r * r);
    }
    const vif = 1 / (1 - maxR2);
    vifScores.push({
      column: col,
      vif: parseFloat(vif.toFixed(2)),
      risk: vif > 10 ? 'high' : vif > 5 ? 'medium' : 'low',
    });
  }
  vifScores.sort((a, b) => b.vif - a.vif);

  const highCount = pairs.length;
  const summary = highCount === 0
    ? `No highly correlated pairs found (threshold |r| > ${threshold}).`
    : `Found ${highCount} correlated pair${highCount > 1 ? 's' : ''} above |r| > ${threshold}. Consider dropping redundant features.`;

  const dropCols = pairs.map(p => p.suggestion === 'drop_first' ? p.col1 : p.col2);
  const uniqueDrops = [...new Set(dropCols)];

  const pythonCode = `import pandas as pd
import numpy as np

# Correlation matrix
corr_matrix = df[${JSON.stringify(numCols)}].corr()

# Find highly correlated pairs (|r| > ${threshold})
upper = corr_matrix.where(np.triu(np.ones(corr_matrix.shape), k=1).astype(bool))
high_corr = [(col, row) for col in upper.columns for row in upper.index
             if abs(upper.loc[row, col]) > ${threshold}]
print(f"Highly correlated pairs: {high_corr}")
${uniqueDrops.length > 0 ? `\n# Drop redundant columns\ndf.drop(columns=${JSON.stringify(uniqueDrops)}, inplace=True)` : ''}`;

  return { highCorrelations: pairs, vifScores, summary, pythonCode };
}
