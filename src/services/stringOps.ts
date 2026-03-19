// ─── String / Regex Operations ────────────────────────────
// Extract, replace, split, trim, case conversion for text columns

import type { DataFrame, DataColumn } from '@/types/nexus';

export type StringOpType = 'extract' | 'replace' | 'split' | 'trim' | 'case';
export type CaseType = 'upper' | 'lower' | 'title';

export interface StringOpResult {
  operation: StringOpType;
  column: string;
  newData: DataFrame;
  pythonCode: string;
  description: string;
}

function getStrValues(df: DataFrame, col: string): string[] {
  return df.rows.map(r => String(r[col] ?? ''));
}

export function extractPattern(
  df: DataFrame, column: string, pattern: string, newColName?: string
): StringOpResult {
  const regex = new RegExp(pattern);
  const name = newColName || `${column}_extracted`;
  const values = getStrValues(df, column);
  const extracted = values.map(v => {
    const match = v.match(regex);
    return match ? (match[1] || match[0]) : null;
  });

  const newCol: DataColumn = {
    name,
    type: 'string',
    nullable: true,
    uniqueCount: new Set(extracted.filter(Boolean)).size,
    nullCount: extracted.filter(v => v === null).length,
    sampleValues: extracted.filter(Boolean).slice(0, 5),
  };
  const newRows = df.rows.map((r, i) => ({ ...r, [name]: extracted[i] }));

  return {
    operation: 'extract',
    column,
    newData: { ...df, columns: [...df.columns, newCol], columnCount: df.columnCount + 1, rows: newRows },
    pythonCode: `df['${name}'] = df['${column}'].str.extract(r'${pattern}')`,
    description: `Extracted pattern "${pattern}" from "${column}" → "${name}"`,
  };
}

export function replaceInColumn(
  df: DataFrame, column: string, find: string, replacement: string, useRegex = false
): StringOpResult {
  const values = getStrValues(df, column);
  const replaced = useRegex
    ? values.map(v => v.replace(new RegExp(find, 'g'), replacement))
    : values.map(v => v.split(find).join(replacement));

  const newRows = df.rows.map((r, i) => ({ ...r, [column]: replaced[i] }));
  const newColumns = df.columns.map(c => c.name === column ? { ...c, uniqueCount: new Set(replaced).size } : c);

  return {
    operation: 'replace',
    column,
    newData: { ...df, columns: newColumns, rows: newRows },
    pythonCode: useRegex
      ? `df['${column}'] = df['${column}'].str.replace(r'${find}', '${replacement}', regex=True)`
      : `df['${column}'] = df['${column}'].str.replace('${find}', '${replacement}')`,
    description: `Replaced "${find}" with "${replacement}" in "${column}"`,
  };
}

export function splitColumn(
  df: DataFrame, column: string, delimiter: string, maxSplits = 2
): StringOpResult {
  const values = getStrValues(df, column);
  const split = values.map(v => v.split(delimiter));
  const actualMax = Math.min(maxSplits, Math.max(...split.map(s => s.length)));

  const newCols: DataColumn[] = [];
  for (let i = 0; i < actualMax; i++) {
    newCols.push({
      name: `${column}_part${i + 1}`,
      type: 'string',
      nullable: true,
      uniqueCount: new Set(split.map(s => s[i] || '')).size,
      nullCount: split.filter(s => !s[i]).length,
      sampleValues: split.map(s => s[i] || '').slice(0, 5),
    });
  }

  const newRows = df.rows.map((r, i) => {
    const row = { ...r };
    for (let j = 0; j < actualMax; j++) {
      row[`${column}_part${j + 1}`] = split[i]?.[j] || null;
    }
    return row;
  });

  return {
    operation: 'split',
    column,
    newData: { ...df, columns: [...df.columns, ...newCols], columnCount: df.columnCount + newCols.length, rows: newRows },
    pythonCode: `df[${JSON.stringify(newCols.map(c => c.name))}] = df['${column}'].str.split('${delimiter}', n=${actualMax - 1}, expand=True)`,
    description: `Split "${column}" by "${delimiter}" into ${actualMax} parts`,
  };
}

export function trimColumn(df: DataFrame, column: string): StringOpResult {
  const newRows = df.rows.map(r => ({
    ...r,
    [column]: typeof r[column] === 'string' ? r[column].trim() : r[column],
  }));

  return {
    operation: 'trim',
    column,
    newData: { ...df, rows: newRows },
    pythonCode: `df['${column}'] = df['${column}'].str.strip()`,
    description: `Trimmed whitespace from "${column}"`,
  };
}

export function convertCase(df: DataFrame, column: string, caseType: CaseType): StringOpResult {
  const newRows = df.rows.map(r => {
    const v = String(r[column] ?? '');
    let converted: string;
    switch (caseType) {
      case 'upper': converted = v.toUpperCase(); break;
      case 'lower': converted = v.toLowerCase(); break;
      case 'title': converted = v.replace(/\b\w/g, c => c.toUpperCase()); break;
    }
    return { ...r, [column]: converted };
  });

  const codeMap = { upper: 'str.upper()', lower: 'str.lower()', title: 'str.title()' };

  return {
    operation: 'case',
    column,
    newData: { ...df, rows: newRows },
    pythonCode: `df['${column}'] = df['${column}'].${codeMap[caseType]}`,
    description: `Converted "${column}" to ${caseType}case`,
  };
}

export const STRING_OPS: { id: StringOpType; name: string; description: string }[] = [
  { id: 'extract', name: 'Extract Pattern', description: 'Regex capture group → new column' },
  { id: 'replace', name: 'Find & Replace', description: 'Replace text/regex in column' },
  { id: 'split', name: 'Split Column', description: 'Split by delimiter into multiple columns' },
  { id: 'trim', name: 'Strip/Trim', description: 'Remove leading/trailing whitespace' },
  { id: 'case', name: 'Case Conversion', description: 'UPPER / lower / Title Case' },
];
