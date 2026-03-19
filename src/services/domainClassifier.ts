/**
 * Domain Auto-Classification
 * Determines dataset domain (Healthcare, Financial, IoT, E-Commerce, etc.)
 * based on semantic column types and generates domain-specific insights.
 */

import type { DataFrame } from '@/types/nexus';
import { detectSemanticTypes, type SemanticResult } from './semanticDetector';

// ─── Domain Types ──────────────────────────────────────────

export type DomainType = 'healthcare' | 'financial' | 'iot' | 'ecommerce' | 'geospatial' | 'general';

export interface DomainClassification {
  domain: DomainType;
  confidence: number;
  label: string;
  description: string;
  icon: string; // emoji for quick viz
  insights: DomainInsight[];
  warnings: DomainWarning[];
  semanticColumns: SemanticResult[];
}

export interface DomainInsight {
  id: string;
  title: string;
  description: string;
  severity: 'info' | 'suggestion' | 'warning' | 'critical';
  category: string;
  code?: string; // suggested Python code
}

export interface DomainWarning {
  id: string;
  column: string;
  type: 'pii' | 'phi' | 'compliance' | 'quality';
  message: string;
  recommendation: string;
}

// ─── Domain Scoring ─────────────────────────────────────

const DOMAIN_WEIGHTS: Record<string, Partial<Record<DomainType, number>>> = {
  // Healthcare signals
  age: { healthcare: 2 },
  weight: { healthcare: 2 },
  height: { healthcare: 2 },
  blood_pressure: { healthcare: 5 },
  heart_rate: { healthcare: 5 },
  temperature_body: { healthcare: 4 },
  bmi: { healthcare: 5 },
  diagnosis_code: { healthcare: 10 },
  medication: { healthcare: 8 },
  ssn: { healthcare: 3 },

  // Financial signals
  price: { financial: 3, ecommerce: 2 },
  revenue: { financial: 5 },
  cost: { financial: 4 },
  tax: { financial: 5 },
  credit_card: { financial: 8 },
  currency: { financial: 4 },
  profit: { financial: 5 },

  // IoT signals
  temperature_env: { iot: 5 },
  humidity: { iot: 5 },
  pressure: { iot: 5 },
  voltage: { iot: 8 },
  frequency: { iot: 5 },
  acceleration: { iot: 8 },
  sensor_id: { iot: 10 },

  // E-Commerce signals
  rating: { ecommerce: 5 },
  category: { ecommerce: 1 },

  // Geospatial signals
  latitude: { geospatial: 8 },
  longitude: { geospatial: 8 },
  zip_code: { geospatial: 3 },
  city: { geospatial: 3 },
  country: { geospatial: 2 },
};

const DOMAIN_META: Record<DomainType, { label: string; description: string; icon: string }> = {
  healthcare: { label: 'Healthcare / Medical', description: 'Patient data, vitals, clinical records', icon: '🏥' },
  financial: { label: 'Financial / Banking', description: 'Transactions, revenue, monetary data', icon: '💰' },
  iot: { label: 'IoT / Sensor Data', description: 'Time-series sensor readings, device telemetry', icon: '📡' },
  ecommerce: { label: 'E-Commerce / Retail', description: 'Products, orders, customer behavior', icon: '🛒' },
  geospatial: { label: 'Geospatial / Location', description: 'Coordinate data, regional analysis', icon: '🌍' },
  general: { label: 'General Purpose', description: 'Mixed or non-domain-specific data', icon: '📊' },
};

// ─── Insight Generators ────────────────────────────────────

function generateHealthcareInsights(semantics: SemanticResult[], data: DataFrame): DomainInsight[] {
  const insights: DomainInsight[] = [];

  // Check for vitals validation
  const vitals = semantics.filter(s => ['blood_pressure', 'heart_rate', 'temperature_body', 'bmi'].includes(s.semanticType));
  if (vitals.length > 0) {
    insights.push({
      id: 'hc-vitals',
      title: 'Vital Sign Validation Available',
      description: `Detected ${vitals.length} vital sign column(s): ${vitals.map(v => v.column).join(', ')}. Consider validating against clinical reference ranges.`,
      severity: 'suggestion',
      category: 'Clinical',
      code: `# Validate vital signs against clinical ranges\ndef validate_vitals(df):\n    if 'heart_rate' in df.columns:\n        invalid = df[(df['heart_rate'] < 40) | (df['heart_rate'] > 200)]\n        print(f"Invalid heart rates: {len(invalid)} rows")`,
    });
  }

  // Check for PHI exposure
  const phiCols = semantics.filter(s => s.isPHI);
  if (phiCols.length > 0) {
    insights.push({
      id: 'hc-phi',
      title: '⚠️ Protected Health Information Detected',
      description: `${phiCols.length} column(s) may contain PHI under HIPAA: ${phiCols.map(s => s.column).join(', ')}. Ensure data is properly de-identified before sharing.`,
      severity: 'critical',
      category: 'Compliance',
    });
  }

  // Age distribution check
  const ageCol = semantics.find(s => s.semanticType === 'age');
  if (ageCol) {
    const ages = data.rows.map(r => r[ageCol.column]).filter(v => typeof v === 'number') as number[];
    const minAge = Math.min(...ages);
    const maxAge = Math.max(...ages);
    if (minAge < 18 || maxAge > 100) {
      insights.push({
        id: 'hc-age-range',
        title: 'Age Range Advisory',
        description: `Age range is ${minAge}-${maxAge}. ${minAge < 18 ? 'Pediatric data present — may need special handling. ' : ''}${maxAge > 100 ? 'Extreme ages detected — verify data quality.' : ''}`,
        severity: 'warning',
        category: 'Clinical',
      });
    }
  }

  return insights;
}

function generateFinancialInsights(semantics: SemanticResult[], data: DataFrame): DomainInsight[] {
  const insights: DomainInsight[] = [];

  // Benford's Law check
  const numericCols = semantics.filter(s => ['price', 'revenue', 'cost', 'tax'].includes(s.semanticType));
  if (numericCols.length > 0) {
    const col = numericCols[0];
    const values = data.rows.map(r => r[col.column]).filter(v => typeof v === 'number' && v > 0) as number[];
    const firstDigits = values.map(v => parseInt(String(v).replace(/[^0-9]/g, '')[0])).filter(d => d >= 1 && d <= 9);

    if (firstDigits.length > 30) {
      const counts = Array(10).fill(0);
      firstDigits.forEach(d => counts[d]++);
      const benfords = [0, 30.1, 17.6, 12.5, 9.7, 7.9, 6.7, 5.8, 5.1, 4.6];
      const deviation = counts.slice(1).reduce((sum, count, i) => {
        const expected = benfords[i + 1] / 100;
        const actual = count / firstDigits.length;
        return sum + Math.abs(actual - expected);
      }, 0);

      insights.push({
        id: 'fin-benford',
        title: deviation > 0.5 ? '⚠️ Benford\'s Law Anomaly' : '✓ Benford\'s Law Check Passed',
        description: deviation > 0.5
          ? `First-digit distribution in "${col.column}" deviates significantly from Benford's Law (deviation: ${(deviation * 100).toFixed(1)}%). This may indicate data manipulation or synthetic generation.`
          : `First-digit distribution in "${col.column}" follows Benford's Law, consistent with naturally occurring data.`,
        severity: deviation > 0.5 ? 'warning' : 'info',
        category: 'Fraud Detection',
      });
    }
  }

  // Negative value check
  const monetaryCols = semantics.filter(s => ['price', 'revenue', 'cost'].includes(s.semanticType));
  monetaryCols.forEach(col => {
    const negatives = data.rows.filter(r => typeof r[col.column] === 'number' && r[col.column] < 0).length;
    if (negatives > 0) {
      insights.push({
        id: `fin-neg-${col.column}`,
        title: `Negative Values in ${col.column}`,
        description: `${negatives} rows have negative values in "${col.column}". These may represent refunds, corrections, or data errors.`,
        severity: 'info',
        category: 'Data Quality',
      });
    }
  });

  return insights;
}

function generateIoTInsights(semantics: SemanticResult[], data: DataFrame): DomainInsight[] {
  const insights: DomainInsight[] = [];

  // Sampling rate detection
  const dateCols = data.columns.filter(c => c.type === 'datetime');
  if (dateCols.length > 0 && data.rows.length > 2) {
    insights.push({
      id: 'iot-sampling',
      title: 'Time-Series Sampling',
      description: `Detected ${dateCols.length} datetime column(s). For sensor data, check for regular sampling intervals and fill any gaps.`,
      severity: 'suggestion',
      category: 'Sensor Data',
      code: `# Check sampling rate consistency\ndf['time_diff'] = df['${dateCols[0].name}'].diff()\nprint(f"Median interval: {df['time_diff'].median()}")\nprint(f"Gaps > 2x median: {(df['time_diff'] > 2 * df['time_diff'].median()).sum()}")`,
    });
  }

  // Sensor drift detection
  const sensorCols = semantics.filter(s => ['temperature_env', 'humidity', 'pressure', 'voltage'].includes(s.semanticType));
  if (sensorCols.length > 0) {
    insights.push({
      id: 'iot-drift',
      title: 'Sensor Drift Analysis Recommended',
      description: `${sensorCols.length} sensor reading column(s) detected. Consider checking for sensor drift by comparing first vs. last quartile statistics.`,
      severity: 'suggestion',
      category: 'Sensor Data',
      code: `# Simple drift detection\nfirst_q = df['${sensorCols[0].column}'].iloc[:len(df)//4]\nlast_q = df['${sensorCols[0].column}'].iloc[3*len(df)//4:]\nprint(f"First quarter mean: {first_q.mean():.2f}")\nprint(f"Last quarter mean: {last_q.mean():.2f}")\nprint(f"Drift: {(last_q.mean() - first_q.mean()):.2f}")`,
    });
  }

  return insights;
}

function generateEcommerceInsights(semantics: SemanticResult[], data: DataFrame): DomainInsight[] {
  const insights: DomainInsight[] = [];

  const ratingCol = semantics.find(s => s.semanticType === 'rating');
  if (ratingCol) {
    const ratings = data.rows.map(r => r[ratingCol.column]).filter(v => typeof v === 'number') as number[];
    const avg = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    insights.push({
      id: 'ec-rating',
      title: 'Rating Distribution Analysis',
      description: `Average rating: ${avg.toFixed(2)}. ${avg > 4 ? 'Skewed high — consider response bias.' : avg < 2.5 ? 'Unusually low — verify data source.' : 'Distribution appears reasonable.'}`,
      severity: 'info',
      category: 'Product Analytics',
    });
  }

  return insights;
}

// ─── Main Classification Function ─────────────────────────

export function classifyDomain(data: DataFrame): DomainClassification {
  const semantics = detectSemanticTypes(data);

  // Score each domain
  const scores: Record<DomainType, number> = {
    healthcare: 0, financial: 0, iot: 0, ecommerce: 0, geospatial: 0, general: 0,
  };

  semantics.forEach(sem => {
    const weights = DOMAIN_WEIGHTS[sem.semanticType];
    if (weights) {
      Object.entries(weights).forEach(([domain, weight]) => {
        scores[domain as DomainType] += weight * sem.confidence;
      });
    }
  });

  // Default general score
  scores.general = 2;

  // Find top domain
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topDomain = sorted[0][0] as DomainType;
  const topScore = sorted[0][1];
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
  const confidence = totalScore > 0 ? Math.min(topScore / totalScore, 1) : 0;

  // Generate domain-specific insights
  let insights: DomainInsight[] = [];
  switch (topDomain) {
    case 'healthcare':
      insights = generateHealthcareInsights(semantics, data);
      break;
    case 'financial':
      insights = generateFinancialInsights(semantics, data);
      break;
    case 'iot':
      insights = generateIoTInsights(semantics, data);
      break;
    case 'ecommerce':
      insights = generateEcommerceInsights(semantics, data);
      break;
  }

  // Generate warnings for PII/PHI columns
  const warnings: DomainWarning[] = [];
  semantics.filter(s => s.isPII).forEach(s => {
    warnings.push({
      id: `pii-${s.column}`,
      column: s.column,
      type: 'pii',
      message: `"${s.column}" likely contains PII (${s.semanticType})`,
      recommendation: s.isPHI
        ? 'De-identify before sharing. Consider tokenization or k-anonymity.'
        : 'Consider masking or hashing before sharing.',
    });
  });

  semantics.filter(s => s.isPHI).forEach(s => {
    if (!warnings.some(w => w.column === s.column && w.type === 'pii')) {
      warnings.push({
        id: `phi-${s.column}`,
        column: s.column,
        type: 'phi',
        message: `"${s.column}" may contain PHI — HIPAA compliance required`,
        recommendation: 'Apply Safe Harbor de-identification method before any data sharing.',
      });
    }
  });

  const meta = DOMAIN_META[topDomain];

  return {
    domain: topDomain,
    confidence: Math.round(confidence * 100) / 100,
    label: meta.label,
    description: meta.description,
    icon: meta.icon,
    insights,
    warnings,
    semanticColumns: semantics,
  };
}
