// ─── Feature Selection Guidance ───────────────────────────
// Variance threshold, target correlation, cardinality analysis

import type { DataFrame } from '@/types/nexus';

export interface FeatureScore {
  column: string;
  type: string;
  variance: number;
  varianceFlag: 'ok' | 'low' | 'zero';
  targetCorrelation?: number;
  cardinality: number;
  cardinalityFlag: 'ok' | 'high' | 'extreme';
  recommendation: 'keep' | 'drop' | 'encode' | 'review';
  reason: string;
}

export interface FeatureSelectionReport {
  scores: FeatureScore[];
  dropRecommendations: string[];
  encodeRecommendations: string[];
  summary: string;
  pythonCode: string;
}

function computeVariance(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
}

function pearson(x: number[], y: number[]): number {
  const len = Math.min(x.length, y.length);
  if (len < 3) return 0;
  const mx = x.slice(0, len).reduce((a, b) => a + b, 0) / len;
  const my = y.slice(0, len).reduce((a, b) => a + b, 0) / len;
  let sxy = 0, sx2 = 0, sy2 = 0;
  for (let i = 0; i < len; i++) {
    const dx = x[i] - mx, dy = y[i] - my;
    sxy += dx * dy; sx2 += dx * dx; sy2 += dy * dy;
  }
  const d = Math.sqrt(sx2 * sy2);
  return d === 0 ? 0 : sxy / d;
}

export function analyzeFeatureSelection(
  df: DataFrame,
  targetColumn?: string,
  varianceThreshold = 0.01
): FeatureSelectionReport {
  const scores: FeatureScore[] = [];
  const targetVals: number[] = [];

  if (targetColumn) {
    for (const row of df.rows) {
      const v = row[targetColumn];
      targetVals.push(typeof v === 'number' ? v : parseFloat(String(v)));
    }
  }

  for (const col of df.columns) {
    if (col.name === targetColumn) continue;

    const uniqueCount = col.uniqueCount || 0;
    let variance = 0;
    let targetCorr: number | undefined;

    if (col.type === 'number') {
      const vals = df.rows.map(r => {
        const v = r[col.name];
        return typeof v === 'number' ? v : parseFloat(String(v));
      }).filter(n => !isNaN(n));
      variance = computeVariance(vals);
      if (targetColumn && targetVals.length) {
        targetCorr = Math.abs(pearson(vals, targetVals.filter(n => !isNaN(n))));
      }
    }

    const varianceFlag: FeatureScore['varianceFlag'] =
      col.type !== 'number' ? 'ok' :
      variance === 0 ? 'zero' :
      variance < varianceThreshold ? 'low' : 'ok';

    const ratio = df.rows.length > 0 ? uniqueCount / df.rows.length : 0;
    const cardinalityFlag: FeatureScore['cardinalityFlag'] =
      (col.type === 'string' || col.type === 'category') && ratio > 0.5 ? 'extreme' :
      (col.type === 'string' || col.type === 'category') && ratio > 0.1 ? 'high' : 'ok';

    let recommendation: FeatureScore['recommendation'] = 'keep';
    let reason = 'Looks good';

    if (varianceFlag === 'zero') {
      recommendation = 'drop';
      reason = 'Zero variance — constant value, provides no information';
    } else if (varianceFlag === 'low') {
      recommendation = 'drop';
      reason = `Near-zero variance (${variance.toExponential(2)}) — unlikely to be useful`;
    } else if (cardinalityFlag === 'extreme') {
      recommendation = 'drop';
      reason = `Extreme cardinality (${uniqueCount} unique / ${df.rows.length} rows) — likely an ID column`;
    } else if (cardinalityFlag === 'high') {
      recommendation = 'encode';
      reason = `High cardinality (${uniqueCount} unique) — consider target encoding or frequency encoding`;
    } else if (targetCorr !== undefined && targetCorr < 0.02) {
      recommendation = 'review';
      reason = `Very weak target correlation (|r| = ${targetCorr.toFixed(3)}) — may not be useful`;
    }

    scores.push({
      column: col.name,
      type: col.type,
      variance: parseFloat(variance.toFixed(6)),
      varianceFlag,
      targetCorrelation: targetCorr !== undefined ? parseFloat(targetCorr.toFixed(4)) : undefined,
      cardinality: uniqueCount,
      cardinalityFlag,
      recommendation,
      reason,
    });
  }

  // Sort: drop first, then review, then encode, then keep
  const order = { drop: 0, review: 1, encode: 2, keep: 3 };
  scores.sort((a, b) => order[a.recommendation] - order[b.recommendation]);

  const dropRecommendations = scores.filter(s => s.recommendation === 'drop').map(s => s.column);
  const encodeRecommendations = scores.filter(s => s.recommendation === 'encode').map(s => s.column);

  const summary = [
    `Analyzed ${scores.length} features.`,
    dropRecommendations.length > 0 ? `Suggest dropping ${dropRecommendations.length}: ${dropRecommendations.join(', ')}.` : '',
    encodeRecommendations.length > 0 ? `Suggest encoding ${encodeRecommendations.length}: ${encodeRecommendations.join(', ')}.` : '',
  ].filter(Boolean).join(' ');

  const colNames = df.columns.map(c => c.name).filter(n => n !== targetColumn);
  const pythonCode = `# Feature Selection Analysis
from sklearn.feature_selection import VarianceThreshold

# Remove near-zero-variance features
selector = VarianceThreshold(threshold=${varianceThreshold})
X_selected = selector.fit_transform(df[${JSON.stringify(colNames)}])
selected_cols = [col for col, keep in zip(${JSON.stringify(colNames)}, selector.get_support()) if keep]
df_selected = df[selected_cols${targetColumn ? ` + ['${targetColumn}']` : ''}]
print(f"Kept {len(selected_cols)} of {len(${JSON.stringify(colNames)})} features")
${dropRecommendations.length > 0 ? `\n# Manual drops (recommended)\ndf.drop(columns=${JSON.stringify(dropRecommendations)}, inplace=True)` : ''}`;

  return { scores, dropRecommendations, encodeRecommendations, summary, pythonCode };
}
