// ─── Export Validation Service ─────────────────────────────
// Syntax checks on generated Python code, dynamic requirements.txt

import type { DataFrame } from '@/types/nexus';
import type { CleaningStep } from '@/types/nexus';

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  requirementsTxt: string;
  pipelineSummary: PipelineSummary;
}

export interface ValidationError {
  line: number;
  message: string;
  severity: 'error' | 'warning';
  suggestion?: string;
}

export interface ValidationWarning {
  message: string;
  category: 'deprecated' | 'performance' | 'compatibility';
}

export interface PipelineSummary {
  totalSteps: number;
  importsRequired: string[];
  estimatedRuntime: string;
  inputColumns: number;
  outputColumns: number;
}

// Python imports we can detect in generated code
const IMPORT_PATTERNS: { pattern: RegExp; requirement: string; importLine: string }[] = [
  { pattern: /pd\.|pandas/,   requirement: 'pandas>=2.0.0',        importLine: 'import pandas as pd' },
  { pattern: /np\.|numpy/,    requirement: 'numpy>=1.24.0',        importLine: 'import numpy as np' },
  { pattern: /sklearn|StandardScaler|MinMaxScaler|LabelEncoder|train_test_split/, requirement: 'scikit-learn>=1.3.0', importLine: 'from sklearn.preprocessing import *' },
  { pattern: /xgboost|XGB/,   requirement: 'xgboost>=2.0.0',       importLine: 'import xgboost as xgb' },
  { pattern: /lightgbm|LGB/,  requirement: 'lightgbm>=4.0.0',      importLine: 'import lightgbm as lgb' },
  { pattern: /imblearn|SMOTE/, requirement: 'imbalanced-learn>=0.11.0', importLine: 'from imblearn.over_sampling import SMOTE' },
  { pattern: /matplotlib|plt\./, requirement: 'matplotlib>=3.7.0',  importLine: 'import matplotlib.pyplot as plt' },
  { pattern: /seaborn|sns\./,  requirement: 'seaborn>=0.12.0',      importLine: 'import seaborn as sns' },
  { pattern: /scipy|stats\./,  requirement: 'scipy>=1.11.0',        importLine: 'from scipy import stats' },
  { pattern: /geopandas|gpd/,  requirement: 'geopandas>=0.14.0',    importLine: 'import geopandas as gpd' },
];

// Basic Python syntax checks
const SYNTAX_CHECKS: { pattern: RegExp; message: string; suggestion: string }[] = [
  {
    pattern: /\bprint\s*\(/,
    message: 'print() statement detected — may produce unwanted output in production',
    suggestion: 'Use logging instead of print for production code',
  },
  {
    pattern: /inplace\s*=\s*True/,
    message: 'inplace=True usage detected — deprecated in newer pandas versions',
    suggestion: 'Assign result to variable instead: df = df.method()',
  },
  {
    pattern: /\.apply\(lambda/,
    message: 'Lambda with .apply() may be slow on large datasets',
    suggestion: 'Consider vectorized operations for better performance',
  },
  {
    pattern: /\bexec\s*\(|\beval\s*\(/,
    message: 'exec()/eval() usage detected — security risk',
    suggestion: 'Avoid dynamic code execution',
  },
];

export function validatePipeline(
  code: string,
  cleaningSteps: CleaningStep[],
  df: DataFrame
): ValidationResult {
  const lines = code.split('\n');
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  // 1. Check for basic syntax issues
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) return;

    // Check unclosed brackets/parens (simple heuristic)
    const openParens = (trimmed.match(/\(/g) || []).length;
    const closeParens = (trimmed.match(/\)/g) || []).length;
    const openBrackets = (trimmed.match(/\[/g) || []).length;
    const closeBrackets = (trimmed.match(/\]/g) || []).length;

    if (openParens !== closeParens && !trimmed.endsWith('\\')) {
      errors.push({
        line: idx + 1,
        message: `Mismatched parentheses on line ${idx + 1}`,
        severity: 'error',
        suggestion: 'Check for unclosed function calls',
      });
    }

    if (openBrackets !== closeBrackets && !trimmed.endsWith('\\')) {
      errors.push({
        line: idx + 1,
        message: `Mismatched brackets on line ${idx + 1}`,
        severity: 'error',
        suggestion: 'Check for unclosed list/dict literals',
      });
    }

    // Apply syntax checks
    for (const check of SYNTAX_CHECKS) {
      if (check.pattern.test(trimmed)) {
        warnings.push({
          message: `Line ${idx + 1}: ${check.message}`,
          category: check.pattern.source.includes('inplace') ? 'deprecated' : 'performance',
        });
      }
    }
  });

  // 2. Check for undefined column references
  const columnNames = new Set(df.columns.map(c => c.name));
  const colRefPattern = /df\[['"]([^'"]+)['"]\]/g;
  let match;
  while ((match = colRefPattern.exec(code)) !== null) {
    if (!columnNames.has(match[1])) {
      // It might be a newly created column, so just warn
      const lineNum = code.substring(0, match.index).split('\n').length;
      // Only warn if it's used on the right side of assignment
      const lineContent = lines[lineNum - 1] || '';
      if (!lineContent.trim().startsWith(`df['${match[1]}']`) && !lineContent.trim().startsWith(`df["${match[1]}"]`)) {
        errors.push({
          line: lineNum,
          message: `Column "${match[1]}" not found in original dataset`,
          severity: 'warning',
          suggestion: 'Ensure this column is created before it is referenced',
        });
      }
    }
  }

  // 3. Detect required imports and generate requirements.txt
  const detectedImports = new Set<string>();
  const detectedReqs = new Set<string>();

  // Always include pandas and numpy
  detectedImports.add('import pandas as pd');
  detectedReqs.add('pandas>=2.0.0');
  detectedImports.add('import numpy as np');
  detectedReqs.add('numpy>=1.24.0');

  for (const { pattern, requirement, importLine } of IMPORT_PATTERNS) {
    if (pattern.test(code)) {
      detectedReqs.add(requirement);
      detectedImports.add(importLine);
    }
  }

  const requirementsTxt = Array.from(detectedReqs).sort().join('\n');

  // 4. Build pipeline summary
  const pipelineSummary: PipelineSummary = {
    totalSteps: cleaningSteps.length,
    importsRequired: Array.from(detectedImports),
    estimatedRuntime: estimateRuntime(df.rowCount, cleaningSteps.length),
    inputColumns: df.columnCount,
    outputColumns: df.columnCount, // simplified
  };

  return {
    isValid: errors.filter(e => e.severity === 'error').length === 0,
    errors,
    warnings,
    requirementsTxt,
    pipelineSummary,
  };
}

function estimateRuntime(rows: number, steps: number): string {
  const baseMs = rows * 0.01 * steps;
  if (baseMs < 1000) return '< 1 second';
  if (baseMs < 10000) return '~' + Math.ceil(baseMs / 1000) + ' seconds';
  if (baseMs < 60000) return '~' + Math.ceil(baseMs / 60000) + ' minute(s)';
  return '~' + Math.ceil(baseMs / 60000) + ' minutes';
}

export function generateFullPipeline(
  cleaningSteps: CleaningStep[],
  additionalCode: string[] = []
): string {
  const lines: string[] = [
    '#!/usr/bin/env python3',
    '"""',
    'Nexus DS — Auto-Generated Data Pipeline',
    `Generated: ${new Date().toISOString()}`,
    `Steps: ${cleaningSteps.length}`,
    '"""',
    '',
    'import pandas as pd',
    'import numpy as np',
    '',
    '# ─── Load Data ─────────────────────────────────────────',
    "df = pd.read_csv('input.csv')",
    `print(f"Loaded {{len(df)}} rows, {{len(df.columns)}} columns")`,
    '',
    '# ─── Cleaning Pipeline ─────────────────────────────────',
  ];

  cleaningSteps.forEach((step, i) => {
    lines.push(`# Step ${i + 1}: ${step.description}`);
    lines.push(step.code);
    lines.push('');
  });

  if (additionalCode.length > 0) {
    lines.push('# ─── Additional Transformations ────────────────────────');
    additionalCode.forEach(code => {
      lines.push(code);
      lines.push('');
    });
  }

  lines.push('# ─── Export ───────────────────────────────────────────');
  lines.push("df.to_csv('cleaned_data.csv', index=False)");
  lines.push(`print(f"Exported {{len(df)}} rows, {{len(df.columns)}} columns to cleaned_data.csv")`);
  lines.push('');

  return lines.join('\n');
}
