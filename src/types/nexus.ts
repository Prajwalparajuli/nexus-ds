// Nexus DS - Type Definitions

export interface DataColumn {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'datetime' | 'category';
  nullable: boolean;
  uniqueCount: number;
  nullCount: number;
  sampleValues: any[];
  stats?: NumericStats | CategoricalStats;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  std: number;
  skewness: number;
  kurtosis: number;
  outliers: number[];
  // Extended stats (ydata-profiling-level)
  p5: number;
  p25: number;
  p75: number;
  p95: number;
  iqr: number;
  cv: number;           // coefficient of variation
  zeroCount: number;
  negativeCount: number;
  distinctPct: number;   // distinct values as percentage
}

export interface CategoricalStats {
  topValues: { value: string; count: number }[];
  cardinality: number;
}

export interface DataRow {
  [key: string]: any;
}

export interface DataFrame {
  columns: DataColumn[];
  rows: DataRow[];
  rowCount: number;
  columnCount: number;
}

export interface DataIssue {
  id: string;
  column: string;
  type: 'missing' | 'outlier' | 'duplicate' | 'inconsistent' | 'type_mismatch';
  severity: 'low' | 'medium' | 'high';
  description: string;
  affectedRows: number;
  suggestedFix?: string;
}

export interface CleaningStep {
  id: string;
  timestamp: number;
  description: string;
  code: string;
  affectedColumns: string[];
  rowsBefore: number;
  rowsAfter: number;
}

export interface LineageState {
  id: string;
  timestamp: number;
  description: string;
  dataSnapshot: DataFrame;
  cleaningStep?: CleaningStep;
}

export interface EDAChart {
  id: string;
  type: 'histogram' | 'boxplot' | 'correlation' | 'scatter' | 'bar' | 'line';
  title: string;
  columns: string[];
  data: any;
  insights: string[];
}

export interface FeatureEngineeringOp {
  id: string;
  name: string;
  description: string;
  inputColumns: string[];
  outputColumn: string;
  code: string;
  preview: any[];
}

export interface ModelRecommendation {
  algorithm: string;
  description: string;
  pros: string[];
  cons: string[];
  suitabilityScore: number;
  sampleCode?: string;
  category?: 'classification' | 'regression' | 'clustering' | 'anomaly';
  reasoning?: string[];
}

export interface ExportBundle {
  cleanedData: string;
  pipelineScript: string;
  analysisReport: string;
  requirements: string;
}

export type DataSourceType = 'csv' | 'excel' | 'postgresql' | 'mysql' | 'snowflake' | 'api' | 'web';

export interface DataSource {
  id: string;
  type: DataSourceType;
  name: string;
  connectionString?: string;
  file?: File;
  url?: string;
  status: 'connecting' | 'connected' | 'error';
  error?: string;
}

export interface SessionState {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  dataSource?: DataSource;
  currentData: DataFrame | null;
  originalData: DataFrame | null;
  lineage: LineageState[];
  redoStack: LineageState[];
  issues: DataIssue[];
  charts: EDAChart[];
  features: FeatureEngineeringOp[];
  modelRecommendations: ModelRecommendation[];
  isProcessing: boolean;
  currentStep: 'ingestion' | 'cleaning' | 'eda' | 'features' | 'export';
}

export interface CodeExecutionResult {
  success: boolean;
  output?: string;
  error?: string;
  data?: DataFrame;
  charts?: EDAChart[];
  logs: string[];
}
