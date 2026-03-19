// ─── Time-Series Intelligence ─────────────────────────────
// Auto-detect datetime columns, gap analysis, frequency detection, seasonality hints

import type { DataFrame } from '@/types/nexus';

export interface TimeSeriesReport {
  dateColumns: DateColumnInfo[];
  hasTimeSeries: boolean;
}

export interface DateColumnInfo {
  column: string;
  frequency: FrequencyInfo;
  gaps: DateGap[];
  range: { start: string; end: string; span: string };
  seasonality: SeasonalityHint[];
  suggestions: TimeSeriesSuggestion[];
}

export interface FrequencyInfo {
  inferred: string;          // 'daily' | 'hourly' | 'weekly' | 'monthly' | 'irregular'
  medianInterval: number;    // in ms
  intervalLabel: string;     // human readable
  regularity: number;        // 0-1 how regular intervals are
}

export interface DateGap {
  after: string;
  before: string;
  expectedCount: number;
  message: string;
}

export interface SeasonalityHint {
  type: string;              // 'day_of_week' | 'monthly' | 'quarterly'
  description: string;
  distribution: { label: string; count: number }[];
}

export interface TimeSeriesSuggestion {
  id: string;
  title: string;
  description: string;
  code: string;
  category: 'resampling' | 'gap_fill' | 'feature' | 'decomposition';
}

// ─── Datetime Patterns ────────────────────────────────────

const DATE_PATTERNS = [
  /^\d{4}-\d{2}-\d{2}$/,                    // 2024-01-01
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/,         // ISO datetime
  /^\d{4}\/\d{2}\/\d{2}$/,                   // 2024/01/01
  /^\d{2}\/\d{2}\/\d{4}$/,                   // 01/01/2024
  /^\d{2}-\d{2}-\d{4}$/,                     // 01-01-2024
];

// ─── Core Analysis ────────────────────────────────────────

export function analyzeTimeSeries(data: DataFrame): TimeSeriesReport {
  const dateColumns: DateColumnInfo[] = [];

  for (const col of data.columns) {
    if (isDateColumn(col, data)) {
      const info = analyzeDateColumn(col.name, data);
      if (info) dateColumns.push(info);
    }
  }

  return {
    dateColumns,
    hasTimeSeries: dateColumns.length > 0,
  };
}

function isDateColumn(col: typeof data.columns[0], data: DataFrame): boolean {
  // Explicitly typed as datetime
  if (col.type === 'datetime') return true;

  // Name-based detection
  const nameLower = col.name.toLowerCase();
  const dateNames = ['date', 'datetime', 'timestamp', 'time', 'created_at', 'updated_at', 'created', 'modified', 'day', 'month', 'year'];
  if (dateNames.some(n => nameLower.includes(n))) return true;

  // Sample value pattern matching — check first 20 non-null values
  if (col.type === 'string') {
    const samples = data.rows
      .slice(0, 20)
      .map(r => String(r[col.name] ?? ''))
      .filter(v => v.length > 0);

    if (samples.length === 0) return false;

    const matchRate = samples.filter(v => DATE_PATTERNS.some(p => p.test(v))).length / samples.length;
    return matchRate > 0.7;
  }

  return false;
}

function analyzeDateColumn(column: string, data: DataFrame): DateColumnInfo | null {
  // Parse dates
  const dates: { raw: string; ts: number }[] = [];
  for (const row of data.rows) {
    const val = row[column];
    if (val === null || val === undefined) continue;
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      dates.push({ raw: String(val), ts: d.getTime() });
    }
  }

  if (dates.length < 3) return null;

  // Sort by timestamp
  dates.sort((a, b) => a.ts - b.ts);

  // Range
  const startDate = new Date(dates[0].ts);
  const endDate = new Date(dates[dates.length - 1].ts);
  const spanMs = endDate.getTime() - startDate.getTime();
  const spanDays = Math.ceil(spanMs / (1000 * 60 * 60 * 24));

  // Frequency detection
  const intervals: number[] = [];
  for (let i = 1; i < dates.length; i++) {
    intervals.push(dates[i].ts - dates[i - 1].ts);
  }
  const sortedIntervals = [...intervals].sort((a, b) => a - b);
  const medianInterval = sortedIntervals[Math.floor(sortedIntervals.length / 2)];

  const frequency = detectFrequency(medianInterval, intervals);

  // Gap analysis
  const gaps = findGaps(dates, medianInterval);

  // Seasonality hints
  const seasonality = detectSeasonality(dates);

  // Suggestions
  const suggestions = generateSuggestions(column, frequency, gaps, spanDays);

  return {
    column,
    frequency,
    gaps: gaps.slice(0, 5), // top 5 gaps
    range: {
      start: startDate.toISOString().split('T')[0],
      end: endDate.toISOString().split('T')[0],
      span: formatSpan(spanDays),
    },
    seasonality,
    suggestions,
  };
}

// ─── Frequency Detection ──────────────────────────────────

function detectFrequency(medianMs: number, intervals: number[]): FrequencyInfo {
  const HOUR = 3600000;
  const DAY = 86400000;
  const WEEK = DAY * 7;
  const MONTH = DAY * 30;

  let inferred: string;
  let intervalLabel: string;

  if (medianMs < HOUR) {
    inferred = 'sub-hourly';
    intervalLabel = `~${Math.round(medianMs / 60000)} minutes`;
  } else if (medianMs < DAY * 0.8) {
    inferred = 'hourly';
    intervalLabel = `~${Math.round(medianMs / HOUR)} hours`;
  } else if (medianMs < DAY * 1.5) {
    inferred = 'daily';
    intervalLabel = '~1 day';
  } else if (medianMs < WEEK * 1.5) {
    inferred = 'weekly';
    intervalLabel = '~1 week';
  } else if (medianMs < MONTH * 1.5) {
    inferred = 'monthly';
    intervalLabel = '~1 month';
  } else {
    inferred = 'irregular';
    intervalLabel = `~${Math.round(medianMs / DAY)} days`;
  }

  // Regularity: how consistent are the intervals
  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const variance = intervals.reduce((s, v) => s + (v - mean) ** 2, 0) / intervals.length;
  const cv = Math.sqrt(variance) / Math.max(1, mean); // coefficient of variation
  const regularity = Math.max(0, Math.min(1, 1 - cv));

  if (regularity < 0.3) inferred = 'irregular';

  return { inferred, medianInterval: medianMs, intervalLabel, regularity };
}

// ─── Gap Analysis ─────────────────────────────────────────

function findGaps(dates: { raw: string; ts: number }[], medianInterval: number): DateGap[] {
  const gaps: DateGap[] = [];
  const threshold = medianInterval * 2.5; // gap if > 2.5x the median

  for (let i = 1; i < dates.length; i++) {
    const interval = dates[i].ts - dates[i - 1].ts;
    if (interval > threshold && medianInterval > 0) {
      const expectedCount = Math.round(interval / medianInterval) - 1;
      gaps.push({
        after: dates[i - 1].raw.split('T')[0],
        before: dates[i].raw.split('T')[0],
        expectedCount,
        message: `${expectedCount} missing entries between ${dates[i - 1].raw.split('T')[0]} and ${dates[i].raw.split('T')[0]}`,
      });
    }
  }

  return gaps.sort((a, b) => b.expectedCount - a.expectedCount);
}

// ─── Seasonality Detection ────────────────────────────────

function detectSeasonality(dates: { raw: string; ts: number }[]): SeasonalityHint[] {
  const hints: SeasonalityHint[] = [];

  // Day-of-week distribution
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayDist = Array(7).fill(0);
  for (const d of dates) {
    dayDist[new Date(d.ts).getDay()]++;
  }
  const maxDay = Math.max(...dayDist);
  const minDay = Math.min(...dayDist);
  if (maxDay > minDay * 1.5 && dates.length > 30) {
    hints.push({
      type: 'day_of_week',
      description: 'Uneven day-of-week distribution detected — potential weekly patterns',
      distribution: dayNames.map((label, i) => ({ label, count: dayDist[i] })),
    });
  }

  // Monthly distribution
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthDist = Array(12).fill(0);
  for (const d of dates) {
    monthDist[new Date(d.ts).getMonth()]++;
  }
  const activeMonths = monthDist.filter(c => c > 0).length;
  if (activeMonths >= 3) {
    const maxMonth = Math.max(...monthDist.filter(c => c > 0));
    const minMonth = Math.min(...monthDist.filter(c => c > 0));
    if (maxMonth > minMonth * 1.5) {
      hints.push({
        type: 'monthly',
        description: 'Monthly seasonality detected — some months have significantly more entries',
        distribution: monthNames.map((label, i) => ({ label, count: monthDist[i] })),
      });
    }
  }

  return hints;
}

// ─── Suggestions ──────────────────────────────────────────

function generateSuggestions(
  column: string,
  frequency: FrequencyInfo,
  gaps: DateGap[],
  spanDays: number
): TimeSeriesSuggestion[] {
  const sug: TimeSeriesSuggestion[] = [];

  // Always suggest datetime conversion
  sug.push({
    id: 'ts-parse',
    title: 'Convert to DateTime Index',
    description: `Parse '${column}' as datetime and set as index for time-series operations`,
    code: `df['${column}'] = pd.to_datetime(df['${column}'])\ndf = df.set_index('${column}').sort_index()`,
    category: 'feature',
  });

  // Resampling suggestion based on frequency
  if (frequency.inferred === 'daily' || frequency.inferred === 'hourly') {
    const resampleFreq = frequency.inferred === 'hourly' ? 'D' : 'W';
    const resampleLabel = frequency.inferred === 'hourly' ? 'Daily' : 'Weekly';
    sug.push({
      id: 'ts-resample',
      title: `Resample to ${resampleLabel}`,
      description: `Aggregate ${frequency.inferred} data to ${resampleLabel.toLowerCase()} frequency`,
      code: `df_resampled = df.resample('${resampleFreq}').agg({\n    # Specify aggregation per column\n    'value': 'mean',  # adjust column names\n})`,
      category: 'resampling',
    });
  }

  // Gap filling
  if (gaps.length > 0) {
    sug.push({
      id: 'ts-gaps',
      title: `Fill ${gaps.length} Time Gaps`,
      description: `${gaps.reduce((s, g) => s + g.expectedCount, 0)} missing entries detected. Use asfreq() to fill.`,
      code: `# Fill gaps with forward-fill\ndf = df.asfreq('${frequency.inferred === 'daily' ? 'D' : frequency.inferred === 'hourly' ? 'H' : 'D'}', method='ffill')`,
      category: 'gap_fill',
    });
  }

  // Date feature extraction
  if (spanDays > 30) {
    sug.push({
      id: 'ts-features',
      title: 'Extract Date Features',
      description: 'Create day_of_week, month, quarter, and is_weekend features for modeling',
      code: `df['day_of_week'] = df.index.dayofweek\ndf['month'] = df.index.month\ndf['quarter'] = df.index.quarter\ndf['is_weekend'] = df.index.dayofweek.isin([5, 6]).astype(int)`,
      category: 'feature',
    });
  }

  return sug;
}

// ─── Helpers ──────────────────────────────────────────────

function formatSpan(days: number): string {
  if (days < 1) return '< 1 day';
  if (days < 30) return `${days} days`;
  if (days < 365) return `${Math.round(days / 30)} months`;
  return `${(days / 365).toFixed(1)} years`;
}
