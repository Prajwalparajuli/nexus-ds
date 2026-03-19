// ─── Column Operations ────────────────────────────────────
// Rename, drop, cast type, clone columns with Python code gen

import type { DataFrame, DataColumn } from '@/types/nexus';

export type ColumnOpType = 'rename' | 'drop' | 'cast' | 'clone';
export type CastTarget = 'number' | 'string' | 'category' | 'datetime';

export interface ColumnOpResult {
  operation: ColumnOpType;
  column: string;
  newData: DataFrame;
  pythonCode: string;
  description: string;
}

export function renameColumn(df: DataFrame, oldName: string, newName: string): ColumnOpResult {
  if (df.columns.some(c => c.name === newName)) {
    throw new Error(`Column "${newName}" already exists`);
  }
  const newColumns = df.columns.map(c =>
    c.name === oldName ? { ...c, name: newName } : c
  );
  const newRows = df.rows.map(r => {
    const row = { ...r };
    row[newName] = row[oldName];
    delete row[oldName];
    return row;
  });

  return {
    operation: 'rename',
    column: oldName,
    newData: { ...df, columns: newColumns, rows: newRows },
    pythonCode: `df.rename(columns={'${oldName}': '${newName}'}, inplace=True)`,
    description: `Renamed "${oldName}" → "${newName}"`,
  };
}

export function dropColumn(df: DataFrame, colName: string): ColumnOpResult {
  const newColumns = df.columns.filter(c => c.name !== colName);
  const newRows = df.rows.map(r => {
    const row = { ...r };
    delete row[colName];
    return row;
  });

  return {
    operation: 'drop',
    column: colName,
    newData: {
      ...df,
      columns: newColumns,
      columnCount: newColumns.length,
      rows: newRows,
    },
    pythonCode: `df.drop(columns=['${colName}'], inplace=True)`,
    description: `Dropped column "${colName}"`,
  };
}

export function castColumn(df: DataFrame, colName: string, target: CastTarget): ColumnOpResult {
  const col = df.columns.find(c => c.name === colName);
  if (!col) throw new Error(`Column "${colName}" not found`);

  let newCol: DataColumn;
  const newRows = [...df.rows];

  switch (target) {
    case 'number': {
      newCol = { ...col, type: 'number' };
      for (let i = 0; i < newRows.length; i++) {
        const v = newRows[i][colName];
        newRows[i] = { ...newRows[i], [colName]: typeof v === 'number' ? v : parseFloat(String(v)) || null };
      }
      break;
    }
    case 'string':
    case 'category': {
      newCol = { ...col, type: target };
      for (let i = 0; i < newRows.length; i++) {
        newRows[i] = { ...newRows[i], [colName]: String(newRows[i][colName] ?? '') };
      }
      break;
    }
    case 'datetime': {
      newCol = { ...col, type: 'datetime' };
      break;
    }
    default:
      throw new Error(`Unknown cast target: ${target}`);
  }

  const newColumns = df.columns.map(c => c.name === colName ? newCol : c);

  const codeMap: Record<CastTarget, string> = {
    number: `df['${colName}'] = pd.to_numeric(df['${colName}'], errors='coerce')`,
    string: `df['${colName}'] = df['${colName}'].astype(str)`,
    category: `df['${colName}'] = df['${colName}'].astype('category')`,
    datetime: `df['${colName}'] = pd.to_datetime(df['${colName}'], errors='coerce')`,
  };

  return {
    operation: 'cast',
    column: colName,
    newData: { ...df, columns: newColumns, rows: newRows },
    pythonCode: codeMap[target],
    description: `Cast "${colName}" to ${target}`,
  };
}

export function cloneColumn(df: DataFrame, colName: string): ColumnOpResult {
  const col = df.columns.find(c => c.name === colName);
  if (!col) throw new Error(`Column "${colName}" not found`);

  const newName = `${colName}_copy`;
  const newCol: DataColumn = { ...col, name: newName };
  const newRows = df.rows.map(r => ({ ...r, [newName]: r[colName] }));

  return {
    operation: 'clone',
    column: colName,
    newData: {
      ...df,
      columns: [...df.columns, newCol],
      columnCount: df.columnCount + 1,
      rows: newRows,
    },
    pythonCode: `df['${newName}'] = df['${colName}'].copy()`,
    description: `Cloned "${colName}" as "${newName}"`,
  };
}

export const COLUMN_OPS: { id: ColumnOpType; name: string; icon: string; description: string }[] = [
  { id: 'rename', name: 'Rename', icon: '✏️', description: 'Change column name' },
  { id: 'drop', name: 'Drop', icon: '🗑️', description: 'Remove column from dataset' },
  { id: 'cast', name: 'Cast Type', icon: '🔄', description: 'Change column data type' },
  { id: 'clone', name: 'Clone', icon: '📋', description: 'Duplicate column for safe transforms' },
];
