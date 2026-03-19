/**
 * Privacy Scanner
 * Scans DataFrame for PII/PHI/sensitive data and generates a compliance report.
 * Provides actionable recommendations for data protection.
 */

import type { DataFrame } from '@/types/nexus';
import { detectSemanticTypes, type SemanticType } from './semanticDetector';

// ─── Privacy Types ────────────────────────────────────────

export type PrivacySeverity = 'low' | 'medium' | 'high' | 'critical';
export type PrivacyCategory = 'pii' | 'phi' | 'financial' | 'location' | 'behavioral';

export interface PrivacyFinding {
  id: string;
  column: string;
  semanticType: SemanticType;
  category: PrivacyCategory;
  severity: PrivacySeverity;
  label: string;
  description: string;
  regulation: string; // GDPR, HIPAA, PCI-DSS, etc.
  recommendation: string;
  sampleCount: number; // how many non-null values
}

export interface PrivacyReport {
  overallRisk: PrivacySeverity;
  riskScore: number; // 0-100
  findings: PrivacyFinding[];
  summary: string;
  regulations: string[]; // applicable regulations
  anonymizationSteps: AnonymizationStep[];
}

export interface AnonymizationStep {
  column: string;
  method: string;
  description: string;
  code: string;
}

// ─── Severity & Regulation Mapping ─────────────────────────

const PRIVACY_MAP: Record<string, {
  severity: PrivacySeverity;
  category: PrivacyCategory;
  label: string;
  regulation: string;
  recommendation: string;
  anonymizationMethod: string;
  anonymizationCode: (col: string) => string;
}> = {
  ssn: {
    severity: 'critical', category: 'pii',
    label: 'Social Security Number',
    regulation: 'HIPAA, GDPR',
    recommendation: 'Remove or replace with tokenized identifiers. Never store in plain text.',
    anonymizationMethod: 'Tokenization',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].apply(lambda x: hashlib.sha256(str(x).encode()).hexdigest()[:12])`,
  },
  credit_card: {
    severity: 'critical', category: 'financial',
    label: 'Credit Card Number',
    regulation: 'PCI-DSS',
    recommendation: 'Mask to last 4 digits only. Full numbers should never be stored.',
    anonymizationMethod: 'Masking',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].astype(str).str[-4:].apply(lambda x: f'****-****-****-{x}')`,
  },
  email: {
    severity: 'high', category: 'pii',
    label: 'Email Address',
    regulation: 'GDPR, CCPA',
    recommendation: 'Hash or use domain-only for analytics. Full emails are PII.',
    anonymizationMethod: 'Domain extraction',
    anonymizationCode: (col) => `df['${col}_domain'] = df['${col}'].str.split('@').str[1]\ndf.drop('${col}', axis=1, inplace=True)`,
  },
  phone: {
    severity: 'high', category: 'pii',
    label: 'Phone Number',
    regulation: 'GDPR, TCPA',
    recommendation: 'Remove or hash. Consider keeping only country code for geographic analysis.',
    anonymizationMethod: 'Hashing',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].apply(lambda x: hashlib.md5(str(x).encode()).hexdigest()[:10])`,
  },
  name: {
    severity: 'high', category: 'pii',
    label: 'Personal Name',
    regulation: 'GDPR, HIPAA',
    recommendation: 'Replace with pseudonyms or remove entirely.',
    anonymizationMethod: 'Pseudonymization',
    anonymizationCode: (col) => `df['${col}'] = [f'Person_{i}' for i in range(len(df))]`,
  },
  first_name: {
    severity: 'high', category: 'pii',
    label: 'First Name',
    regulation: 'GDPR, HIPAA',
    recommendation: 'Replace with pseudonyms or remove entirely.',
    anonymizationMethod: 'Pseudonymization',
    anonymizationCode: (col) => `df['${col}'] = [f'FN_{i}' for i in range(len(df))]`,
  },
  last_name: {
    severity: 'high', category: 'pii',
    label: 'Last Name',
    regulation: 'GDPR, HIPAA',
    recommendation: 'Replace with pseudonyms or remove entirely.',
    anonymizationMethod: 'Pseudonymization',
    anonymizationCode: (col) => `df['${col}'] = [f'LN_{i}' for i in range(len(df))]`,
  },
  username: {
    severity: 'medium', category: 'pii',
    label: 'Username',
    regulation: 'GDPR',
    recommendation: 'Hash if not needed for analysis.',
    anonymizationMethod: 'Hashing',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].apply(lambda x: hashlib.sha256(str(x).encode()).hexdigest()[:8])`,
  },
  ip_address: {
    severity: 'medium', category: 'pii',
    label: 'IP Address',
    regulation: 'GDPR',
    recommendation: 'Truncate to subnet (/24) for geographic analysis without identifying individuals.',
    anonymizationMethod: 'Subnet truncation',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].apply(lambda x: '.'.join(str(x).split('.')[:3]) + '.0')`,
  },
  address: {
    severity: 'high', category: 'location',
    label: 'Street Address',
    regulation: 'GDPR, HIPAA',
    recommendation: 'Generalize to city/region level only.',
    anonymizationMethod: 'Generalization',
    anonymizationCode: (col) => `# Replace with city-level data or remove\ndf.drop('${col}', axis=1, inplace=True)`,
  },
  zip_code: {
    severity: 'medium', category: 'location',
    label: 'ZIP/Postal Code',
    regulation: 'HIPAA Safe Harbor',
    recommendation: 'HIPAA Safe Harbor: truncate to 3-digit prefix for populations > 20,000.',
    anonymizationMethod: 'Truncation',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].astype(str).str[:3]`,
  },
  gender: {
    severity: 'low', category: 'pii',
    label: 'Gender',
    regulation: 'GDPR',
    recommendation: 'Low risk alone, but combined with other fields can enable re-identification.',
    anonymizationMethod: 'Keep with caution',
    anonymizationCode: (col) => `# Gender is low-risk alone but monitor quasi-identifiers\n# No action needed for '${col}' unless combined with age+zip`,
  },
  age: {
    severity: 'medium', category: 'phi',
    label: 'Age',
    regulation: 'HIPAA',
    recommendation: 'HIPAA: Ages over 89 should be grouped as 90+.',
    anonymizationMethod: 'Bucketing',
    anonymizationCode: (col) => `df['${col}'] = pd.cut(df['${col}'], bins=[0,18,30,50,65,89,200], labels=['<18','18-30','30-50','50-65','65-89','90+'])`,
  },
  diagnosis_code: {
    severity: 'critical', category: 'phi',
    label: 'Diagnosis Code',
    regulation: 'HIPAA',
    recommendation: 'Diagnosis codes are PHI. Generalize to category level (first 3 chars of ICD-10).',
    anonymizationMethod: 'Generalization',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].astype(str).str[:3]  # ICD-10 category level`,
  },
  medication: {
    severity: 'high', category: 'phi',
    label: 'Medication',
    regulation: 'HIPAA',
    recommendation: 'Medication data is PHI. Generalize to drug class if possible.',
    anonymizationMethod: 'Generalization',
    anonymizationCode: (col) => `# Map '${col}' to drug classes using a lookup table\n# df['drug_class'] = df['${col}'].map(drug_class_lookup)`,
  },
  blood_pressure: {
    severity: 'medium', category: 'phi',
    label: 'Blood Pressure',
    regulation: 'HIPAA',
    recommendation: 'Vital signs are PHI when linked to patient identifiers.',
    anonymizationMethod: 'Bucketing',
    anonymizationCode: (col) => `# Categorize into clinical ranges\ndf['${col}_category'] = pd.cut(df['${col}'], bins=[0,90,120,140,200], labels=['Low','Normal','Elevated','High'])`,
  },
  heart_rate: {
    severity: 'medium', category: 'phi',
    label: 'Heart Rate',
    regulation: 'HIPAA',
    recommendation: 'Vital signs are PHI when linked to patient identifiers.',
    anonymizationMethod: 'Bucketing',
    anonymizationCode: (col) => `df['${col}_range'] = pd.cut(df['${col}'], bins=[0,60,100,200], labels=['Brady','Normal','Tachy'])`,
  },
  latitude: {
    severity: 'medium', category: 'location',
    label: 'Latitude',
    regulation: 'GDPR',
    recommendation: 'Round to 2 decimal places (~1km accuracy) to prevent precise location tracking.',
    anonymizationMethod: 'Rounding',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].round(2)  # ~1.1km accuracy`,
  },
  longitude: {
    severity: 'medium', category: 'location',
    label: 'Longitude',
    regulation: 'GDPR',
    recommendation: 'Round to 2 decimal places (~1km accuracy) to prevent precise location tracking.',
    anonymizationMethod: 'Rounding',
    anonymizationCode: (col) => `df['${col}'] = df['${col}'].round(2)  # ~1.1km accuracy`,
  },
};

// ─── Main Scanner ──────────────────────────────────────────

export function scanPrivacy(data: DataFrame): PrivacyReport {
  const semantics = detectSemanticTypes(data);
  const findings: PrivacyFinding[] = [];
  const anonymizationSteps: AnonymizationStep[] = [];
  const regulationSet = new Set<string>();

  for (const sem of semantics) {
    const mapping = PRIVACY_MAP[sem.semanticType];
    if (!mapping) continue;
    if (sem.confidence < 0.3) continue; // too low confidence to flag

    const nonNullCount = data.rows.filter(r => r[sem.column] !== null && r[sem.column] !== undefined).length;

    findings.push({
      id: `pf-${sem.column}`,
      column: sem.column,
      semanticType: sem.semanticType,
      category: mapping.category,
      severity: mapping.severity,
      label: mapping.label,
      description: `Column "${sem.column}" appears to contain ${mapping.label} data (${Math.round(sem.confidence * 100)}% confidence).`,
      regulation: mapping.regulation,
      recommendation: mapping.recommendation,
      sampleCount: nonNullCount,
    });

    mapping.regulation.split(', ').forEach(r => regulationSet.add(r));

    anonymizationSteps.push({
      column: sem.column,
      method: mapping.anonymizationMethod,
      description: `${mapping.anonymizationMethod} for ${mapping.label} in "${sem.column}"`,
      code: mapping.anonymizationCode(sem.column),
    });
  }

  // Calculate risk score
  const severityScores: Record<PrivacySeverity, number> = { low: 5, medium: 15, high: 30, critical: 50 };
  const rawScore = findings.reduce((sum, f) => sum + severityScores[f.severity], 0);
  const riskScore = Math.min(rawScore, 100);

  let overallRisk: PrivacySeverity = 'low';
  if (riskScore >= 70) overallRisk = 'critical';
  else if (riskScore >= 40) overallRisk = 'high';
  else if (riskScore >= 20) overallRisk = 'medium';

  const critCount = findings.filter(f => f.severity === 'critical').length;
  const highCount = findings.filter(f => f.severity === 'high').length;

  let summary = '';
  if (findings.length === 0) {
    summary = 'No sensitive data detected. Dataset appears safe for sharing.';
  } else {
    summary = `Found ${findings.length} sensitive column(s)${critCount > 0 ? ` including ${critCount} critical` : ''}${highCount > 0 ? ` and ${highCount} high-severity` : ''}. ${anonymizationSteps.length} anonymization step(s) recommended.`;
  }

  return {
    overallRisk,
    riskScore,
    findings,
    summary,
    regulations: [...regulationSet],
    anonymizationSteps,
  };
}
