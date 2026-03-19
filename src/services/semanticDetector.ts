/**
 * Semantic Column Detection
 * Identifies 30+ semantic types from column names, values, and stats.
 * Goes beyond basic type detection to understand what data MEANS.
 */

import type { DataFrame, DataColumn } from '@/types/nexus';

// ─── Semantic Types ────────────────────────────────────────

export type SemanticType =
  // Identity & PII
  | 'email' | 'phone' | 'ssn' | 'credit_card' | 'ip_address' | 'uuid'
  | 'name' | 'first_name' | 'last_name' | 'full_name' | 'username'
  // Location
  | 'latitude' | 'longitude' | 'zip_code' | 'country' | 'state' | 'city' | 'address'
  // Financial
  | 'currency' | 'price' | 'revenue' | 'cost' | 'profit' | 'tax'
  // Healthcare
  | 'age' | 'weight' | 'height' | 'blood_pressure' | 'heart_rate'
  | 'temperature_body' | 'bmi' | 'diagnosis_code' | 'medication'
  // Temporal
  | 'date' | 'timestamp' | 'year' | 'month' | 'day_of_week' | 'duration'
  // IoT / Sensor
  | 'temperature_env' | 'humidity' | 'pressure' | 'voltage' | 'frequency'
  | 'acceleration' | 'sensor_id'
  // Categorical
  | 'gender' | 'boolean_flag' | 'status' | 'rating' | 'category'
  // Content
  | 'url' | 'file_path' | 'image_url'
  // Numeric
  | 'percentage' | 'count' | 'id' | 'index'
  // Fallback
  | 'unknown';

export interface SemanticResult {
  column: string;
  semanticType: SemanticType;
  confidence: number; // 0-1
  reasoning: string;
  isPII: boolean;
  isPHI: boolean;
  domain: string; // which domain this type is most associated with
}

// ─── Detection Rules ───────────────────────────────────────

interface DetectionRule {
  type: SemanticType;
  namePatterns: RegExp[];
  valuePatterns?: RegExp[];
  valueCheck?: (values: any[], col: DataColumn) => boolean;
  isPII: boolean;
  isPHI: boolean;
  domain: string;
}

const RULES: DetectionRule[] = [
  // === Identity & PII ===
  {
    type: 'email',
    namePatterns: [/email/i, /e[_-]?mail/i, /mail/i],
    valuePatterns: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/],
    isPII: true, isPHI: false, domain: 'general',
  },
  {
    type: 'phone',
    namePatterns: [/phone/i, /tel/i, /mobile/i, /cell/i, /fax/i],
    valuePatterns: [/^\+?\d[\d\s\-().]{7,15}$/],
    isPII: true, isPHI: false, domain: 'general',
  },
  {
    type: 'ssn',
    namePatterns: [/ssn/i, /social.*security/i, /ss_num/i],
    valuePatterns: [/^\d{3}-?\d{2}-?\d{4}$/],
    isPII: true, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'credit_card',
    namePatterns: [/credit.*card/i, /cc_num/i, /card.*num/i, /pan/i],
    valuePatterns: [/^\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}$/],
    isPII: true, isPHI: false, domain: 'financial',
  },
  {
    type: 'ip_address',
    namePatterns: [/ip[_\s-]?addr/i, /ip$/i, /ipv[46]/i, /client.*ip/i],
    valuePatterns: [/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/],
    isPII: true, isPHI: false, domain: 'general',
  },
  {
    type: 'uuid',
    namePatterns: [/uuid/i, /guid/i],
    valuePatterns: [/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'name',
    namePatterns: [/^name$/i, /full[_\s-]?name/i, /patient[_\s-]?name/i, /customer[_\s-]?name/i],
    isPII: true, isPHI: true, domain: 'general',
  },
  {
    type: 'first_name',
    namePatterns: [/first[_\s-]?name/i, /fname/i, /given[_\s-]?name/i],
    isPII: true, isPHI: true, domain: 'general',
  },
  {
    type: 'last_name',
    namePatterns: [/last[_\s-]?name/i, /lname/i, /surname/i, /family[_\s-]?name/i],
    isPII: true, isPHI: true, domain: 'general',
  },
  {
    type: 'username',
    namePatterns: [/user[_\s-]?name/i, /login/i, /handle/i, /screen[_\s-]?name/i],
    isPII: true, isPHI: false, domain: 'general',
  },

  // === Location ===
  {
    type: 'latitude',
    namePatterns: [/lat$/i, /latitude/i, /lat[_\s-]?coord/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v >= -90 && v <= 90);
    },
    isPII: false, isPHI: false, domain: 'geospatial',
  },
  {
    type: 'longitude',
    namePatterns: [/lon$/i, /lng$/i, /longitude/i, /lon[_\s-]?coord/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v >= -180 && v <= 180);
    },
    isPII: false, isPHI: false, domain: 'geospatial',
  },
  {
    type: 'zip_code',
    namePatterns: [/zip/i, /postal/i, /postcode/i, /pin[_\s-]?code/i],
    valuePatterns: [/^\d{5}(-\d{4})?$/, /^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i],
    isPII: true, isPHI: false, domain: 'general',
  },
  {
    type: 'country',
    namePatterns: [/country/i, /nation/i, /country[_\s-]?code/i],
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'state',
    namePatterns: [/^state$/i, /province/i, /region/i],
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'city',
    namePatterns: [/^city$/i, /town/i, /municipality/i],
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'address',
    namePatterns: [/address/i, /street/i, /addr/i],
    isPII: true, isPHI: true, domain: 'general',
  },

  // === Financial ===
  {
    type: 'currency',
    namePatterns: [/currency/i, /curr[_\s-]?code/i],
    valueCheck: (_vals, col) => col.uniqueCount <= 10,
    isPII: false, isPHI: false, domain: 'financial',
  },
  {
    type: 'price',
    namePatterns: [/price/i, /amount/i, /total/i, /subtotal/i, /unit[_\s-]?price/i],
    valueCheck: (vals) => vals.filter(v => typeof v === 'number').every(v => v >= 0),
    isPII: false, isPHI: false, domain: 'financial',
  },
  {
    type: 'revenue',
    namePatterns: [/revenue/i, /sales/i, /income/i, /earnings/i, /gross/i],
    isPII: false, isPHI: false, domain: 'financial',
  },
  {
    type: 'cost',
    namePatterns: [/cost/i, /expense/i, /fee/i, /charge/i],
    isPII: false, isPHI: false, domain: 'financial',
  },
  {
    type: 'tax',
    namePatterns: [/tax/i, /vat/i, /gst/i, /duty/i],
    isPII: false, isPHI: false, domain: 'financial',
  },

  // === Healthcare ===
  {
    type: 'age',
    namePatterns: [/^age$/i, /patient[_\s-]?age/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v >= 0 && v <= 130);
    },
    isPII: false, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'weight',
    namePatterns: [/weight/i, /mass/i, /wt$/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v > 0 && v < 500);
    },
    isPII: false, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'height',
    namePatterns: [/height/i, /ht$/i, /stature/i],
    isPII: false, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'blood_pressure',
    namePatterns: [/blood[_\s-]?press/i, /bp$/i, /systolic/i, /diastolic/i],
    isPII: false, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'heart_rate',
    namePatterns: [/heart[_\s-]?rate/i, /pulse/i, /hr$/i, /bpm/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v >= 20 && v <= 250);
    },
    isPII: false, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'temperature_body',
    namePatterns: [/body[_\s-]?temp/i, /^temp$/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      if (nums.length === 0) return false;
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      return (avg >= 95 && avg <= 107) || (avg >= 35 && avg <= 42); // F or C
    },
    isPII: false, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'bmi',
    namePatterns: [/bmi/i, /body.*mass.*index/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v >= 10 && v <= 70);
    },
    isPII: false, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'diagnosis_code',
    namePatterns: [/diag/i, /icd/i, /dx[_\s-]?code/i, /diagnosis/i],
    valuePatterns: [/^[A-Z]\d{2}(\.\d{1,4})?$/], // ICD-10 format
    isPII: false, isPHI: true, domain: 'healthcare',
  },
  {
    type: 'medication',
    namePatterns: [/medic/i, /drug/i, /rx$/i, /prescription/i, /pharma/i],
    isPII: false, isPHI: true, domain: 'healthcare',
  },

  // === IoT / Sensor ===
  {
    type: 'temperature_env',
    namePatterns: [/temp[_\s-]?(?:c|f|sensor|ambient|env)/i, /temperature/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      if (nums.length === 0) return false;
      const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
      return avg >= -50 && avg <= 150; // reasonable environmental range
    },
    isPII: false, isPHI: false, domain: 'iot',
  },
  {
    type: 'humidity',
    namePatterns: [/humid/i, /rh$/i, /moisture/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v >= 0 && v <= 100);
    },
    isPII: false, isPHI: false, domain: 'iot',
  },
  {
    type: 'pressure',
    namePatterns: [/pressure/i, /atm/i, /pascal/i, /bar$/i, /psi/i],
    isPII: false, isPHI: false, domain: 'iot',
  },
  {
    type: 'voltage',
    namePatterns: [/volt/i, /voltage/i, /^v$/i],
    isPII: false, isPHI: false, domain: 'iot',
  },
  {
    type: 'frequency',
    namePatterns: [/freq/i, /hertz/i, /hz$/i],
    isPII: false, isPHI: false, domain: 'iot',
  },
  {
    type: 'acceleration',
    namePatterns: [/accel/i, /^g$/i, /gyro/i, /acc[_xyz]/i],
    isPII: false, isPHI: false, domain: 'iot',
  },
  {
    type: 'sensor_id',
    namePatterns: [/sensor[_\s-]?id/i, /device[_\s-]?id/i, /node[_\s-]?id/i],
    isPII: false, isPHI: false, domain: 'iot',
  },

  // === Categorical ===
  {
    type: 'gender',
    namePatterns: [/gender/i, /sex$/i],
    valueCheck: (_vals, col) => col.uniqueCount <= 5,
    isPII: true, isPHI: true, domain: 'general',
  },
  {
    type: 'boolean_flag',
    namePatterns: [/^is[_\s]/i, /^has[_\s]/i, /^can[_\s]/i, /flag/i, /active/i, /enabled/i],
    valueCheck: (_vals, col) => col.uniqueCount <= 3,
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'status',
    namePatterns: [/status/i, /state/i, /stage/i, /phase/i],
    valueCheck: (_vals, col) => col.uniqueCount <= 15,
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'rating',
    namePatterns: [/rating/i, /score/i, /stars/i, /review/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v >= 0 && v <= 10);
    },
    isPII: false, isPHI: false, domain: 'ecommerce',
  },

  // === Content ===
  {
    type: 'url',
    namePatterns: [/url/i, /link/i, /href/i, /website/i],
    valuePatterns: [/^https?:\/\//],
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'file_path',
    namePatterns: [/path/i, /file[_\s-]?name/i, /filepath/i],
    valuePatterns: [/^[\/\\]/, /^[A-Z]:\\/],
    isPII: false, isPHI: false, domain: 'general',
  },

  // === Numeric ===
  {
    type: 'percentage',
    namePatterns: [/percent/i, /pct$/i, /rate$/i, /ratio/i],
    valueCheck: (vals) => {
      const nums = vals.filter(v => typeof v === 'number');
      return nums.length > 0 && nums.every(v => v >= 0 && v <= 100);
    },
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'count',
    namePatterns: [/count/i, /qty/i, /quantity/i, /num[_\s-]?of/i, /total[_\s-]?count/i],
    valueCheck: (vals) => vals.filter(v => typeof v === 'number').every(v => Number.isInteger(v) && v >= 0),
    isPII: false, isPHI: false, domain: 'general',
  },
  {
    type: 'id',
    namePatterns: [/^id$/i, /_id$/i, /^pk$/i, /^key$/i, /^index$/i],
    isPII: false, isPHI: false, domain: 'general',
  },
];

// ─── Main Detection Function ──────────────────────────────

export function detectSemanticTypes(data: DataFrame): SemanticResult[] {
  const results: SemanticResult[] = [];

  for (const col of data.columns) {
    const values = data.rows.map(r => r[col.name]).filter(v => v !== null && v !== undefined);
    const sampleValues = values.slice(0, 100);
    const stringValues = sampleValues.map(v => String(v));

    let bestMatch: { rule: DetectionRule; confidence: number; reasoning: string } | null = null;

    for (const rule of RULES) {
      let confidence = 0;
      const reasons: string[] = [];

      // Check column name match
      const nameMatch = rule.namePatterns.some(p => p.test(col.name));
      if (nameMatch) {
        confidence += 0.5;
        reasons.push('Column name matches pattern');
      }

      // Check value patterns
      if (rule.valuePatterns && stringValues.length > 0) {
        const matchCount = stringValues.filter(v =>
          rule.valuePatterns!.some(p => p.test(v))
        ).length;
        const matchRatio = matchCount / stringValues.length;
        if (matchRatio >= 0.7) {
          confidence += 0.4;
          reasons.push(`${Math.round(matchRatio * 100)}% of values match format`);
        } else if (matchRatio >= 0.3) {
          confidence += 0.2;
          reasons.push(`${Math.round(matchRatio * 100)}% of values match format`);
        }
      }

      // Check value validation
      if (rule.valueCheck && sampleValues.length > 0) {
        if (rule.valueCheck(sampleValues, col)) {
          confidence += 0.3;
          reasons.push('Values within expected range');
        }
      }

      // Boost if both name and value match
      if (nameMatch && confidence > 0.5) {
        confidence = Math.min(confidence + 0.1, 1.0);
      }

      if (confidence > 0.4 && (!bestMatch || confidence > bestMatch.confidence)) {
        bestMatch = { rule, confidence, reasoning: reasons.join('; ') };
      }
    }

    results.push({
      column: col.name,
      semanticType: bestMatch?.rule.type ?? 'unknown',
      confidence: bestMatch?.confidence ?? 0,
      reasoning: bestMatch?.reasoning ?? 'No matching pattern',
      isPII: bestMatch?.rule.isPII ?? false,
      isPHI: bestMatch?.rule.isPHI ?? false,
      domain: bestMatch?.rule.domain ?? 'general',
    });
  }

  return results;
}
