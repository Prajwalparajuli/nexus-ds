import type { 
  DataFrame, 
  DataColumn, 
  DataRow, 
  DataIssue, 
  EDAChart,
  FeatureEngineeringOp,
  ModelRecommendation,
  CodeExecutionResult,
  CategoricalStats,
  NumericStats
} from '@/types/nexus';

// ─── Statistical Computation Engine ───────────────────────────────
// Comprehensive stats inspired by ydata-profiling / pandas describe()

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** Quick statistics from a pre-sorted numeric array */
export function quickStats(sorted: number[]): {
  min: number; max: number; mean: number; median: number; std: number;
  q1: number; q3: number; iqr: number; p5: number; p95: number;
} {
  const n = sorted.length;
  if (n === 0) return { min: 0, max: 0, mean: 0, median: 0, std: 0, q1: 0, q3: 0, iqr: 0, p5: 0, p95: 0 };
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = percentile(sorted, 50);
  const q1 = percentile(sorted, 25);
  const q3 = percentile(sorted, 75);
  const iqr = q3 - q1;
  const p5 = percentile(sorted, 5);
  const p95 = percentile(sorted, 95);
  const variance = sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / (n > 1 ? n - 1 : 1);
  const std = Math.sqrt(variance);
  return { min, max, mean, median, std, q1, q3, iqr, p5, p95 };
}

/** Compute full NumericStats for a column from actual row data */
function computeNumericStats(values: number[]): NumericStats {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const qs = quickStats(sorted);

  // Skewness (Fisher's)
  let skewness = 0;
  if (n > 2 && qs.std > 0) {
    const m3 = sorted.reduce((s, v) => s + ((v - qs.mean) / qs.std) ** 3, 0) / n;
    skewness = m3;
  }

  // Excess kurtosis
  let kurtosis = 0;
  if (n > 3 && qs.std > 0) {
    const m4 = sorted.reduce((s, v) => s + ((v - qs.mean) / qs.std) ** 4, 0) / n;
    kurtosis = m4 - 3; // excess kurtosis
  }

  // Outliers (1.5 * IQR rule)
  const lo = qs.q1 - 1.5 * qs.iqr;
  const hi = qs.q3 + 1.5 * qs.iqr;
  const outliers = sorted.filter(v => v < lo || v > hi);

  const zeroCount = values.filter(v => v === 0).length;
  const negativeCount = values.filter(v => v < 0).length;
  const distinctPct = n > 0 ? (new Set(values).size / n) * 100 : 0;
  const cv = qs.mean !== 0 ? (qs.std / Math.abs(qs.mean)) * 100 : 0;

  return {
    min: qs.min, max: qs.max, mean: qs.mean, median: qs.median, std: qs.std,
    skewness: parseFloat(skewness.toFixed(4)),
    kurtosis: parseFloat(kurtosis.toFixed(4)),
    outliers: outliers.slice(0, 20), // cap outlier list
    p5: qs.p5, p25: qs.q1, p75: qs.q3, p95: qs.p95,
    iqr: qs.iqr,
    cv: parseFloat(cv.toFixed(2)),
    zeroCount,
    negativeCount,
    distinctPct: parseFloat(distinctPct.toFixed(1)),
  };
}

/** Compute CategoricalStats for a column */
function computeCategoricalStats(values: unknown[]): CategoricalStats {
  const freq = new Map<string, number>();
  values.forEach(v => {
    const key = String(v ?? '(null)');
    freq.set(key, (freq.get(key) || 0) + 1);
  });
  const topValues = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([value, count]) => ({ value, count }));
  return { topValues, cardinality: freq.size };
}

/** Compute stats for ALL columns from actual row data */
export function computeAllColumnStats(data: DataFrame): DataFrame {
  const updatedColumns = data.columns.map(col => {
    const values = data.rows.map(r => r[col.name]);
    const nonNull = values.filter(v => v != null);
    const nullCount = values.length - nonNull.length;
    const uniqueCount = new Set(nonNull.map(String)).size;

    if (col.type === 'number') {
      const nums = nonNull.filter(v => typeof v === 'number') as number[];
      return {
        ...col,
        nullCount,
        uniqueCount,
        sampleValues: nonNull.slice(0, 5),
        stats: nums.length > 0 ? computeNumericStats(nums) : undefined,
      };
    } else if (col.type === 'category' || col.type === 'string') {
      return {
        ...col,
        nullCount,
        uniqueCount,
        sampleValues: nonNull.slice(0, 5),
        stats: computeCategoricalStats(nonNull),
      };
    }
    return { ...col, nullCount, uniqueCount, sampleValues: nonNull.slice(0, 5) };
  });

  return { ...data, columns: updatedColumns };
}


export function generateSampleData(type: 'sales' | 'customer' | 'sensor' = 'sales'): DataFrame {
  const datasets = {
    sales: generateSalesData(),
    customer: generateCustomerData(),
    sensor: generateSensorData(),
  };
  return datasets[type];
}

function generateSalesData(): DataFrame {
  const columns: DataColumn[] = [
    {
      name: 'transaction_id',
      type: 'string',
      nullable: false,
      uniqueCount: 1000,
      nullCount: 0,
      sampleValues: ['TXN-001', 'TXN-002', 'TXN-003'],
    },
    {
      name: 'date',
      type: 'datetime',
      nullable: false,
      uniqueCount: 365,
      nullCount: 0,
      sampleValues: ['2024-01-01', '2024-01-02', '2024-01-03'],
    },
    {
      name: 'product_category',
      type: 'category',
      nullable: false,
      uniqueCount: 5,
      nullCount: 0,
      sampleValues: ['Electronics', 'Clothing', 'Food', 'Books', 'Home'],
    },
    {
      name: 'revenue',
      type: 'number',
      nullable: false,
      uniqueCount: 800,
      nullCount: 0,
      sampleValues: [150.5, 299.99, 45.0],
    },
    {
      name: 'quantity',
      type: 'number',
      nullable: false,
      uniqueCount: 50,
      nullCount: 0,
      sampleValues: [1, 2, 5],
    },
    {
      name: 'customer_satisfaction',
      type: 'number',
      nullable: true,
      uniqueCount: 5,
      nullCount: 150,
      sampleValues: [3, 4, 5, null, 4],
    },
    {
      name: 'region',
      type: 'category',
      nullable: false,
      uniqueCount: 4,
      nullCount: 0,
      sampleValues: ['North', 'South', 'East', 'West'],
    },
  ];

  const rows: DataRow[] = Array.from({ length: 1000 }, (_, i) => ({
    transaction_id: `TXN-${String(i + 1).padStart(4, '0')}`,
    date: new Date(2024, 0, 1 + Math.floor(i / 3)).toISOString().split('T')[0],
    product_category: ['Electronics', 'Clothing', 'Food', 'Books', 'Home'][Math.floor(Math.random() * 5)],
    revenue: Math.random() > 0.95 
      ? 2000 + Math.random() * 500 
      : 50 + Math.random() * 400,
    quantity: Math.random() > 0.98 
      ? 80 + Math.floor(Math.random() * 20) 
      : 1 + Math.floor(Math.random() * 20),
    customer_satisfaction: Math.random() > 0.85 
      ? null 
      : 1 + Math.floor(Math.random() * 5),
    region: ['North', 'South', 'East', 'West'][Math.floor(Math.random() * 4)],
  }));

  return computeAllColumnStats({
    columns,
    rows,
    rowCount: 1000,
    columnCount: 7,
  });
}

function generateCustomerData(): DataFrame {
  const columns: DataColumn[] = [
    {
      name: 'customer_id',
      type: 'string',
      nullable: false,
      uniqueCount: 500,
      nullCount: 0,
      sampleValues: ['CUST-001', 'CUST-002'],
    },
    {
      name: 'age',
      type: 'number',
      nullable: false,
      uniqueCount: 60,
      nullCount: 0,
      sampleValues: [25, 34, 45],
    },
    {
      name: 'annual_income',
      type: 'number',
      nullable: false,
      uniqueCount: 450,
      nullCount: 0,
      sampleValues: [45000, 72000, 95000],
    },
    {
      name: 'purchase_history',
      type: 'number',
      nullable: true,
      uniqueCount: 100,
      nullCount: 50,
      sampleValues: [5, 12, null, 8],
    },
    {
      name: 'churned',
      type: 'boolean',
      nullable: false,
      uniqueCount: 2,
      nullCount: 0,
      sampleValues: [true, false],
    },
  ];

  const rows: DataRow[] = Array.from({ length: 500 }, (_, i) => ({
    customer_id: `CUST-${String(i + 1).padStart(4, '0')}`,
    age: 18 + Math.floor(Math.random() * 62),
    annual_income: Math.random() > 0.97 
      ? 200000 + Math.floor(Math.random() * 50000) 
      : 30000 + Math.floor(Math.random() * 90000),
    purchase_history: Math.random() > 0.9 
      ? null 
      : Math.floor(Math.random() * 50),
    churned: Math.random() > 0.7,
  }));

  return computeAllColumnStats({
    columns,
    rows,
    rowCount: 500,
    columnCount: 5,
  });
}

function generateSensorData(): DataFrame {
  const columns: DataColumn[] = [
    {
      name: 'timestamp',
      type: 'datetime',
      nullable: false,
      uniqueCount: 10000,
      nullCount: 0,
      sampleValues: ['2024-01-01 00:00:00', '2024-01-01 00:01:00'],
    },
    {
      name: 'temperature',
      type: 'number',
      nullable: false,
      uniqueCount: 500,
      nullCount: 0,
      sampleValues: [22.5, 23.1, 21.8],
    },
    {
      name: 'humidity',
      type: 'number',
      nullable: false,
      uniqueCount: 400,
      nullCount: 0,
      sampleValues: [45, 52, 48],
    },
    {
      name: 'pressure',
      type: 'number',
      nullable: true,
      uniqueCount: 800,
      nullCount: 200,
      sampleValues: [1013, 1015, null],
    },
    {
      name: 'sensor_status',
      type: 'category',
      nullable: false,
      uniqueCount: 3,
      nullCount: 0,
      sampleValues: ['normal', 'warning', 'critical'],
    },
  ];

  const rows: DataRow[] = Array.from({ length: 10000 }, (_, i) => ({
    timestamp: new Date(2024, 0, 1, 0, i).toISOString(),
    temperature: 20 + Math.random() * 15 + (Math.random() > 0.99 ? 15 : 0),
    humidity: 40 + Math.random() * 40 + (Math.random() > 0.99 ? 15 : 0),
    pressure: Math.random() > 0.98 ? null : 1000 + Math.random() * 30,
    sensor_status: Math.random() > 0.97 ? 'critical' : Math.random() > 0.88 ? 'warning' : 'normal',
  }));

  return computeAllColumnStats({
    columns,
    rows,
    rowCount: 10000,
    columnCount: 5,
  });
}

// Analyze data for issues
export function analyzeDataIssues(data: DataFrame): DataIssue[] {
  const issues: DataIssue[] = [];

  data.columns.forEach((col) => {
    // Check for missing values
    if (col.nullCount > 0) {
      issues.push({
        id: `issue-${col.name}-missing`,
        column: col.name,
        type: 'missing',
        severity: col.nullCount / data.rowCount > 0.2 ? 'high' : 'medium',
        description: `${col.nullCount} missing values (${((col.nullCount / data.rowCount) * 100).toFixed(1)}%)`,
        affectedRows: col.nullCount,
        suggestedFix: `df['${col.name}'].fillna(df['${col.name}'].median() if numeric else df['${col.name}'].mode()[0])`,
      });
    }

    // Check for outliers in numeric columns
    if (col.type === 'number' && col.stats && 'outliers' in col.stats) {
      const outlierCount = col.stats.outliers.length;
      if (outlierCount > 0) {
        issues.push({
          id: `issue-${col.name}-outliers`,
          column: col.name,
          type: 'outlier',
          severity: outlierCount > 10 ? 'high' : 'medium',
          description: `${outlierCount} outliers detected using IQR method`,
          affectedRows: outlierCount,
          suggestedFix: `# Cap outliers at 1.5*IQR\nq1 = df['${col.name}'].quantile(0.25)\nq3 = df['${col.name}'].quantile(0.75)\niqr = q3 - q1\ndf['${col.name}'] = df['${col.name}'].clip(q1 - 1.5*iqr, q3 + 1.5*iqr)`,
        });
      }
    }

    // Check for duplicates (simplified)
    if (col.uniqueCount < data.rowCount * 0.5 && col.type === 'string') {
      issues.push({
        id: `issue-${col.name}-duplicates`,
        column: col.name,
        type: 'duplicate',
        severity: 'low',
        description: `High duplication rate: ${((1 - col.uniqueCount / data.rowCount) * 100).toFixed(1)}%`,
        affectedRows: data.rowCount - col.uniqueCount,
      });
    }
  });

  return issues;
}

// Generate cleaning code
export function generateCleaningCode(issue: DataIssue): string {
  const templates: Record<string, string> = {
    missing: `# Handle missing values in ${issue.column}
if df['${issue.column}'].dtype in ['int64', 'float64']:
    df['${issue.column}'].fillna(df['${issue.column}'].median(), inplace=True)
else:
    df['${issue.column}'].fillna(df['${issue.column}'].mode()[0], inplace=True)`,

    outlier: `# Cap outliers in ${issue.column} using IQR method
q1 = df['${issue.column}'].quantile(0.25)
q3 = df['${issue.column}'].quantile(0.75)
iqr = q3 - q1
lower_bound = q1 - 1.5 * iqr
upper_bound = q3 + 1.5 * iqr
df['${issue.column}'] = df['${issue.column}'].clip(lower_bound, upper_bound)`,

    duplicate: `# Remove duplicate rows based on ${issue.column}
df.drop_duplicates(subset=['${issue.column}'], keep='first', inplace=True)`,

    inconsistent: `# Standardize values in ${issue.column}
df['${issue.column}'] = df['${issue.column}'].str.lower().str.strip()`,

    type_mismatch: `# Convert ${issue.column} to appropriate type
df['${issue.column}'] = pd.to_numeric(df['${issue.column}'], errors='coerce')`,
  };

  return templates[issue.type] || `# Handle ${issue.type} in ${issue.column}`;
}

// ─── Advanced Imputation Code Generation ──────────────────
export type ImputationMethod = 'mean' | 'median' | 'mode' | 'knn' | 'interpolate' | 'ffill' | 'bfill' | 'domain_aware';

export function generateImputationCode(
  column: string,
  method: ImputationMethod,
  params: { neighbors?: number; columnType?: string } = {}
): string {
  const templates: Record<ImputationMethod, string> = {
    mean: `# Mean imputation for ${column}
df['${column}'].fillna(df['${column}'].mean(), inplace=True)`,

    median: `# Median imputation for ${column}
df['${column}'].fillna(df['${column}'].median(), inplace=True)`,

    mode: `# Mode imputation for ${column}
df['${column}'].fillna(df['${column}'].mode()[0], inplace=True)`,

    knn: `# KNN imputation for ${column}
from sklearn.impute import KNNImputer
imputer = KNNImputer(n_neighbors=${params.neighbors || 5})
df[['${column}']] = imputer.fit_transform(df[['${column}']])`,

    interpolate: `# Linear interpolation for ${column}
df['${column}'] = df['${column}'].interpolate(method='linear')
df['${column}'] = df['${column}'].bfill()  # fill remaining edges`,

    ffill: `# Forward fill for ${column}
df['${column}'] = df['${column}'].ffill()`,

    bfill: `# Backward fill for ${column}
df['${column}'] = df['${column}'].bfill()`,

    domain_aware: getDomainAwareCode(column, params.columnType),
  };

  return templates[method];
}

function getDomainAwareCode(column: string, colType?: string): string {
  const lower = column.toLowerCase();
  if (lower.includes('age') || lower.includes('salary') || lower.includes('income') || lower.includes('price') || lower.includes('revenue'))
    return `# Domain-aware: median for "${column}" (numeric/financial)
df['${column}'].fillna(df['${column}'].median(), inplace=True)`;
  if (lower.includes('category') || lower.includes('region') || lower.includes('type') || lower.includes('status'))
    return `# Domain-aware: mode for "${column}" (categorical)
df['${column}'].fillna(df['${column}'].mode()[0], inplace=True)`;
  if (lower.includes('date') || lower.includes('time'))
    return `# Domain-aware: interpolation for "${column}" (temporal)
df['${column}'] = pd.to_datetime(df['${column}']).interpolate(method='time')`;
  if (lower.includes('rating') || lower.includes('score') || lower.includes('satisfaction'))
    return `# Domain-aware: median for "${column}" (ordinal)
df['${column}'].fillna(df['${column}'].median().round(), inplace=True)`;

  // Default based on type
  if (colType === 'number')
    return `# Domain-aware: median for numeric "${column}"
df['${column}'].fillna(df['${column}'].median(), inplace=True)`;
  return `# Domain-aware: mode for "${column}"
df['${column}'].fillna(df['${column}'].mode()[0], inplace=True)`;
}

// ─── Column Stats Recalculation ─────────────────────────────────

export function recalculateColumnStats(data: DataFrame): DataFrame {
  return computeAllColumnStats(data);
}

// ─── Pure-Code Cleaning Techniques Library ──────────────────────

export interface CleaningTechniqueParam {
  name: string;
  label: string;
  type: 'number' | 'string' | 'select';
  default: any;
  options?: { label: string; value: any }[];
}

export interface CleaningTechnique {
  id: string;
  name: string;
  category: 'missing' | 'outliers' | 'types' | 'strings' | 'scaling' | 'encoding' | 'datetime' | 'dedup';
  description: string;
  applicableTo: ('number' | 'string' | 'category' | 'datetime' | 'boolean')[];
  params?: CleaningTechniqueParam[];
  generateCode: (column: string, params?: Record<string, any>) => string;
  apply: (data: DataFrame, column: string, params?: Record<string, any>) => DataFrame;
}

const CATEGORY_LABELS: Record<string, string> = {
  missing: 'Missing Data',
  outliers: 'Outliers',
  types: 'Type Conversion',
  strings: 'String Operations',
  scaling: 'Scaling & Normalization',
  encoding: 'Encoding',
  datetime: 'Datetime',
  dedup: 'Deduplication',
};

export { CATEGORY_LABELS };




export const CLEANING_TECHNIQUES: CleaningTechnique[] = [
  // ── Missing Data ─────────────────────────────────────────────
  {
    id: 'fill-mean',
    name: 'Fill with Mean',
    category: 'missing',
    description: 'Replace nulls with the column arithmetic mean.',
    applicableTo: ['number'],
    generateCode: (col) => `# Fill missing with mean\ndf['${col}'].fillna(df['${col}'].mean(), inplace=True)`,
    apply: (data, col) => {
      const vals = data.rows.map(r => r[col]).filter(v => v !== null && typeof v === 'number') as number[];
      const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: r[col] ?? parseFloat(mean.toFixed(2)) })) };
    },
  },
  {
    id: 'fill-median',
    name: 'Fill with Median',
    category: 'missing',
    description: 'Replace nulls with the column median. More robust to outliers than mean.',
    applicableTo: ['number'],
    generateCode: (col) => `# Fill missing with median\ndf['${col}'].fillna(df['${col}'].median(), inplace=True)`,
    apply: (data, col) => {
      const vals = (data.rows.map(r => r[col]).filter(v => v !== null && typeof v === 'number') as number[]).sort((a,b)=>a-b);
      const mid = Math.floor(vals.length / 2);
      const median = vals.length % 2 ? vals[mid] : (vals[mid-1]+vals[mid])/2;
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: r[col] ?? parseFloat(median.toFixed(2)) })) };
    },
  },
  {
    id: 'fill-mode',
    name: 'Fill with Mode',
    category: 'missing',
    description: 'Replace nulls with the most frequent value.',
    applicableTo: ['number', 'string', 'category'],
    generateCode: (col) => `# Fill missing with mode\ndf['${col}'].fillna(df['${col}'].mode()[0], inplace=True)`,
    apply: (data, col) => {
      const counts: Record<string, number> = {};
      data.rows.forEach(r => { if (r[col] !== null) counts[String(r[col])] = (counts[String(r[col])] || 0) + 1; });
      const mode = Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0];
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: r[col] ?? (typeof data.rows[0]?.[col] === 'number' ? Number(mode) : mode) })) };
    },
  },
  {
    id: 'fill-ffill',
    name: 'Forward Fill',
    category: 'missing',
    description: 'Propagate last valid value forward. Good for time series.',
    applicableTo: ['number', 'string', 'category', 'datetime'],
    generateCode: (col) => `# Forward fill\ndf['${col}'] = df['${col}'].ffill()`,
    apply: (data, col) => {
      let last: any = null;
      const rows = data.rows.map(r => { if (r[col] !== null) last = r[col]; return { ...r, [col]: r[col] ?? last }; });
      return { ...data, rows };
    },
  },
  {
    id: 'fill-bfill',
    name: 'Backward Fill',
    category: 'missing',
    description: 'Propagate next valid value backward.',
    applicableTo: ['number', 'string', 'category', 'datetime'],
    generateCode: (col) => `# Backward fill\ndf['${col}'] = df['${col}'].bfill()`,
    apply: (data, col) => {
      let last: any = null;
      const rows = [...data.rows].reverse().map(r => { if (r[col] !== null) last = r[col]; return { ...r, [col]: r[col] ?? last }; }).reverse();
      return { ...data, rows };
    },
  },
  {
    id: 'fill-constant',
    name: 'Fill with Constant',
    category: 'missing',
    description: 'Replace nulls with a specific value (e.g. 0, "Unknown").',
    applicableTo: ['number', 'string', 'category'],
    params: [{ name: 'value', label: 'Fill Value', type: 'string', default: '0' }],
    generateCode: (col, p) => `# Fill missing with constant\ndf['${col}'].fillna(${isNaN(Number(p?.value)) ? `'${p?.value || '0'}'` : p?.value || '0'}, inplace=True)`,
    apply: (data, col, p) => {
      const val = p?.value ?? '0';
      const fillVal = isNaN(Number(val)) ? val : Number(val);
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: r[col] ?? fillVal })) };
    },
  },
  {
    id: 'fill-interpolate',
    name: 'Linear Interpolation',
    category: 'missing',
    description: 'Estimate missing values using linear interpolation between neighbors.',
    applicableTo: ['number'],
    generateCode: (col) => `# Linear interpolation\ndf['${col}'] = df['${col}'].interpolate(method='linear')\ndf['${col}'] = df['${col}'].bfill().ffill()`,
    apply: (data, col) => {
      const rows = data.rows.map(r => ({ ...r }));
      for (let i = 0; i < rows.length; i++) {
        if (rows[i][col] === null) {
          let prev = i - 1; while (prev >= 0 && rows[prev][col] === null) prev--;
          let next = i + 1; while (next < rows.length && rows[next][col] === null) next++;
          if (prev >= 0 && next < rows.length) {
            const ratio = (i - prev) / (next - prev);
            rows[i][col] = parseFloat(((rows[prev][col] as number) + ratio * ((rows[next][col] as number) - (rows[prev][col] as number))).toFixed(2));
          }
        }
      }
      // fill remaining edges
      let last: any = null;
      rows.forEach(r => { if (r[col] !== null) last = r[col]; else r[col] = last; });
      return { ...data, rows };
    },
  },
  {
    id: 'drop-nulls',
    name: 'Drop Null Rows',
    category: 'missing',
    description: 'Remove rows where this column is null.',
    applicableTo: ['number', 'string', 'category', 'datetime', 'boolean'],
    generateCode: (col) => `# Drop rows with null in ${col}\ndf = df.dropna(subset=['${col}'])`,
    apply: (data, col) => {
      const rows = data.rows.filter(r => r[col] !== null);
      return { ...data, rows, rowCount: rows.length };
    },
  },

  // ── Outliers ────────────────────────────────────────────────
  {
    id: 'outlier-iqr',
    name: 'IQR Capping',
    category: 'outliers',
    description: 'Cap values beyond Q1−1.5×IQR and Q3+1.5×IQR.',
    applicableTo: ['number'],
    generateCode: (col) => `# IQR capping\nq1 = df['${col}'].quantile(0.25)\nq3 = df['${col}'].quantile(0.75)\niqr = q3 - q1\ndf['${col}'] = df['${col}'].clip(q1 - 1.5*iqr, q3 + 1.5*iqr)`,
    apply: (data, col) => {
      const vals = data.rows.map(r => r[col]).filter(v => typeof v === 'number') as number[];
      const { q1, q3, iqr } = quickStats(vals);
      const lo = q1 - 1.5 * iqr, hi = q3 + 1.5 * iqr;
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'number' ? Math.min(Math.max(r[col] as number, lo), hi) : r[col] })) };
    },
  },
  {
    id: 'outlier-zscore',
    name: 'Z-Score Removal (±3σ)',
    category: 'outliers',
    description: 'Remove rows where the value is more than 3 standard deviations from the mean.',
    applicableTo: ['number'],
    generateCode: (col) => `# Z-score outlier removal (±3σ)\nz = (df['${col}'] - df['${col}'].mean()) / df['${col}'].std()\ndf = df[z.abs() <= 3]`,
    apply: (data, col) => {
      const vals = data.rows.map(r => r[col]).filter(v => typeof v === 'number') as number[];
      const { mean, std } = quickStats(vals);
      const rows = data.rows.filter(r => typeof r[col] !== 'number' || Math.abs(((r[col] as number) - mean) / (std || 1)) <= 3);
      return { ...data, rows, rowCount: rows.length };
    },
  },
  {
    id: 'outlier-winsorize',
    name: 'Winsorize (Percentile)',
    category: 'outliers',
    description: 'Clip values to the 5th and 95th percentiles.',
    applicableTo: ['number'],
    params: [
      { name: 'lower', label: 'Lower %', type: 'number', default: 5 },
      { name: 'upper', label: 'Upper %', type: 'number', default: 95 },
    ],
    generateCode: (col, p) => `# Winsorize at ${p?.lower || 5}th and ${p?.upper || 95}th percentile\nlo = df['${col}'].quantile(${(p?.lower || 5)/100})\nhi = df['${col}'].quantile(${(p?.upper || 95)/100})\ndf['${col}'] = df['${col}'].clip(lo, hi)`,
    apply: (data, col, p) => {
      const vals = (data.rows.map(r => r[col]).filter(v => typeof v === 'number') as number[]).sort((a,b)=>a-b);
      const lo = vals[Math.floor(vals.length * ((p?.lower || 5) / 100))];
      const hi = vals[Math.floor(vals.length * ((p?.upper || 95) / 100))];
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'number' ? Math.min(Math.max(r[col] as number, lo), hi) : r[col] })) };
    },
  },
  {
    id: 'outlier-log',
    name: 'Log Transform',
    category: 'outliers',
    description: 'Apply ln(x+1) to reduce right-skew and compress outliers.',
    applicableTo: ['number'],
    generateCode: (col) => `# Log transform (ln(x+1))\nimport numpy as np\ndf['${col}'] = np.log1p(df['${col}'])`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({
        ...r,
        [col]: typeof r[col] === 'number' ? parseFloat(Math.log1p(Math.max(0, r[col] as number)).toFixed(4)) : r[col]
      })),
    }),
  },

  // ── Type Conversion ──────────────────────────────────────────
  {
    id: 'type-numeric',
    name: 'Convert to Numeric',
    category: 'types',
    description: 'Coerce column to numeric type. Non-numeric values become null.',
    applicableTo: ['string', 'category'],
    generateCode: (col) => `# Convert to numeric\ndf['${col}'] = pd.to_numeric(df['${col}'], errors='coerce')`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [col]: isNaN(Number(r[col])) ? null : Number(r[col]) })),
    }),
  },
  {
    id: 'type-datetime',
    name: 'Convert to Datetime',
    category: 'types',
    description: 'Parse column as datetime.',
    applicableTo: ['string'],
    generateCode: (col) => `# Convert to datetime\ndf['${col}'] = pd.to_datetime(df['${col}'], errors='coerce')`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [col]: r[col] ? new Date(r[col] as string).toISOString().split('T')[0] : null })),
    }),
  },
  {
    id: 'type-category',
    name: 'Convert to Category',
    category: 'types',
    description: 'Change column to categorical dtype to reduce memory.',
    applicableTo: ['string', 'number'],
    generateCode: (col) => `# Convert to category\ndf['${col}'] = df['${col}'].astype('category')`,
    apply: (data, col) => data, // dtype change doesn't transform values
  },

  // ── String Operations ────────────────────────────────────────
  {
    id: 'str-trim',
    name: 'Trim Whitespace',
    category: 'strings',
    description: 'Remove leading and trailing whitespace.',
    applicableTo: ['string', 'category'],
    generateCode: (col) => `# Trim whitespace\ndf['${col}'] = df['${col}'].str.strip()`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'string' ? (r[col] as string).trim() : r[col] })),
    }),
  },
  {
    id: 'str-lower',
    name: 'Lowercase',
    category: 'strings',
    description: 'Convert all values to lowercase.',
    applicableTo: ['string', 'category'],
    generateCode: (col) => `# Lowercase\ndf['${col}'] = df['${col}'].str.lower()`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'string' ? (r[col] as string).toLowerCase() : r[col] })),
    }),
  },
  {
    id: 'str-upper',
    name: 'Uppercase',
    category: 'strings',
    description: 'Convert all values to uppercase.',
    applicableTo: ['string', 'category'],
    generateCode: (col) => `# Uppercase\ndf['${col}'] = df['${col}'].str.upper()`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'string' ? (r[col] as string).toUpperCase() : r[col] })),
    }),
  },
  {
    id: 'str-special',
    name: 'Remove Special Characters',
    category: 'strings',
    description: 'Strip non-alphanumeric characters (keeps spaces).',
    applicableTo: ['string', 'category'],
    generateCode: (col) => `# Remove special characters\ndf['${col}'] = df['${col}'].str.replace(r'[^a-zA-Z0-9\\s]', '', regex=True)`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'string' ? (r[col] as string).replace(/[^a-zA-Z0-9\s]/g, '') : r[col] })),
    }),
  },

  // ── Scaling & Normalization ──────────────────────────────────
  {
    id: 'scale-minmax',
    name: 'Min-Max Normalize',
    category: 'scaling',
    description: 'Scale values to [0, 1] range: (x − min) / (max − min).',
    applicableTo: ['number'],
    generateCode: (col) => `# Min-Max normalization\ndf['${col}'] = (df['${col}'] - df['${col}'].min()) / (df['${col}'].max() - df['${col}'].min())`,
    apply: (data, col) => {
      const vals = data.rows.map(r => r[col]).filter(v => typeof v === 'number') as number[];
      const mn = Math.min(...vals), mx = Math.max(...vals), rng = mx - mn || 1;
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'number' ? parseFloat(((r[col] as number - mn) / rng).toFixed(4)) : r[col] })) };
    },
  },
  {
    id: 'scale-zscore',
    name: 'Z-Score Standardize',
    category: 'scaling',
    description: 'Transform to μ=0, σ=1: (x − mean) / std.',
    applicableTo: ['number'],
    generateCode: (col) => `# Z-score standardization\ndf['${col}'] = (df['${col}'] - df['${col}'].mean()) / df['${col}'].std()`,
    apply: (data, col) => {
      const vals = data.rows.map(r => r[col]).filter(v => typeof v === 'number') as number[];
      const { mean, std } = quickStats(vals);
      const s = std || 1;
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'number' ? parseFloat((((r[col] as number) - mean) / s).toFixed(4)) : r[col] })) };
    },
  },
  {
    id: 'scale-robust',
    name: 'Robust Scaler',
    category: 'scaling',
    description: 'Scale using median and IQR: (x − median) / IQR. Resistant to outliers.',
    applicableTo: ['number'],
    generateCode: (col) => `# Robust scaling\nfrom sklearn.preprocessing import RobustScaler\ndf[['${col}']] = RobustScaler().fit_transform(df[['${col}']])`,
    apply: (data, col) => {
      const vals = data.rows.map(r => r[col]).filter(v => typeof v === 'number') as number[];
      const { median, iqr } = quickStats(vals);
      const d = iqr || 1;
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: typeof r[col] === 'number' ? parseFloat((((r[col] as number) - median) / d).toFixed(4)) : r[col] })) };
    },
  },

  // ── Encoding ─────────────────────────────────────────────────
  {
    id: 'enc-label',
    name: 'Label Encode',
    category: 'encoding',
    description: 'Map categories to integers 0, 1, 2, …',
    applicableTo: ['string', 'category'],
    generateCode: (col) => `# Label encoding\nfrom sklearn.preprocessing import LabelEncoder\ndf['${col}'] = LabelEncoder().fit_transform(df['${col}'].astype(str))`,
    apply: (data, col) => {
      const unique = [...new Set(data.rows.map(r => String(r[col])))].sort();
      const map = Object.fromEntries(unique.map((v, i) => [v, i]));
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: map[String(r[col])] ?? r[col] })) };
    },
  },
  {
    id: 'enc-frequency',
    name: 'Frequency Encode',
    category: 'encoding',
    description: 'Replace each value with its frequency count / total rows.',
    applicableTo: ['string', 'category'],
    generateCode: (col) => `# Frequency encoding\nfreq = df['${col}'].value_counts(normalize=True)\ndf['${col}'] = df['${col}'].map(freq)`,
    apply: (data, col) => {
      const counts: Record<string, number> = {};
      data.rows.forEach(r => { counts[String(r[col])] = (counts[String(r[col])] || 0) + 1; });
      const total = data.rows.length;
      return { ...data, rows: data.rows.map(r => ({ ...r, [col]: parseFloat(((counts[String(r[col])] || 0) / total).toFixed(4)) })) };
    },
  },

  // ── Datetime ─────────────────────────────────────────────────
  {
    id: 'dt-extract-year',
    name: 'Extract Year',
    category: 'datetime',
    description: 'Create a new column with the year extracted from a date.',
    applicableTo: ['datetime'],
    generateCode: (col) => `# Extract year\ndf['${col}_year'] = pd.to_datetime(df['${col}']).dt.year`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [`${col}_year`]: r[col] ? new Date(String(r[col])).getFullYear() : null })),
      columns: [...data.columns, { name: `${col}_year`, type: 'number' as const, nullable: true, uniqueCount: 0, nullCount: 0, sampleValues: [] }],
      columnCount: data.columnCount + 1,
    }),
  },
  {
    id: 'dt-extract-month',
    name: 'Extract Month',
    category: 'datetime',
    description: 'Create a new column with the month (1-12).',
    applicableTo: ['datetime'],
    generateCode: (col) => `# Extract month\ndf['${col}_month'] = pd.to_datetime(df['${col}']).dt.month`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [`${col}_month`]: r[col] ? new Date(String(r[col])).getMonth() + 1 : null })),
      columns: [...data.columns, { name: `${col}_month`, type: 'number' as const, nullable: true, uniqueCount: 0, nullCount: 0, sampleValues: [] }],
      columnCount: data.columnCount + 1,
    }),
  },
  {
    id: 'dt-extract-dow',
    name: 'Extract Day of Week',
    category: 'datetime',
    description: 'Create a new column with the day of week (0=Mon, 6=Sun).',
    applicableTo: ['datetime'],
    generateCode: (col) => `# Extract day of week\ndf['${col}_dow'] = pd.to_datetime(df['${col}']).dt.dayofweek`,
    apply: (data, col) => ({
      ...data,
      rows: data.rows.map(r => ({ ...r, [`${col}_dow`]: r[col] ? new Date(String(r[col])).getDay() : null })),
      columns: [...data.columns, { name: `${col}_dow`, type: 'number' as const, nullable: true, uniqueCount: 0, nullCount: 0, sampleValues: [] }],
      columnCount: data.columnCount + 1,
    }),
  },

  // ── Deduplication ────────────────────────────────────────────
  {
    id: 'dedup-exact',
    name: 'Drop Exact Duplicates',
    category: 'dedup',
    description: 'Remove rows that are exact duplicates across all columns. Keeps the first occurrence.',
    applicableTo: ['number', 'string', 'category', 'datetime', 'boolean'],
    generateCode: (_col) => `# Drop exact duplicate rows\ndf = df.drop_duplicates(keep='first')`,
    apply: (data) => {
      const seen = new Set<string>();
      const rows = data.rows.filter(r => {
        const key = JSON.stringify(r);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      return { ...data, rows, rowCount: rows.length };
    },
  },
  {
    id: 'dedup-subset',
    name: 'Drop Duplicates (This Column)',
    category: 'dedup',
    description: 'Remove rows with duplicate values in this specific column.',
    applicableTo: ['number', 'string', 'category', 'datetime'],
    generateCode: (col) => `# Drop duplicates based on ${col}\ndf = df.drop_duplicates(subset=['${col}'], keep='first')`,
    apply: (data, col) => {
      const seen = new Set<any>();
      const rows = data.rows.filter(r => {
        if (seen.has(r[col])) return false;
        seen.add(r[col]);
        return true;
      });
      return { ...data, rows, rowCount: rows.length };
    },
  },
];

export function getApplicableTechniques(columnType: string): CleaningTechnique[] {
  return CLEANING_TECHNIQUES.filter(t => t.applicableTo.includes(columnType as any));
}

export function getTechniquesByCategory(): Record<string, CleaningTechnique[]> {
  const grouped: Record<string, CleaningTechnique[]> = {};
  CLEANING_TECHNIQUES.forEach(t => {
    if (!grouped[t.category]) grouped[t.category] = [];
    grouped[t.category].push(t);
  });
  return grouped;
}

// ─── Data Summary for EDA Dashboard ─────────────────────────

export interface DataSummary {
  totalRows: number;
  totalCols: number;
  numericCols: number;
  categoricalCols: number;
  missingPct: number;
  totalMissing: number;
  duplicateRows: number;
  duplicatePct: number;
  memoryEstKB: number;
}

export function generateDataSummary(data: DataFrame): DataSummary {
  const totalCells = data.rowCount * data.columnCount;
  const totalMissing = data.columns.reduce((s, c) => s + c.nullCount, 0);
  const numericCols = data.columns.filter(c => c.type === 'number').length;
  const categoricalCols = data.columns.filter(c => c.type === 'category' || c.type === 'string').length;

  // Approximate dup count
  const seen = new Set<string>();
  let dups = 0;
  data.rows.forEach(r => {
    const key = JSON.stringify(r);
    if (seen.has(key)) dups++;
    else seen.add(key);
  });

  return {
    totalRows: data.rowCount,
    totalCols: data.columnCount,
    numericCols,
    categoricalCols,
    missingPct: totalCells > 0 ? parseFloat(((totalMissing / totalCells) * 100).toFixed(1)) : 0,
    totalMissing,
    duplicateRows: dups,
    duplicatePct: data.rowCount > 0 ? parseFloat(((dups / data.rowCount) * 100).toFixed(1)) : 0,
    memoryEstKB: Math.round(totalCells * 8 / 1024), // rough estimate
  };
}

export interface BoxPlotData {
  column: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  outliers: number[];
}

export function generateBoxPlotData(data: DataFrame, col: DataColumn): BoxPlotData | null {
  if (col.type !== 'number') return null;
  const vals = (data.rows.map(r => r[col.name]).filter(v => typeof v === 'number') as number[]).sort((a, b) => a - b);
  if (vals.length === 0) return null;
  const stats = quickStats(vals);
  const lo = stats.q1 - 1.5 * stats.iqr;
  const hi = stats.q3 + 1.5 * stats.iqr;
  const outliers = vals.filter(v => v < lo || v > hi);
  return {
    column: col.name,
    min: Math.max(stats.min, lo),
    q1: stats.q1,
    median: stats.median,
    q3: stats.q3,
    max: Math.min(stats.max, hi),
    outliers,
  };
}


// Generate EDA charts
export function generateEDACharts(data: DataFrame): EDAChart[] {
  const charts: EDAChart[] = [];

  // Distribution charts for numeric columns
  data.columns
    .filter(col => col.type === 'number')
    .forEach(col => {
      const histogramData = generateHistogramData(data, col);
      charts.push({
        id: `hist-${col.name}`,
        type: 'histogram',
        title: `Distribution of ${col.name}`,
        columns: [col.name],
        data: histogramData,
        insights: [
          `Mean: ${(col.stats as any)?.mean?.toFixed(2) || 'N/A'}`,
          `Median: ${(col.stats as any)?.median?.toFixed(2) || 'N/A'}`,
          `${(col.stats as any)?.outliers?.length || 0} outliers detected`,
        ],
      });
    });

  // Correlation matrix
  const numericCols = data.columns.filter(col => col.type === 'number');
  if (numericCols.length >= 2) {
    charts.push({
      id: 'correlation-matrix',
      type: 'correlation',
      title: 'Correlation Matrix',
      columns: numericCols.map(col => col.name),
      data: generateCorrelationData(data, numericCols),
      insights: [
        'Diagonal values represent self-correlation (1.0)',
        'Off-diagonal values represent Pearson correlation coefficient',
      ],
    });
  }

  // Bar charts for categorical columns
  data.columns
    .filter(col => col.type === 'category' || col.type === 'string')
    .forEach(col => {
      if (col.uniqueCount < 20) {
        charts.push({
          id: `bar-${col.name}`,
          type: 'bar',
          title: `${col.name} Distribution`,
          columns: [col.name],
          data: (col.stats as any)?.topValues || [],
          insights: [
            `Most common: ${(col.stats as any)?.topValues?.[0]?.value} (${(col.stats as any)?.topValues?.[0]?.count} occurrences)`,
            `Cardinality: ${(col.stats as any)?.cardinality} unique values`,
          ],
        });
      }
    });

  return charts;
}

function generateHistogramData(data: DataFrame, column: DataColumn): any {
  const stats = column.stats as any;
  if (!stats) return [];

  const values = data.rows.map(r => r[column.name]).filter(v => typeof v === 'number') as number[];
  if (values.length === 0) return [];

  const min = stats.min;
  const max = stats.max;
  const bins = 20;
  const binWidth = (max - min) / bins || 1;
  const histogram = Array.from({ length: bins }, (_, i) => {
    const binStart = min + i * binWidth;
    const binEnd = min + (i + 1) * binWidth;
    const count = values.filter(v => v >= binStart && (i === bins - 1 ? v <= binEnd : v < binEnd)).length;
    return {
      bin: `${binStart.toFixed(1)}-${binEnd.toFixed(1)}`,
      binStart,
      binEnd,
      count,
    };
  });

  return histogram;
}

function generateCorrelationData(data: DataFrame, columns: DataColumn[]): any {
  const n = columns.length;
  const values = columns.map(col => data.rows.map(r => r[col.name]));
  
  const matrix = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = values[i].filter((_, idx) => typeof values[i][idx] === 'number' && typeof values[j][idx] === 'number') as number[];
      const y = values[j].filter((_, idx) => typeof values[i][idx] === 'number' && typeof values[j][idx] === 'number') as number[];
      
      const correlation = i === j ? 1 : calculatePearsonCorrelation(x, y);
      
      matrix.push({
        x: columns[i].name,
        y: columns[j].name,
        value: correlation,
      });
    }
  }

  return matrix;
}

function calculatePearsonCorrelation(x: number[], y: number[]): number {
  if (x.length === 0 || x.length !== y.length) return 0;
  const n = x.length;
  const sumX = x.reduce((a, b) => a + b, 0);
  const sumY = y.reduce((a, b) => a + b, 0);
  const sumXY = x.reduce((sum, val, i) => sum + val * y[i], 0);
  const sumX2 = x.reduce((sum, val) => sum + val * val, 0);
  const sumY2 = y.reduce((sum, val) => sum + val * val, 0);
  
  const numerator = n * sumXY - sumX * sumY;
  const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
  
  return denominator === 0 ? 0 : numerator / denominator;
}

// Generate feature engineering suggestions
export function generateFeatureSuggestions(data: DataFrame): FeatureEngineeringOp[] {
  const suggestions: FeatureEngineeringOp[] = [];
  const numericCols = data.columns.filter(col => col.type === 'number');
  const dateCols = data.columns.filter(col => col.type === 'datetime');

  // Interaction features
  if (numericCols.length >= 2) {
    suggestions.push({
      id: 'feat-interaction-1',
      name: 'revenue_per_unit',
      description: 'Revenue divided by quantity',
      inputColumns: ['revenue', 'quantity'],
      outputColumn: 'revenue_per_unit',
      code: "df['revenue_per_unit'] = df['revenue'] / df['quantity'].replace(0, np.nan)",
      preview: [15.5, 23.7, 18.2, null, 31.4],
    });
  }

  // Date extraction
  if (dateCols.length > 0) {
    suggestions.push({
      id: 'feat-date-1',
      name: 'month',
      description: 'Extract month from date',
      inputColumns: ['date'],
      outputColumn: 'month',
      code: "df['month'] = pd.to_datetime(df['date']).dt.month",
      preview: [1, 1, 2, 2, 3],
    });

    suggestions.push({
      id: 'feat-date-2',
      name: 'day_of_week',
      description: 'Extract day of week (0=Monday)',
      inputColumns: ['date'],
      outputColumn: 'day_of_week',
      code: "df['day_of_week'] = pd.to_datetime(df['date']).dt.dayofweek",
      preview: [0, 1, 2, 3, 4],
    });
  }

  // Log transform for skewed data
  const skewedCol = numericCols.find(col => (col.stats as any)?.skewness > 1);
  if (skewedCol) {
    suggestions.push({
      id: 'feat-log-1',
      name: `log_${skewedCol.name}`,
      description: `Log transform of ${skewedCol.name} to reduce skewness`,
      inputColumns: [skewedCol.name],
      outputColumn: `log_${skewedCol.name}`,
      code: `df['log_${skewedCol.name}'] = np.log1p(df['${skewedCol.name}'])`,
      preview: [2.71, 3.42, 2.89, 4.12, 3.05],
    });
  }

  return suggestions;
}

// Generate model recommendations
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function generateModelRecommendations(_data: DataFrame): ModelRecommendation[] {
  return [
    {
      algorithm: 'Random Forest',
      description: 'Ensemble method robust to outliers and non-linear relationships',
      pros: ['Handles mixed data types', 'Feature importance', 'No scaling needed'],
      cons: ['Can overfit', 'Less interpretable', 'Slower inference'],
      suitabilityScore: 0.92,
    },
    {
      algorithm: 'XGBoost',
      description: 'Gradient boosting with excellent performance on tabular data',
      pros: ['State-of-the-art accuracy', 'Built-in regularization', 'Handles missing values'],
      cons: ['Hyperparameter tuning needed', 'Can overfit', 'Black box'],
      suitabilityScore: 0.88,
    },
    {
      algorithm: 'Logistic Regression',
      description: 'Linear model with probabilistic output',
      pros: ['Highly interpretable', 'Fast training', 'Well-calibrated probabilities'],
      cons: ['Assumes linearity', 'Sensitive to outliers', 'Feature engineering needed'],
      suitabilityScore: 0.75,
    },
  ];
}

// Generate export bundle
export function generateExportBundle(
  data: DataFrame,
  lineage: any[]
): {
  cleanedData: string;
  pipelineScript: string;
  requirements: string;
  edaReport: string;
  visualizations: string;
  columnStats: string;
  htmlReport: string;
} {
  const cleanedData = convertToCSV(data);
  const pipelineScript = generatePipelineScript(lineage);

  const requirements = `pandas==2.1.4
numpy==1.26.2
scikit-learn==1.3.2
matplotlib==3.8.2
seaborn==0.13.0
ydata-profiling==4.6.4
jinja2==3.1.2`;

  // Column stats JSON dump
  const statsObj = data.columns.map(col => ({
    name: col.name,
    type: col.type,
    nullCount: col.nullCount,
    uniqueCount: col.uniqueCount,
    stats: col.stats ?? null,
  }));
  const columnStats = JSON.stringify(statsObj, null, 2);

  // EDA Report script using ydata-profiling
  const edaReport = `"""
Nexus DS — EDA Report Generator
Uses ydata-profiling to produce a full HTML profiling report.
Generated: ${new Date().toISOString()}
"""
import pandas as pd
from ydata_profiling import ProfileReport

def generate_report(csv_path: str = 'cleaned_data.csv', output: str = 'eda_report.html'):
    df = pd.read_csv(csv_path)
    print(f"Loaded {len(df)} rows × {len(df.columns)} columns")

    profile = ProfileReport(
        df,
        title="Nexus DS — EDA Report",
        explorative=True,
        correlations={
            "pearson": {"calculate": True},
            "spearman": {"calculate": True},
            "kendall": {"calculate": False},
        },
    )
    profile.to_file(output)
    print(f"Report saved to {output}")

if __name__ == '__main__':
    generate_report()
`;

  // Visualizations script
  const numCols = data.columns.filter(c => c.type === 'number').map(c => c.name);
  const catCols = data.columns.filter(c => c.type === 'category' || c.type === 'string').map(c => c.name);

  const visualizations = `"""
Nexus DS — Chart Dashboard Generator
Generates publication-ready charts from your cleaned data.
Generated: ${new Date().toISOString()}
"""
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import os

sns.set_theme(style='whitegrid', palette='viridis')

def generate_charts(csv_path: str = 'cleaned_data.csv', out_dir: str = 'charts'):
    os.makedirs(out_dir, exist_ok=True)
    df = pd.read_csv(csv_path)
    print(f"Loaded {len(df)} rows × {len(df.columns)} columns")

    numeric_cols = ${JSON.stringify(numCols)}
    cat_cols = ${JSON.stringify(catCols)}

    # 1. Distribution histograms for numeric columns
    if numeric_cols:
        fig, axes = plt.subplots(1, min(len(numeric_cols), 4), figsize=(5 * min(len(numeric_cols), 4), 4))
        if len(numeric_cols) == 1:
            axes = [axes]
        for ax, col in zip(axes, numeric_cols[:4]):
            df[col].dropna().hist(bins=30, ax=ax, edgecolor='black', alpha=0.7)
            ax.set_title(col, fontsize=10)
            ax.set_xlabel('')
        plt.tight_layout()
        plt.savefig(f'{out_dir}/distributions.png', dpi=150, bbox_inches='tight')
        plt.close()
        print(f"  ✓ distributions.png")

    # 2. Box plots
    if len(numeric_cols) >= 2:
        fig, axes = plt.subplots(1, min(len(numeric_cols), 4), figsize=(5 * min(len(numeric_cols), 4), 4))
        if len(numeric_cols) == 1:
            axes = [axes]
        for ax, col in zip(axes, numeric_cols[:4]):
            df.boxplot(column=col, ax=ax)
            ax.set_title(col, fontsize=10)
        plt.tight_layout()
        plt.savefig(f'{out_dir}/boxplots.png', dpi=150, bbox_inches='tight')
        plt.close()
        print(f"  ✓ boxplots.png")

    # 3. Correlation heatmap
    if len(numeric_cols) >= 2:
        corr = df[numeric_cols].corr()
        plt.figure(figsize=(max(6, len(numeric_cols)), max(5, len(numeric_cols) - 1)))
        sns.heatmap(corr, annot=True, fmt='.2f', cmap='coolwarm', center=0, square=True)
        plt.title('Correlation Matrix')
        plt.tight_layout()
        plt.savefig(f'{out_dir}/correlation_heatmap.png', dpi=150, bbox_inches='tight')
        plt.close()
        print(f"  ✓ correlation_heatmap.png")

    # 4. Top categorical bar charts
    for col in cat_cols[:3]:
        plt.figure(figsize=(8, 4))
        counts = df[col].value_counts().head(10)
        sns.barplot(x=counts.values, y=counts.index, orient='h')
        plt.title(f'Top Values — {col}')
        plt.xlabel('Count')
        plt.tight_layout()
        plt.savefig(f'{out_dir}/{col}_bar.png', dpi=150, bbox_inches='tight')
        plt.close()
        print(f"  ✓ {col}_bar.png")

    # 5. Missing values heatmap
    missing = df.isnull().sum()
    if missing.any():
        plt.figure(figsize=(max(6, len(df.columns) * 0.5), 4))
        sns.barplot(x=missing.index, y=missing.values)
        plt.title('Missing Values per Column')
        plt.xticks(rotation=45, ha='right')
        plt.tight_layout()
        plt.savefig(f'{out_dir}/missing_values.png', dpi=150, bbox_inches='tight')
        plt.close()
        print(f"  ✓ missing_values.png")

    print(f"\\\\nAll charts saved to {out_dir}/")

if __name__ == '__main__':
    generate_charts()
`;

  // ── Self-contained HTML EDA Report ──────────────────────────────
  const htmlReport = generateHTMLReport(data);

  return { cleanedData, pipelineScript, requirements, edaReport, visualizations, columnStats, htmlReport };
}

function generateHTMLReport(data: DataFrame): string {
  const totalNulls = data.columns.reduce((s, c) => s + c.nullCount, 0);
  const totalCells = data.rowCount * data.columnCount;
  const missingPct = ((totalNulls / totalCells) * 100).toFixed(1);
  const numericCols = data.columns.filter(c => c.type === 'number' && c.stats && 'mean' in c.stats);
  const catCols = data.columns.filter(c => (c.type === 'category' || c.type === 'string') && c.stats && 'topValues' in c.stats);

  // ── Helper: build SVG histogram for a numeric column ──
  function buildHistogramSVG(col: typeof numericCols[0]): string {
    const s = col.stats as NumericStats;
    const vals = data.rows.map(r => Number(r[col.name])).filter(v => !isNaN(v));
    if (vals.length === 0) return '';
    const bins = 20;
    const bMin = s.min, bMax = s.max;
    const bWidth = (bMax - bMin) / bins || 1;
    const counts = new Array(bins).fill(0);
    vals.forEach(v => {
      const idx = Math.min(Math.floor((v - bMin) / bWidth), bins - 1);
      counts[idx]++;
    });
    const maxC = Math.max(...counts, 1);
    const W = 280, H = 100, pad = 0;
    const barW = (W - pad * 2) / bins;
    const bars = counts.map((c, i) => {
      const bh = (c / maxC) * (H - 10);
      const x = pad + i * barW;
      const y = H - bh;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(barW - 1).toFixed(1)}" height="${bh.toFixed(1)}" fill="rgba(99,102,241,.5)" rx="1"/>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">${bars}</svg>`;
  }

  // ── Helper: build SVG box plot for a numeric column ──
  function buildBoxPlotSVG(col: typeof numericCols[0]): string {
    const s = col.stats as NumericStats;
    const range = s.max - s.min || 1;
    const W = 280, H = 40;
    const toX = (v: number) => ((v - s.min) / range * (W - 20)) + 10;
    const q1X = toX(s.p25), q3X = toX(s.p75), medX = toX(s.median);
    const minX = toX(s.min), maxX = toX(s.max);
    const cy = H / 2;
    return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">
      <line x1="${minX}" y1="${cy}" x2="${q1X}" y2="${cy}" stroke="#666" stroke-width="1"/>
      <line x1="${q3X}" y1="${cy}" x2="${maxX}" y2="${cy}" stroke="#666" stroke-width="1"/>
      <line x1="${minX}" y1="${cy-8}" x2="${minX}" y2="${cy+8}" stroke="#666" stroke-width="1"/>
      <line x1="${maxX}" y1="${cy-8}" x2="${maxX}" y2="${cy+8}" stroke="#666" stroke-width="1"/>
      <rect x="${q1X}" y="${cy-12}" width="${q3X - q1X}" height="24" fill="rgba(99,102,241,.2)" stroke="rgba(99,102,241,.6)" stroke-width="1" rx="2"/>
      <line x1="${medX}" y1="${cy-12}" x2="${medX}" y2="${cy+12}" stroke="#818cf8" stroke-width="2"/>
    </svg>`;
  }

  // ── Compute Pearson correlation matrix ──
  function computeCorrelation(): { cols: string[]; matrix: number[][] } {
    const cols = numericCols.slice(0, 8).map(c => c.name);
    const colData = cols.map(name => data.rows.map(r => Number(r[name])));
    const means = colData.map(d => d.reduce((a, b) => a + b, 0) / d.length);
    const matrix: number[][] = [];
    for (let i = 0; i < cols.length; i++) {
      matrix[i] = [];
      for (let j = 0; j < cols.length; j++) {
        if (i === j) { matrix[i][j] = 1; continue; }
        let sumXY = 0, sumX2 = 0, sumY2 = 0;
        for (let k = 0; k < data.rows.length; k++) {
          const dx = colData[i][k] - means[i];
          const dy = colData[j][k] - means[j];
          sumXY += dx * dy;
          sumX2 += dx * dx;
          sumY2 += dy * dy;
        }
        const denom = Math.sqrt(sumX2 * sumY2);
        matrix[i][j] = denom === 0 ? 0 : sumXY / denom;
      }
    }
    return { cols, matrix };
  }

  // ── Build correlation heatmap HTML ──
  function buildCorrelationHeatmap(): string {
    if (numericCols.length < 2) return '';
    const { cols, matrix } = computeCorrelation();
    const corrColor = (v: number) => {
      const abs = Math.abs(v);
      if (v > 0) return `rgba(59,130,246,${(abs * 0.8).toFixed(2)})`;
      return `rgba(239,68,68,${(abs * 0.8).toFixed(2)})`;
    };
    const header = cols.map(c => `<th style="writing-mode:vertical-lr;transform:rotate(180deg);font-size:.65rem;padding:4px 2px;max-width:40px;overflow:hidden;text-overflow:ellipsis">${c}</th>`).join('');
    const rows = matrix.map((row, i) => {
      const cells = row.map((v, j) => {
        const bg = i === j ? 'rgba(99,102,241,.15)' : corrColor(v);
        const textColor = Math.abs(v) > 0.5 ? '#fff' : '#aaa';
        return `<td style="background:${bg};color:${textColor};text-align:center;padding:6px 4px;font-size:.65rem;font-family:monospace;min-width:40px">${v.toFixed(2)}</td>`;
      }).join('');
      return `<tr><td style="font-size:.7rem;padding:4px 8px;white-space:nowrap;color:#aaa">${cols[i]}</td>${cells}</tr>`;
    }).join('');
    return `<h2>Correlation Matrix</h2>
      <div style="overflow-x:auto;margin-bottom:1rem">
        <table style="border-collapse:collapse"><thead><tr><th></th>${header}</tr></thead><tbody>${rows}</tbody></table>
      </div>
      <div style="display:flex;gap:12px;font-size:.6rem;color:#888;margin-bottom:1rem">
        <span>🔵 Positive</span><span>🔴 Negative</span><span>Stronger = more opaque</span>
      </div>`;
  }

  // ── Build missing values bar chart SVG ──
  function buildMissingChart(): string {
    const missingCols = data.columns.filter(c => c.nullCount > 0).sort((a, b) => b.nullCount - a.nullCount).slice(0, 10);
    if (missingCols.length === 0) return '';
    const maxNull = Math.max(...missingCols.map(c => c.nullCount));
    const barH = 22, gap = 4, W = 500;
    const H = missingCols.length * (barH + gap) + 10;
    const bars = missingCols.map((c, i) => {
      const bw = (c.nullCount / maxNull) * (W - 120);
      const y = i * (barH + gap);
      const pct = ((c.nullCount / data.rowCount) * 100).toFixed(1);
      return `<text x="0" y="${y + 15}" fill="#888" font-size="10" font-family="monospace">${c.name}</text>
        <rect x="110" y="${y}" width="${bw}" height="${barH}" fill="rgba(239,68,68,.4)" rx="3"/>
        <text x="${112 + bw}" y="${y + 15}" fill="#888" font-size="9" font-family="monospace">${c.nullCount} (${pct}%)</text>`;
    }).join('');
    return `<h2>Missing Values</h2><svg viewBox="0 0 ${W} ${H}" class="chart-svg" style="max-width:500px">${bars}</svg>`;
  }

  // Build numeric column cards with CHARTS
  const numericCards = numericCols.map(col => {
    const s = col.stats as NumericStats;
    const range = s.max - s.min || 1;
    const nullPct = ((col.nullCount / data.rowCount) * 100).toFixed(1);
    const q1Left = ((s.p25 - s.min) / range * 100).toFixed(1);
    const iqrWidth = ((s.p75 - s.p25) / range * 100).toFixed(1);
    const medLine = ((s.median - s.min) / range * 100).toFixed(1);
    const badges = [
      s.skewness > 1 ? '<span class="badge badge-warn">skewed</span>' : '',
      parseFloat(nullPct) > 5 ? '<span class="badge badge-danger">nulls</span>' : '',
      s.outliers.length > 0 ? '<span class="badge badge-orange">outliers</span>' : '',
    ].filter(Boolean).join('');
    const histogram = buildHistogramSVG(col);
    const boxplot = buildBoxPlotSVG(col);

    return `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <span class="col-name">${col.name}</span>
            <span class="tag tag-numeric">numeric</span>
          </div>
          <div class="badges">${badges}</div>
        </div>
        <div class="chart-section">
          <div class="chart-label">Distribution</div>
          ${histogram}
          <div class="chart-label" style="margin-top:8px">Box Plot</div>
          ${boxplot}
        </div>
        <div class="pct-bar-section">
          <div class="pct-labels"><span>${s.min.toFixed(1)}</span><span>${s.max.toFixed(1)}</span></div>
          <div class="pct-bar">
            <div class="pct-iqr" style="left:${q1Left}%;width:${iqrWidth}%"></div>
            <div class="pct-median" style="left:${medLine}%"></div>
          </div>
          <div class="pct-ticks">
            <span>P5: ${s.p5?.toFixed(1)}</span>
            <span>Q1: ${s.p25?.toFixed(1)}</span>
            <span>Med: ${s.median.toFixed(1)}</span>
            <span>Q3: ${s.p75?.toFixed(1)}</span>
            <span>P95: ${s.p95?.toFixed(1)}</span>
          </div>
        </div>
        <div class="stat-grid">
          <div class="stat"><span class="stat-label">Mean</span><span class="stat-value">${s.mean.toFixed(2)}</span></div>
          <div class="stat"><span class="stat-label">Std</span><span class="stat-value">${s.std.toFixed(2)}</span></div>
          <div class="stat"><span class="stat-label">IQR</span><span class="stat-value">${(s.iqr ?? 0).toFixed(2)}</span></div>
          <div class="stat"><span class="stat-label">Skew</span><span class="stat-value">${s.skewness.toFixed(2)}</span></div>
          <div class="stat"><span class="stat-label">Kurt</span><span class="stat-value">${s.kurtosis.toFixed(2)}</span></div>
          <div class="stat"><span class="stat-label">CV</span><span class="stat-value">${(s.cv ?? 0).toFixed(1)}%</span></div>
          <div class="stat"><span class="stat-label">Nulls</span><span class="stat-value">${nullPct}%</span></div>
          <div class="stat"><span class="stat-label">Zeros</span><span class="stat-value">${s.zeroCount ?? 0}</span></div>
          <div class="stat"><span class="stat-label">Outliers</span><span class="stat-value">${s.outliers.length}</span></div>
          <div class="stat"><span class="stat-label">Distinct</span><span class="stat-value">${(s.distinctPct ?? 0).toFixed(0)}%</span></div>
          <div class="stat"><span class="stat-label">Neg</span><span class="stat-value">${s.negativeCount ?? 0}</span></div>
          <div class="stat"><span class="stat-label">Unique</span><span class="stat-value">${col.uniqueCount}</span></div>
        </div>
      </div>`;
  }).join('');

  // Build categorical column cards
  const catCards = catCols.map(col => {
    const s = col.stats as CategoricalStats;
    const total = s.topValues.reduce((sum, v) => sum + v.count, 0);
    const maxCount = Math.max(...s.topValues.map(v => v.count), 1);
    // SVG horizontal bar chart
    const barH = 20, gap = 4, W = 280;
    const items = s.topValues.slice(0, 6);
    const svgH = items.length * (barH + gap);
    const svgBars = items.map((v, i) => {
      const bw = (v.count / maxCount) * (W - 100);
      const y = i * (barH + gap);
      const pct = ((v.count / total) * 100).toFixed(0);
      const label = v.value.length > 12 ? v.value.slice(0, 12) + '…' : v.value;
      return `<text x="0" y="${y + 14}" fill="#888" font-size="10" font-family="sans-serif">${label}</text>
        <rect x="90" y="${y}" width="${bw}" height="${barH}" fill="rgba(52,211,153,.35)" rx="3"/>
        <text x="${93 + bw}" y="${y + 14}" fill="#888" font-size="9" font-family="monospace">${pct}%</text>`;
    }).join('');

    return `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <span class="col-name">${col.name}</span>
            <span class="tag tag-cat">${col.type}</span>
          </div>
          <span class="unique-count">${s.cardinality} unique</span>
        </div>
        <svg viewBox="0 0 ${W} ${svgH}" class="chart-svg">${svgBars}</svg>
      </div>`;
  }).join('');

  const correlationSection = buildCorrelationHeatmap();
  const missingSection = buildMissingChart();

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Nexus DS — EDA Report</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0f0f0f;color:#e0e0e0;line-height:1.5;padding:2rem}
  .container{max-width:1200px;margin:0 auto}
  h1{font-size:1.8rem;font-weight:700;margin-bottom:.25rem;background:linear-gradient(135deg,#6ee7b7,#3b82f6);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
  .subtitle{color:#888;font-size:.85rem;margin-bottom:2rem}
  h2{font-size:1.1rem;font-weight:600;margin:2rem 0 1rem;color:#ccc;border-bottom:1px solid #222;padding-bottom:.5rem}
  .overview{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1rem;margin-bottom:2rem}
  .kpi{background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;padding:1.2rem;text-align:center}
  .kpi-value{font-size:1.6rem;font-weight:700;color:#6ee7b7}
  .kpi-label{font-size:.75rem;color:#888;margin-top:.25rem}
  .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:1rem}
  .card{background:#1a1a1a;border:1px solid #2a2a2a;border-radius:12px;padding:1.2rem}
  .card-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:.75rem}
  .card-title{display:flex;align-items:center;gap:.5rem}
  .col-name{font-weight:600;font-size:.85rem}
  .tag{font-size:.6rem;padding:2px 6px;border-radius:4px;text-transform:uppercase;font-weight:600}
  .tag-numeric{background:rgba(99,102,241,.15);color:#818cf8}
  .tag-cat{background:rgba(52,211,153,.12);color:#6ee7b7}
  .badges{display:flex;gap:4px}
  .badge{font-size:.55rem;padding:2px 5px;border-radius:3px}
  .badge-warn{background:rgba(245,158,11,.12);color:#f59e0b}
  .badge-danger{background:rgba(239,68,68,.12);color:#ef4444}
  .badge-orange{background:rgba(251,146,60,.12);color:#fb923c}
  .unique-count{font-size:.7rem;color:#888}
  .chart-section{margin-bottom:.75rem}
  .chart-label{font-size:.6rem;color:#666;text-transform:uppercase;letter-spacing:.05em;margin-bottom:2px}
  .chart-svg{width:100%;height:auto;display:block}
  .pct-bar-section{margin-bottom:.75rem}
  .pct-labels{display:flex;justify-content:space-between;font-size:.65rem;color:#888;font-family:monospace;margin-bottom:2px}
  .pct-bar{position:relative;height:8px;background:#222;border-radius:4px;overflow:hidden}
  .pct-iqr{position:absolute;height:100%;background:rgba(99,102,241,.25);border-radius:4px}
  .pct-median{position:absolute;top:0;height:100%;width:2px;background:#818cf8}
  .pct-ticks{display:flex;justify-content:space-between;font-size:.6rem;color:#666;margin-top:2px}
  .stat-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px 12px;font-size:.72rem}
  .stat{display:flex;gap:4px}
  .stat-label{color:#888}
  .stat-value{font-family:monospace;color:#e0e0e0}
  table{width:100%;border-collapse:collapse;font-size:.8rem;margin-top:.5rem}
  th,td{padding:8px 12px;text-align:left;border-bottom:1px solid #222}
  th{color:#888;font-weight:500;font-size:.7rem;text-transform:uppercase}
  .footer{text-align:center;color:#555;font-size:.7rem;margin-top:3rem;padding-top:1rem;border-top:1px solid #222}
  @media print{body{background:#fff;color:#222}.card,.kpi{border-color:#ddd;background:#fafafa}.pct-bar{background:#eee}.stat-label,.pct-labels span,.pct-ticks span,.unique-count,.kpi-label,.chart-label{color:#666}svg rect[fill*="99,102,241"]{fill:rgba(99,102,241,.3)}svg rect[fill*="52,211,153"]{fill:rgba(52,211,153,.3)}}
</style>
</head>
<body>
<div class="container">
  <h1>Nexus DS — EDA Report</h1>
  <p class="subtitle">Generated ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} • ${data.rowCount.toLocaleString()} rows × ${data.columnCount} columns</p>

  <div class="overview">
    <div class="kpi"><div class="kpi-value">${data.rowCount.toLocaleString()}</div><div class="kpi-label">Rows</div></div>
    <div class="kpi"><div class="kpi-value">${data.columnCount}</div><div class="kpi-label">Columns</div></div>
    <div class="kpi"><div class="kpi-value">${numericCols.length}</div><div class="kpi-label">Numeric</div></div>
    <div class="kpi"><div class="kpi-value">${catCols.length}</div><div class="kpi-label">Categorical</div></div>
    <div class="kpi"><div class="kpi-value">${totalNulls.toLocaleString()}</div><div class="kpi-label">Missing Values</div></div>
    <div class="kpi"><div class="kpi-value">${missingPct}%</div><div class="kpi-label">Missing %</div></div>
  </div>

  <h2>Numeric Column Profiles</h2>
  <div class="cards">${numericCards}</div>

  ${catCards ? `<h2>Categorical Column Profiles</h2><div class="cards">${catCards}</div>` : ''}

  ${correlationSection}

  ${missingSection}

  <div class="footer">Generated by Nexus DS • Open in any browser or print to PDF</div>
</div>
</body>
</html>`;
}

function escapeCSVField(value: unknown): string {
  const str = String(value ?? '');
  // RFC 4180: if field contains comma, double-quote, or newline, wrap in quotes
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

function convertToCSV(data: DataFrame): string {
  const headers = data.columns.map(col => escapeCSVField(col.name)).join(',');
  const rows = data.rows.map(row => 
    data.columns.map(col => escapeCSVField(row[col.name])).join(',')
  ).join('\n');
  return `${headers}\n${rows}`;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function generatePipelineScript(_lineage: any[]): string {
  const steps = _lineage
    .filter((state: any) => state.cleaningStep)
    .map((state: any) => state.cleaningStep.code)
    .join('\n\n');

  const indentedSteps = steps.trim()
    ? steps.split('\n').map(line => '    ' + line).join('\n')
    : '    pass  # No cleaning steps recorded';

  return `import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler, LabelEncoder

def clean_data(df):
    """
    Nexus DS Auto-Generated Data Cleaning Pipeline
    Generated: ${new Date().toISOString()}
    """
    df = df.copy()
    
${indentedSteps}
    
    return df

if __name__ == '__main__':
    # Load your data
    df = pd.read_csv('your_data.csv')
    
    # Apply cleaning pipeline
    df_cleaned = clean_data(df)
    
    # Save cleaned data
    df_cleaned.to_csv('cleaned_data.csv', index=False)
    print(f"Cleaned {len(df_cleaned)} rows and {len(df_cleaned.columns)} columns")
`;
}

// Apply feature engineering op
export function applyFeatureEngineering(data: DataFrame, op: any): DataFrame {
  // Pre-compute label map for label_encode
  let labelMap: Map<string, number> | undefined;
  if (op.operation.id === 'label_encode') {
    const uniqueVals = [...new Set(data.rows.map(r => String(r[op.inputs[0]])))].sort();
    labelMap = new Map(uniqueVals.map((v, i) => [v, i]));
  }

  // Pre-compute unique values for one-hot (needed for all rows)
  let oneHotValues: string[] = [];
  if (op.operation.id === 'one_hot') {
    oneHotValues = [...new Set(data.rows.map(r => String(r[op.inputs[0]])).filter(v => v !== 'null' && v !== 'undefined'))].sort();
  }

  const newRows = data.rows.map(row => {
    const newRow = { ...row };
    try {
      const inputs = op.inputs;
      switch (op.operation.id) {
        case 'add':
          newRow[op.outputName] = Number(row[inputs[0]]) + Number(row[inputs[1]]);
          break;
        case 'subtract':
          newRow[op.outputName] = Number(row[inputs[0]]) - Number(row[inputs[1]]);
          break;
        case 'multiply':
          newRow[op.outputName] = Number(row[inputs[0]]) * Number(row[inputs[1]]);
          break;
        case 'divide':
          newRow[op.outputName] = Number(row[inputs[1]]) === 0 ? null : Number(row[inputs[0]]) / Number(row[inputs[1]]);
          break;
        case 'extract_year':
          newRow[op.outputName] = new Date(row[inputs[0]]).getFullYear();
          break;
        case 'extract_month':
          newRow[op.outputName] = new Date(row[inputs[0]]).getMonth() + 1;
          break;
        case 'extract_day':
          newRow[op.outputName] = new Date(row[inputs[0]]).getDay();
          break;
        case 'log_transform':
          newRow[op.outputName] = Math.log1p(Number(row[inputs[0]]));
          break;
        case 'label_encode': {
          const val = String(row[inputs[0]]);
          newRow[op.outputName] = labelMap?.get(val) ?? null;
          break;
        }
        case 'one_hot': {
          // Create binary column for each unique value
          const currentVal = String(row[inputs[0]]);
          oneHotValues.forEach(val => {
            newRow[`${op.outputName}_${val}`] = currentVal === val ? 1 : 0;
          });
          break;
        }
        default:
          newRow[op.outputName] = null;
      }
    } catch {
      newRow[op.outputName] = null;
    }
    return newRow;
  });

  let newColumns = [...data.columns];
  if (op.operation.id === 'one_hot') {
    oneHotValues.forEach(val => {
      newColumns.push({
        name: `${op.outputName}_${val}`,
        type: 'number',
        nullable: false,
        uniqueCount: 2,
        nullCount: 0,
        sampleValues: [0, 1],
      });
    });
  } else {
    newColumns.push({
      name: op.outputName,
      type: 'number',
      nullable: true,
      uniqueCount: new Set(newRows.map(r => r[op.outputName])).size,
      nullCount: newRows.filter(r => r[op.outputName] === null).length,
      sampleValues: newRows.slice(0, 5).map(r => r[op.outputName]),
    });
  }

  return {
    ...data,
    rows: newRows,
    columns: newColumns,
    columnCount: newColumns.length
  };
}

// ─── CSV File Parser ──────────────────────────────────────
// Parses a real CSV file into our DataFrame format

export function parseCSVFile(file: File): Promise<DataFrame> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const df = parseCSVText(text, file.name);
        resolve(df);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

export function parseCSVText(text: string, _name?: string): DataFrame {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) throw new Error('CSV must have a header row and at least one data row');

  // Parse header
  const headers = parseCSVLine(lines[0]);

  // Parse rows
  const rawRows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue; // skip blank lines
    const values = parseCSVLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? '';
    });
    rawRows.push(row);
  }

  // Detect types and convert values
  const columns: DataColumn[] = headers.map(name => {
    const rawVals = rawRows.map(r => r[name]);
    const type = detectColumnType(rawVals);
    const nonNull = rawVals.filter(v => v !== '' && v !== null && v !== undefined);
    const nullCount = rawVals.length - nonNull.length;
    const uniqueVals = new Set(nonNull);

    const col: DataColumn = {
      name,
      type,
      nullable: nullCount > 0,
      uniqueCount: uniqueVals.size,
      nullCount,
      sampleValues: Array.from(uniqueVals).slice(0, 5),
    };

    return col;
  });

  // Convert string values to proper types
  const rows: DataRow[] = rawRows.map(raw => {
    const row: DataRow = {};
    columns.forEach(col => {
      const v = raw[col.name];
      if (v === '' || v === null || v === undefined) {
        row[col.name] = null;
      } else if (col.type === 'number') {
        row[col.name] = parseFloat(v);
      } else if (col.type === 'boolean') {
        row[col.name] = v.toLowerCase() === 'true' || v === '1';
      } else {
        row[col.name] = v;
      }
    });
    return row;
  });

  // Compute stats for each column
  columns.forEach(col => {
    if (col.type === 'number') {
      const nums = rows.map(r => r[col.name]).filter(v => typeof v === 'number' && !isNaN(v)) as number[];
      if (nums.length > 0) {
        nums.sort((a, b) => a - b);
        const sum = nums.reduce((a, b) => a + b, 0);
        const mean = sum / nums.length;
        const median = nums[Math.floor(nums.length / 2)];
        const variance = nums.reduce((s, v) => s + (v - mean) ** 2, 0) / nums.length;
        const std = Math.sqrt(variance);
        const q1 = nums[Math.floor(nums.length * 0.25)];
        const q3 = nums[Math.floor(nums.length * 0.75)];
        const iqr = q3 - q1;
        const outliers = nums.filter(v => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr);

        col.stats = {
          min: nums[0],
          max: nums[nums.length - 1],
          mean: Math.round(mean * 100) / 100,
          median,
          std: Math.round(std * 100) / 100,
          skewness: nums.length > 2 ? Math.round((nums.reduce((s, v) => s + ((v - mean) / std) ** 3, 0) / nums.length) * 100) / 100 : 0,
          kurtosis: nums.length > 3 ? Math.round((nums.reduce((s, v) => s + ((v - mean) / std) ** 4, 0) / nums.length - 3) * 100) / 100 : 0,
          outliers: outliers.slice(0, 10),
        } as NumericStats;
      }
    } else if (col.type === 'category' || col.type === 'string') {
      const counts: Record<string, number> = {};
      rows.forEach(r => {
        const v = r[col.name];
        if (v !== null && v !== undefined) {
          counts[String(v)] = (counts[String(v)] || 0) + 1;
        }
      });
      const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      col.stats = {
        topValues: sorted.slice(0, 10).map(([value, count]) => ({ value, count })),
        cardinality: Object.keys(counts).length,
      } as CategoricalStats;

      // Reclassify: if under 20 unique values, treat as category
      if (col.type === 'string' && col.uniqueCount <= 20) {
        col.type = 'category';
      }
    }
  });

  return {
    columns,
    rows,
    rowCount: rows.length,
    columnCount: columns.length,
  };
}

// Parse a single CSV line respecting quoted fields
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i++; // skip escaped quote
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current.trim());
  return result;
}

// Detect column type from string values
function detectColumnType(values: string[]): DataColumn['type'] {
  const nonEmpty = values.filter(v => v !== '' && v !== null && v !== undefined);
  if (nonEmpty.length === 0) return 'string';

  const sample = nonEmpty.slice(0, Math.min(100, nonEmpty.length));

  // Check boolean
  const boolValues = new Set(['true', 'false', '0', '1', 'yes', 'no']);
  if (sample.every(v => boolValues.has(v.toLowerCase()))) return 'boolean';

  // Check number
  const numericCount = sample.filter(v => !isNaN(Number(v)) && v.trim() !== '').length;
  if (numericCount / sample.length >= 0.9) return 'number';

  // Check datetime
  const datePatterns = [
    /^\d{4}-\d{2}-\d{2}/, // ISO
    /^\d{1,2}\/\d{1,2}\/\d{2,4}/, // US dates
    /^\d{1,2}-\d{1,2}-\d{2,4}/, // Dashed dates
  ];
  const dateCount = sample.filter(v => datePatterns.some(p => p.test(v)) && !isNaN(Date.parse(v))).length;
  if (dateCount / sample.length >= 0.8) return 'datetime';

  // Check category (low cardinality strings)
  const unique = new Set(nonEmpty);
  if (unique.size <= 20 && nonEmpty.length > 5) return 'category';

  return 'string';
}

export function applyCleaning(data: DataFrame, issue: DataIssue): DataFrame {
  const newRows = data.rows.map(row => ({ ...row }));
  const colName = issue.column;
  
  if (issue.type === 'missing') {
    const isNum = data.columns.find(c => c.name === colName)?.type === 'number';
    let fillValue: any = null;
    
    if (isNum) {
      const vals = newRows.map(r => r[colName]).filter(v => v !== null && v !== undefined) as number[];
      if (vals.length) {
         vals.sort((a,b) => a-b);
         fillValue = vals[Math.floor(vals.length/2)];
      } else { fillValue = 0; }
    } else {
      const counts: Record<string, number> = {};
      newRows.forEach(r => {
        if (r[colName] != null) counts[r[colName]] = (counts[r[colName]] || 0) + 1;
      });
      fillValue = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b, '');
    }
    
    newRows.forEach(r => {
      if (r[colName] === null || r[colName] === undefined || r[colName] === '') {
        r[colName] = fillValue;
      }
    });
  } else if (issue.type === 'outlier') {
    const vals = newRows.map(r => r[colName]).filter(v => typeof v === 'number') as number[];
    vals.sort((a,b) => a-b);
    const q1 = vals[Math.floor(vals.length * 0.25)];
    const q3 = vals[Math.floor(vals.length * 0.75)];
    const iqr = q3 - q1;
    const lower = q1 - 1.5 * iqr;
    const upper = q3 + 1.5 * iqr;
    
    newRows.forEach(r => {
      if (typeof r[colName] === 'number') {
        if (r[colName] < lower) r[colName] = lower;
        if (r[colName] > upper) r[colName] = upper;
      }
    });
  } else if (issue.type === 'duplicate') {
    const seen = new Set();
    return {
      ...data,
      rows: newRows.filter(r => {
        const val = String(r[colName]);
        if (seen.has(val)) return false;
        seen.add(val);
        return true;
      }),
      rowCount: seen.size
    };
  } else if (issue.type === 'inconsistent') {
    newRows.forEach(r => {
      if (typeof r[colName] === 'string') r[colName] = r[colName].toLowerCase().trim();
    });
  } else if (issue.type === 'type_mismatch') {
    newRows.forEach(r => {
      const num = Number(r[colName]);
      r[colName] = isNaN(num) ? null : num;
    });
  }
  
  return { ...data, rows: newRows, rowCount: newRows.length };
}

export function parseCSV(csvText: string): DataFrame {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length === 0) throw new Error('Empty CSV');

  // Simple CSV regex to handle commas inside quotes
  const splitCSV = (text: string) => {
    const result = [];
    let start = 0;
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '"') inQuotes = !inQuotes;
      if (text[i] === ',' && !inQuotes) {
        result.push(text.substring(start, i).replace(/^"|"$/g, '').trim());
        start = i + 1;
      }
    }
    result.push(text.substring(start).replace(/^"|"$/g, '').trim());
    return result;
  };

  const headers = splitCSV(lines[0]);
  const rows: DataRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = splitCSV(lines[i]);
    const row: DataRow = {};
    headers.forEach((header, index) => {
      let val: any = values[index];
      if (val === undefined || val === '') {
        val = null;
      } else if (!isNaN(Number(val)) && val !== '') {
        val = Number(val);
      } else if (val.toLowerCase() === 'true') {
        val = true;
      } else if (val.toLowerCase() === 'false') {
        val = false;
      }
      row[header] = val;
    });
    rows.push(row);
  }

  const columns: DataColumn[] = headers.map(name => {
    const sampleValues = rows.slice(0, 5).map(r => r[name]);
    const nonNullValues = rows.map(r => r[name]).filter(v => v !== null);
    const uniqueCount = new Set(nonNullValues).size;
    const nullCount = rows.length - nonNullValues.length;

    // Infer type
    let type: DataColumn['type'] = 'string';
    if (nonNullValues.every(v => typeof v === 'number')) {
      type = 'number';
    } else if (nonNullValues.every(v => typeof v === 'boolean')) {
      type = 'boolean';
    } else if (nonNullValues.every(v => !isNaN(Date.parse(String(v))))) {
      type = 'datetime';
    } else if (uniqueCount < rows.length * 0.2) {
      type = 'category';
    }

    const col: DataColumn = {
      name,
      type,
      nullable: nullCount > 0,
      uniqueCount,
      nullCount,
      sampleValues,
    };

    // Calculate stats
    if (type === 'number') {
      const nums = nonNullValues as number[];
      col.stats = computeNumericStats(nums);
    } else if (type === 'category' || type === 'string') {
      col.stats = computeCategoricalStats(nonNullValues);
    }

    return col;
  });

  return {
    columns,
    rows,
    rowCount: rows.length,
    columnCount: columns.length,
  };
}
