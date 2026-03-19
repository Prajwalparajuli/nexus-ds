// ─── Large Dataset Handler ────────────────────────────────
// Size warnings, sampling strategies, and performance guardrails

import type { DataFrame } from '@/types/nexus';

export interface DatasetSizeReport {
  totalRows: number;
  totalColumns: number;
  estimatedMemoryMB: number;
  isLarge: boolean;
  warnings: string[];
  recommendations: string[];
  samplingOptions: SamplingOption[];
}

export interface SamplingOption {
  id: string;
  name: string;
  description: string;
  targetRows: number;
  method: 'head' | 'random' | 'stratified' | 'systematic';
}

const ROW_THRESHOLDS = {
  warn: 10_000,
  heavy: 50_000,
  critical: 200_000,
};

const COL_THRESHOLD = 80;

export function analyzeDatasetSize(df: DataFrame): DatasetSizeReport {
  const totalRows = df.rowCount;
  const totalColumns = df.columnCount;

  // Rough memory estimate: ~100 bytes per cell on average in JS
  const estimatedMemoryMB = parseFloat(
    ((totalRows * totalColumns * 100) / (1024 * 1024)).toFixed(1)
  );

  const warnings: string[] = [];
  const recommendations: string[] = [];

  const isLarge = totalRows > ROW_THRESHOLDS.warn;

  if (totalRows > ROW_THRESHOLDS.critical) {
    warnings.push(
      `Dataset has ${totalRows.toLocaleString()} rows — browser performance may degrade significantly.`
    );
    recommendations.push('Consider working with a random sample of 10,000–50,000 rows for exploration.');
    recommendations.push('Use the "Systematic" sample (every Nth row) to preserve temporal patterns.');
  } else if (totalRows > ROW_THRESHOLDS.heavy) {
    warnings.push(
      `Dataset has ${totalRows.toLocaleString()} rows — chart rendering and sorts may be slower.`
    );
    recommendations.push('Sampling to ~10,000 rows is recommended for faster EDA iteration.');
  } else if (totalRows > ROW_THRESHOLDS.warn) {
    warnings.push(
      `Dataset has ${totalRows.toLocaleString()} rows — performance is generally fine but monitor chart rendering.`
    );
  }

  if (totalColumns > COL_THRESHOLD) {
    warnings.push(
      `${totalColumns} columns detected — consider dropping low-variance or irrelevant features.`
    );
    recommendations.push('Run Feature Selection to identify droppable columns.');
  }

  if (estimatedMemoryMB > 100) {
    warnings.push(`Estimated in-memory size: ${estimatedMemoryMB} MB.`);
    recommendations.push('For datasets this large, use Python/Pandas directly for transformation.');
  }

  const samplingOptions: SamplingOption[] = [];

  if (isLarge) {
    samplingOptions.push(
      {
        id: 'head_1k',
        name: 'First 1,000 rows',
        description: 'Quick preview — keeps original order',
        targetRows: Math.min(1000, totalRows),
        method: 'head',
      },
      {
        id: 'random_5k',
        name: 'Random 5,000 rows',
        description: 'Statistically representative subset',
        targetRows: Math.min(5000, totalRows),
        method: 'random',
      },
      {
        id: 'random_10k',
        name: 'Random 10,000 rows',
        description: 'Good balance of speed and representativeness',
        targetRows: Math.min(10000, totalRows),
        method: 'random',
      },
      {
        id: 'systematic',
        name: `Every ${Math.ceil(totalRows / 10000)}th row`,
        description: 'Preserves temporal/sequential patterns',
        targetRows: Math.min(10000, totalRows),
        method: 'systematic',
      }
    );
  }

  return {
    totalRows,
    totalColumns,
    estimatedMemoryMB,
    isLarge,
    warnings,
    recommendations,
    samplingOptions,
  };
}

export function applySampling(df: DataFrame, option: SamplingOption): DataFrame {
  const { targetRows, method } = option;

  let sampledRows: typeof df.rows;

  switch (method) {
    case 'head':
      sampledRows = df.rows.slice(0, targetRows);
      break;

    case 'random': {
      const shuffled = [...df.rows];
      // Fisher-Yates shuffle
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      sampledRows = shuffled.slice(0, targetRows);
      break;
    }

    case 'systematic': {
      const step = Math.ceil(df.rows.length / targetRows);
      sampledRows = df.rows.filter((_, i) => i % step === 0);
      break;
    }

    case 'stratified':
      // Fallback to random for stratified (requires target column)
      sampledRows = df.rows
        .map((r, i) => ({ r, sort: Math.random() + i * 0 }))
        .sort((a, b) => a.sort - b.sort)
        .slice(0, targetRows)
        .map(x => x.r);
      break;

    default:
      sampledRows = df.rows.slice(0, targetRows);
  }

  return {
    ...df,
    rows: sampledRows,
    rowCount: sampledRows.length,
  };
}
