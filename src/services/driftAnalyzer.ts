// ─── Data Drift Snapshot ──────────────────────────────────
// Compare original vs. cleaned distributions to detect drift

import type { DataFrame, DataColumn } from '@/types/nexus';

export interface DriftReport {
  columns: ColumnDrift[];
  overallDriftScore: number;  // 0-100
  summary: string;
  timestamp: number;
}

export interface ColumnDrift {
  column: string;
  type: DataColumn['type'];
  driftScore: number;          // 0-100, higher = more drift
  severity: 'none' | 'low' | 'medium' | 'high';
  changes: DriftChange[];
  originalStats: SnapshotStats;
  currentStats: SnapshotStats;
}

export interface DriftChange {
  metric: string;
  original: string;
  current: string;
  delta: string;
}

export interface SnapshotStats {
  count: number;
  nullCount: number;
  uniqueCount: number;
  mean?: number;
  std?: number;
  min?: number;
  max?: number;
  topValue?: string;
}

function computeStats(df: DataFrame, colName: string): SnapshotStats {
  const col = df.columns.find(c => c.name === colName);
  if (!col) return { count: 0, nullCount: 0, uniqueCount: 0 };

  const values = df.rows.map(r => r[colName]);
  const nonNull = values.filter(v => v !== null && v !== undefined && v !== '');
  const uniqueSet = new Set(nonNull.map(String));

  const stats: SnapshotStats = {
    count: values.length,
    nullCount: values.length - nonNull.length,
    uniqueCount: uniqueSet.size,
  };

  if (col.type === 'number') {
    const nums = nonNull.map(v => typeof v === 'number' ? v : parseFloat(String(v))).filter(n => !isNaN(n));
    if (nums.length > 0) {
      stats.mean = nums.reduce((a, b) => a + b, 0) / nums.length;
      const variance = nums.reduce((a, b) => a + (b - stats.mean!) ** 2, 0) / nums.length;
      stats.std = Math.sqrt(variance);
      stats.min = Math.min(...nums);
      stats.max = Math.max(...nums);
    }
  } else {
    // Top value for categorical/string
    const freq = new Map<string, number>();
    nonNull.forEach(v => {
      const s = String(v);
      freq.set(s, (freq.get(s) || 0) + 1);
    });
    let topVal = '';
    let topCount = 0;
    freq.forEach((count, val) => {
      if (count > topCount) { topVal = val; topCount = count; }
    });
    stats.topValue = topVal;
  }

  return stats;
}

function compareColumn(
  colName: string,
  colType: DataColumn['type'],
  original: SnapshotStats,
  current: SnapshotStats
): ColumnDrift {
  const changes: DriftChange[] = [];
  let driftScore = 0;

  // Row count change
  if (original.count !== current.count) {
    const delta = current.count - original.count;
    const pctChange = Math.abs(delta / original.count) * 100;
    changes.push({
      metric: 'Row Count',
      original: original.count.toLocaleString(),
      current: current.count.toLocaleString(),
      delta: `${delta > 0 ? '+' : ''}${delta.toLocaleString()} (${pctChange.toFixed(1)}%)`,
    });
    driftScore += Math.min(pctChange * 0.5, 20);
  }

  // Null count change
  if (original.nullCount !== current.nullCount) {
    const delta = current.nullCount - original.nullCount;
    changes.push({
      metric: 'Null Count',
      original: original.nullCount.toLocaleString(),
      current: current.nullCount.toLocaleString(),
      delta: `${delta > 0 ? '+' : ''}${delta.toLocaleString()}`,
    });
    driftScore += Math.min(Math.abs(delta / Math.max(original.count, 1)) * 100, 15);
  }

  // Unique count change
  if (original.uniqueCount !== current.uniqueCount) {
    const delta = current.uniqueCount - original.uniqueCount;
    changes.push({
      metric: 'Unique Values',
      original: original.uniqueCount.toLocaleString(),
      current: current.uniqueCount.toLocaleString(),
      delta: `${delta > 0 ? '+' : ''}${delta.toLocaleString()}`,
    });
    driftScore += Math.min(Math.abs(delta / Math.max(original.uniqueCount, 1)) * 50, 10);
  }

  // Numeric stats drift
  if (colType === 'number') {
    if (original.mean !== undefined && current.mean !== undefined) {
      const meanDelta = current.mean - original.mean;
      const meanPct = original.mean !== 0 ? Math.abs(meanDelta / original.mean) * 100 : 0;
      changes.push({
        metric: 'Mean',
        original: original.mean.toFixed(2),
        current: current.mean.toFixed(2),
        delta: `${meanDelta > 0 ? '+' : ''}${meanDelta.toFixed(2)} (${meanPct.toFixed(1)}%)`,
      });
      driftScore += Math.min(meanPct * 0.3, 20);
    }

    if (original.std !== undefined && current.std !== undefined) {
      const stdDelta = current.std - original.std;
      changes.push({
        metric: 'Std Dev',
        original: original.std.toFixed(2),
        current: current.std.toFixed(2),
        delta: `${stdDelta > 0 ? '+' : ''}${stdDelta.toFixed(2)}`,
      });
      driftScore += Math.min(Math.abs(stdDelta / Math.max(original.std, 0.001)) * 10, 15);
    }

    if (original.min !== undefined && current.min !== undefined) {
      changes.push({
        metric: 'Min',
        original: original.min.toFixed(2),
        current: current.min.toFixed(2),
        delta: `${(current.min - original.min).toFixed(2)}`,
      });
    }

    if (original.max !== undefined && current.max !== undefined) {
      changes.push({
        metric: 'Max',
        original: original.max.toFixed(2),
        current: current.max.toFixed(2),
        delta: `${(current.max - original.max).toFixed(2)}`,
      });
    }
  }

  // Categorical top value change
  if (original.topValue && current.topValue && original.topValue !== current.topValue) {
    changes.push({
      metric: 'Top Value',
      original: original.topValue,
      current: current.topValue,
      delta: 'Changed',
    });
    driftScore += 10;
  }

  driftScore = Math.min(Math.round(driftScore), 100);

  const severity: ColumnDrift['severity'] =
    driftScore > 50 ? 'high' :
    driftScore > 25 ? 'medium' :
    driftScore > 5 ? 'low' : 'none';

  return {
    column: colName,
    type: colType,
    driftScore,
    severity,
    changes,
    originalStats: original,
    currentStats: current,
  };
}

export function computeDriftReport(
  originalDf: DataFrame,
  currentDf: DataFrame
): DriftReport {
  // Use columns in current data (some may have been dropped)
  const allColumns = new Set([
    ...originalDf.columns.map(c => c.name),
    ...currentDf.columns.map(c => c.name),
  ]);

  const columnDrifts: ColumnDrift[] = [];

  for (const colName of allColumns) {
    const origCol = originalDf.columns.find(c => c.name === colName);
    const currCol = currentDf.columns.find(c => c.name === colName);

    if (!origCol && currCol) {
      // New column added
      columnDrifts.push({
        column: colName,
        type: currCol.type,
        driftScore: 100,
        severity: 'high',
        changes: [{ metric: 'Column', original: '—', current: 'Added', delta: 'New' }],
        originalStats: { count: 0, nullCount: 0, uniqueCount: 0 },
        currentStats: computeStats(currentDf, colName),
      });
      continue;
    }

    if (origCol && !currCol) {
      // Column dropped
      columnDrifts.push({
        column: colName,
        type: origCol.type,
        driftScore: 100,
        severity: 'high',
        changes: [{ metric: 'Column', original: 'Existed', current: '—', delta: 'Dropped' }],
        originalStats: computeStats(originalDf, colName),
        currentStats: { count: 0, nullCount: 0, uniqueCount: 0 },
      });
      continue;
    }

    if (origCol && currCol) {
      const origStats = computeStats(originalDf, colName);
      const currStats = computeStats(currentDf, colName);
      columnDrifts.push(compareColumn(colName, origCol.type, origStats, currStats));
    }
  }

  // Sort by drift score descending
  columnDrifts.sort((a, b) => b.driftScore - a.driftScore);

  const avgDrift = columnDrifts.length > 0
    ? Math.round(columnDrifts.reduce((s, c) => s + c.driftScore, 0) / columnDrifts.length)
    : 0;

  const highDrift = columnDrifts.filter(c => c.severity === 'high').length;
  const medDrift = columnDrifts.filter(c => c.severity === 'medium').length;

  let summary: string;
  if (highDrift === 0 && medDrift === 0) {
    summary = 'Minimal data drift detected. Distributions are stable.';
  } else if (highDrift > 0) {
    summary = `${highDrift} column(s) show significant drift. Review transformations for data integrity.`;
  } else {
    summary = `${medDrift} column(s) show moderate drift. Changes are within acceptable range.`;
  }

  return {
    columns: columnDrifts,
    overallDriftScore: avgDrift,
    summary,
    timestamp: Date.now(),
  };
}
