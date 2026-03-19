// ─── Train/Test Split Planner ─────────────────────────────
// Class distribution analysis + train_test_split code generation

import type { DataFrame } from '@/types/nexus';

export interface ClassDistribution {
  value: string;
  count: number;
  percentage: number;
}

export interface SplitRecommendation {
  testSize: number;
  stratify: boolean;
  reasoning: string;
  pythonCode: string;
  classDistribution: ClassDistribution[];
  imbalanceRatio: number;   // ratio of majority / minority class
  warnings: string[];
}

export function analyzeForSplit(
  df: DataFrame,
  targetColumn: string
): SplitRecommendation {
  if (!df.rows.length) throw new Error('DataFrame is empty');
  const col = df.columns.find(c => c.name === targetColumn);
  if (!col) throw new Error(`Column "${targetColumn}" not found`);

  // Calculate class distribution
  const counts = new Map<string, number>();
  for (const row of df.rows) {
    const val = String(row[targetColumn] ?? 'null');
    counts.set(val, (counts.get(val) || 0) + 1);
  }

  const total = df.rows.length;
  const distribution: ClassDistribution[] = Array.from(counts.entries())
    .map(([value, count]) => ({ value, count, percentage: (count / total) * 100 }))
    .sort((a, b) => b.count - a.count);

  const maxCount = distribution[0]?.count ?? 1;
  const minCount = distribution[distribution.length - 1]?.count ?? 1;
  const imbalanceRatio = maxCount / Math.max(1, minCount);

  // Determine recommendations
  const isClassification = col.type === 'category' || col.type === 'string' || distribution.length <= 20;
  const shouldStratify = isClassification && distribution.length >= 2;
  
  let testSize = 0.2;  // default 80/20
  const warnings: string[] = [];

  if (total < 100) {
    testSize = 0.3;
    warnings.push('Small dataset — using 70/30 split for more test data');
  } else if (total < 500) {
    testSize = 0.25;
  } else if (total > 50000) {
    testSize = 0.15;
    warnings.push('Large dataset — 15% test is sufficient');
  }

  if (imbalanceRatio > 10) {
    warnings.push(`Severe class imbalance (${imbalanceRatio.toFixed(1)}:1). Consider SMOTE or class_weight='balanced'.`);
  } else if (imbalanceRatio > 3) {
    warnings.push(`Moderate imbalance (${imbalanceRatio.toFixed(1)}:1). Stratified split is recommended.`);
  }

  const reasoning = [
    `Dataset has ${total.toLocaleString()} rows with ${distribution.length} unique target values.`,
    shouldStratify ? 'Stratified split recommended to preserve class proportions.' : 'Random split is fine for this target.',
    `Recommended split: ${((1 - testSize) * 100).toFixed(0)}% train / ${(testSize * 100).toFixed(0)}% test.`,
  ].join(' ');

  const stratifyArg = shouldStratify ? `, stratify=df['${targetColumn}']` : '';
  const pythonCode = `from sklearn.model_selection import train_test_split

X = df.drop(columns=['${targetColumn}'])
y = df['${targetColumn}']

X_train, X_test, y_train, y_test = train_test_split(
    X, y,
    test_size=${testSize},
    random_state=42${stratifyArg}
)

print(f"Train: {X_train.shape}, Test: {X_test.shape}")`;

  return {
    testSize,
    stratify: shouldStratify,
    reasoning,
    pythonCode,
    classDistribution: distribution,
    imbalanceRatio,
    warnings,
  };
}
