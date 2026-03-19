// ─── Join Service ─────────────────────────────────────────
// Merge two DataFrames by key columns with 4 join types

import type { DataFrame, DataColumn, DataRow } from '@/types/nexus';

export type JoinType = 'inner' | 'left' | 'right' | 'outer';

export interface JoinConfig {
  leftKey: string;
  rightKey: string;
  joinType: JoinType;
  suffixLeft: string;
  suffixRight: string;
}

export interface JoinPreview {
  rows: DataRow[];
  columns: DataColumn[];
  rowCount: number;
  columnCount: number;
  matchedRows: number;
  unmatchedLeft: number;
  unmatchedRight: number;
}

// ─── Core Join Logic ──────────────────────────────────────

export function mergeDataFrames(
  left: DataFrame,
  right: DataFrame,
  config: JoinConfig
): DataFrame {
  const { leftKey, rightKey, joinType, suffixLeft, suffixRight } = config;

  // Build index on right table for fast lookup
  const rightIndex = new Map<string, DataRow[]>();
  for (const row of right.rows) {
    const key = String(row[rightKey] ?? '');
    if (!rightIndex.has(key)) rightIndex.set(key, []);
    rightIndex.get(key)!.push(row);
  }

  // Resolve duplicate column names
  const leftColNames = new Set(left.columns.map(c => c.name));
  const rightColNames = new Set(right.columns.map(c => c.name));
  const overlap = new Set([...leftColNames].filter(n => rightColNames.has(n) && n !== leftKey));

  function resolveColName(name: string, side: 'left' | 'right'): string {
    if (overlap.has(name)) {
      return name + (side === 'left' ? suffixLeft : suffixRight);
    }
    // If the right key has same name as left key, don't duplicate
    if (side === 'right' && name === rightKey && leftKey !== rightKey) return name;
    if (side === 'right' && name === rightKey && leftKey === rightKey) return name + suffixRight;
    return name;
  }

  // Build merged columns
  const mergedColumns: DataColumn[] = [];
  for (const col of left.columns) {
    mergedColumns.push({ ...col, name: resolveColName(col.name, 'left') });
  }
  for (const col of right.columns) {
    if (col.name === rightKey && leftKey === rightKey) continue; // skip duplicate key
    if (col.name === rightKey && leftKey !== rightKey) {
      // skip — already have a key column from left
      continue;
    }
    mergedColumns.push({ ...col, name: resolveColName(col.name, 'right') });
  }

  // Build merged rows
  const mergedRows: DataRow[] = [];
  const matchedRightKeys = new Set<string>();

  for (const leftRow of left.rows) {
    const key = String(leftRow[leftKey] ?? '');
    const rightMatches = rightIndex.get(key);

    if (rightMatches && rightMatches.length > 0) {
      matchedRightKeys.add(key);
      for (const rightRow of rightMatches) {
        const merged: DataRow = {};
        // Left columns
        for (const col of left.columns) {
          merged[resolveColName(col.name, 'left')] = leftRow[col.name];
        }
        // Right columns (skip key)
        for (const col of right.columns) {
          if (col.name === rightKey && leftKey === rightKey) continue;
          if (col.name === rightKey) continue;
          merged[resolveColName(col.name, 'right')] = rightRow[col.name];
        }
        mergedRows.push(merged);
      }
    } else if (joinType === 'left' || joinType === 'outer') {
      const merged: DataRow = {};
      for (const col of left.columns) {
        merged[resolveColName(col.name, 'left')] = leftRow[col.name];
      }
      for (const col of right.columns) {
        if (col.name === rightKey && leftKey === rightKey) continue;
        if (col.name === rightKey) continue;
        merged[resolveColName(col.name, 'right')] = null;
      }
      mergedRows.push(merged);
    }
  }

  // For right/outer: add unmatched right rows
  if (joinType === 'right' || joinType === 'outer') {
    for (const rightRow of right.rows) {
      const key = String(rightRow[rightKey] ?? '');
      if (!matchedRightKeys.has(key)) {
        const merged: DataRow = {};
        for (const col of left.columns) {
          merged[resolveColName(col.name, 'left')] = col.name === leftKey ? rightRow[rightKey] : null;
        }
        for (const col of right.columns) {
          if (col.name === rightKey && leftKey === rightKey) continue;
          if (col.name === rightKey) continue;
          merged[resolveColName(col.name, 'right')] = rightRow[col.name];
        }
        mergedRows.push(merged);
      }
    }
  }

  // Update column stats
  const finalColumns = mergedColumns.map(col => ({
    ...col,
    uniqueCount: new Set(mergedRows.map(r => r[col.name])).size,
    nullCount: mergedRows.filter(r => r[col.name] === null || r[col.name] === undefined).length,
    sampleValues: mergedRows.slice(0, 5).map(r => r[col.name]),
  }));

  return {
    columns: finalColumns,
    rows: mergedRows,
    rowCount: mergedRows.length,
    columnCount: finalColumns.length,
  };
}

// ─── Preview ──────────────────────────────────────────────

export function previewJoin(
  left: DataFrame,
  right: DataFrame,
  config: JoinConfig,
  limit = 10
): JoinPreview {
  const result = mergeDataFrames(left, right, config);

  // Calculate match stats
  const leftKeys = new Set(left.rows.map(r => String(r[config.leftKey] ?? '')));
  const rightKeys = new Set(right.rows.map(r => String(r[config.rightKey] ?? '')));
  const matched = [...leftKeys].filter(k => rightKeys.has(k)).length;

  return {
    rows: result.rows.slice(0, limit),
    columns: result.columns,
    rowCount: result.rowCount,
    columnCount: result.columnCount,
    matchedRows: matched,
    unmatchedLeft: leftKeys.size - matched,
    unmatchedRight: rightKeys.size - matched,
  };
}

// ─── Auto-detect Key Columns ──────────────────────────────

export function suggestJoinKeys(
  left: DataFrame,
  right: DataFrame
): { leftKey: string; rightKey: string; confidence: number }[] {
  const suggestions: { leftKey: string; rightKey: string; confidence: number }[] = [];

  for (const lCol of left.columns) {
    for (const rCol of right.columns) {
      let confidence = 0;

      // Exact name match
      if (lCol.name === rCol.name) confidence += 0.5;

      // Fuzzy name match (contains id, key, code)
      const lLower = lCol.name.toLowerCase();
      const rLower = rCol.name.toLowerCase();
      if (lLower.includes('id') && rLower.includes('id')) confidence += 0.3;
      if (lLower.includes('key') && rLower.includes('key')) confidence += 0.3;
      if (lLower.replace(/_/g, '') === rLower.replace(/_/g, '')) confidence += 0.4;

      // Same type
      if (lCol.type === rCol.type) confidence += 0.2;

      // High cardinality (likely key columns)
      if (lCol.uniqueCount > left.rowCount * 0.5 && rCol.uniqueCount > right.rowCount * 0.5) {
        confidence += 0.2;
      }

      if (confidence > 0.3) {
        suggestions.push({ leftKey: lCol.name, rightKey: rCol.name, confidence: Math.min(1, confidence) });
      }
    }
  }

  return suggestions.sort((a, b) => b.confidence - a.confidence).slice(0, 5);
}

// ─── Code Generation ──────────────────────────────────────

export function generateJoinCode(config: JoinConfig): string {
  return `# Merge datasets
df_merged = pd.merge(
    df_left,
    df_right,
    left_on='${config.leftKey}',
    right_on='${config.rightKey}',
    how='${config.joinType}',
    suffixes=('${config.suffixLeft}', '${config.suffixRight}')
)
print(f"Merged: {df_merged.shape[0]} rows × {df_merged.shape[1]} cols")`;
}
