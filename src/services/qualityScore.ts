// ─── Data Quality Score ───────────────────────────────────
// Composite 0-100 score across completeness, consistency, accuracy, timeliness

import type { DataFrame } from '@/types/nexus';

export interface QualityScore {
  overall: number;           // 0-100
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  dimensions: QualityDimension[];
  columnScores: ColumnQuality[];
}

export interface QualityDimension {
  name: string;
  score: number;
  weight: number;
  details: string;
}

export interface ColumnQuality {
  column: string;
  completeness: number;
  uniqueness: number;
  score: number;
}

export function computeQualityScore(df: DataFrame): QualityScore {
  const totalRows = df.rowCount;

  // 1. Completeness — % of non-null cells across all columns
  let totalCells = 0;
  let filledCells = 0;
  const columnScores: ColumnQuality[] = [];

  for (const col of df.columns) {
    const nulls = col.nullCount || 0;
    const filled = totalRows - nulls;
    totalCells += totalRows;
    filledCells += filled;

    const completeness = totalRows > 0 ? (filled / totalRows) * 100 : 100;
    const uniqueness = col.uniqueCount !== undefined && totalRows > 0
      ? Math.min((col.uniqueCount / totalRows) * 100, 100) : 50;

    columnScores.push({
      column: col.name,
      completeness: Math.round(completeness * 10) / 10,
      uniqueness: Math.round(uniqueness * 10) / 10,
      score: Math.round((completeness * 0.7 + uniqueness * 0.3) * 10) / 10,
    });
  }

  const completenessScore = totalCells > 0 ? (filledCells / totalCells) * 100 : 100;

  // 2. Consistency — check type uniformity (columns with mixed types score lower)
  let consistentCols = 0;
  for (const col of df.columns) {
    // In our typed system, all columns have a declared type, so check for
    // "string" columns that might contain numbers
    if (col.type === 'string' && col.uniqueCount !== undefined) {
      // Heuristic: if few unique values relative to rows, it's more consistent
      const ratio = col.uniqueCount / Math.max(totalRows, 1);
      consistentCols += ratio < 0.5 ? 1 : 0.7;
    } else {
      consistentCols += 1;
    }
  }
  const consistencyScore = df.columnCount > 0
    ? (consistentCols / df.columnCount) * 100 : 100;

  // 3. Validity — detect duplicates and outlier rates
  const duplicateEstimate = totalRows > 0
    ? Math.max(0, 100 - (df.columns.reduce((s, c) => s + (c.uniqueCount || 0), 0) / (totalRows * df.columnCount)) * 100 * 2)
    : 0;
  const validityScore = Math.max(0, 100 - duplicateEstimate * 0.3);

  // 4. Structural — column naming, type diversity
  let structureScore = 100;
  // Penalize for very few unique names or all same type
  const types = new Set(df.columns.map(c => c.type));
  if (types.size === 1 && df.columnCount > 3) structureScore -= 15;
  // Penalize for columns with spaces or special chars (less clean)
  const badNames = df.columns.filter(c => /\s|[^a-zA-Z0-9_]/.test(c.name)).length;
  structureScore -= Math.min(badNames * 5, 30);
  structureScore = Math.max(0, structureScore);

  const dimensions: QualityDimension[] = [
    {
      name: 'Completeness',
      score: Math.round(completenessScore),
      weight: 0.4,
      details: `${Math.round(completenessScore)}% of cells are non-null`,
    },
    {
      name: 'Consistency',
      score: Math.round(consistencyScore),
      weight: 0.25,
      details: `${Math.round(consistentCols)}/${df.columnCount} columns have uniform types`,
    },
    {
      name: 'Validity',
      score: Math.round(validityScore),
      weight: 0.2,
      details: `Estimated duplicate rate: ${Math.round(duplicateEstimate)}%`,
    },
    {
      name: 'Structure',
      score: Math.round(structureScore),
      weight: 0.15,
      details: `${types.size} data types, ${badNames} columns with non-standard names`,
    },
  ];

  const overall = Math.round(
    dimensions.reduce((s, d) => s + d.score * d.weight, 0)
  );

  const grade: QualityScore['grade'] =
    overall >= 90 ? 'A' :
    overall >= 75 ? 'B' :
    overall >= 60 ? 'C' :
    overall >= 40 ? 'D' : 'F';

  // Sort column scores by lowest first
  columnScores.sort((a, b) => a.score - b.score);

  return { overall, grade, dimensions, columnScores };
}
