// ─── Geospatial Service ───────────────────────────────────
// Auto-detect lat/lng, Haversine distance, coordinate anomaly flagging

import type { DataFrame } from '@/types/nexus';

export interface GeoColumnPair {
  latCol: string;
  lngCol: string;
  confidence: number;
}

export interface GeoReport {
  pairs: GeoColumnPair[];
  hasGeo: boolean;
  anomalies: GeoAnomaly[];
  insights: GeoInsight[];
}

export interface GeoAnomaly {
  row: number;
  column: string;
  value: number;
  issue: string;
}

export interface GeoInsight {
  id: string;
  title: string;
  description: string;
  code?: string;
  severity: 'info' | 'suggestion' | 'warning';
}

// ─── Lat/Lng Detection ────────────────────────────────────

const LAT_NAMES = ['lat', 'latitude', 'lat_deg', 'y', 'coord_y', 'start_lat', 'end_lat', 'pickup_lat', 'dropoff_lat'];
const LNG_NAMES = ['lng', 'lon', 'longitude', 'long', 'lng_deg', 'x', 'coord_x', 'start_lng', 'start_lon', 'end_lng', 'end_lon', 'pickup_lng', 'pickup_lon', 'dropoff_lng', 'dropoff_lon'];

export function detectGeoColumns(data: DataFrame): GeoColumnPair[] {
  const pairs: GeoColumnPair[] = [];
  const numericCols = data.columns.filter(c => c.type === 'number');

  // Name-based detection
  const latCols = numericCols.filter(c =>
    LAT_NAMES.some(n => c.name.toLowerCase().includes(n))
  );
  const lngCols = numericCols.filter(c =>
    LNG_NAMES.some(n => c.name.toLowerCase().includes(n))
  );

  for (const latCol of latCols) {
    for (const lngCol of lngCols) {
      let confidence = 0;

      // Name match
      confidence += 0.4;

      // Value range check
      const latStats = latCol.stats as { min: number; max: number } | undefined;
      const lngStats = lngCol.stats as { min: number; max: number } | undefined;

      if (latStats && latStats.min >= -90 && latStats.max <= 90) confidence += 0.3;
      if (lngStats && lngStats.min >= -180 && lngStats.max <= 180) confidence += 0.3;

      if (confidence > 0.5) {
        pairs.push({ latCol: latCol.name, lngCol: lngCol.name, confidence: Math.min(1, confidence) });
      }
    }
  }

  // Also check unnamed numeric columns by value range
  if (pairs.length === 0) {
    const candidates = numericCols.filter(c => {
      const stats = c.stats as { min: number; max: number } | undefined;
      return stats && stats.min >= -180 && stats.max <= 180;
    });

    for (let i = 0; i < candidates.length; i++) {
      for (let j = i + 1; j < candidates.length; j++) {
        const aStats = candidates[i].stats as { min: number; max: number };
        const bStats = candidates[j].stats as { min: number; max: number };

        // One should be lat range, one should be lng range
        const aIsLat = aStats.min >= -90 && aStats.max <= 90;
        const bIsLat = bStats.min >= -90 && bStats.max <= 90;
        const aIsLng = aStats.min >= -180 && aStats.max <= 180;
        const bIsLng = bStats.min >= -180 && bStats.max <= 180;

        if (aIsLat && bIsLng && !bIsLat) {
          pairs.push({ latCol: candidates[i].name, lngCol: candidates[j].name, confidence: 0.4 });
        } else if (bIsLat && aIsLng && !aIsLat) {
          pairs.push({ latCol: candidates[j].name, lngCol: candidates[i].name, confidence: 0.4 });
        }
      }
    }
  }

  return pairs.sort((a, b) => b.confidence - a.confidence);
}

// ─── Haversine Distance ───────────────────────────────────

const EARTH_RADIUS_KM = 6371;

export function haversineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

// ─── Distance Feature Creation ────────────────────────────

export function createDistanceColumn(
  data: DataFrame,
  latCol: string,
  lngCol: string,
  refLat: number,
  refLng: number,
  outputName = 'distance_km'
): { values: number[]; code: string } {
  const values = data.rows.map(row => {
    const lat = row[latCol];
    const lng = row[lngCol];
    if (typeof lat !== 'number' || typeof lng !== 'number') return 0;
    return Math.round(haversineDistance(lat, lng, refLat, refLng) * 100) / 100;
  });

  const code = `import numpy as np

def haversine(lat1, lon1, lat2, lon2):
    R = 6371  # Earth radius in km
    dlat = np.radians(lat2 - lat1)
    dlon = np.radians(lon2 - lon1)
    a = np.sin(dlat/2)**2 + np.cos(np.radians(lat1)) * np.cos(np.radians(lat2)) * np.sin(dlon/2)**2
    return R * 2 * np.arctan2(np.sqrt(a), np.sqrt(1-a))

df['${outputName}'] = haversine(
    df['${latCol}'], df['${lngCol}'],
    ${refLat}, ${refLng}
)`;

  return { values, code };
}

// ─── Anomaly Flagging ─────────────────────────────────────

export function flagGeoAnomalies(
  data: DataFrame,
  latCol: string,
  lngCol: string
): GeoAnomaly[] {
  const anomalies: GeoAnomaly[] = [];

  data.rows.forEach((row, i) => {
    const lat = row[latCol];
    const lng = row[lngCol];

    if (typeof lat === 'number') {
      if (lat < -90 || lat > 90) {
        anomalies.push({ row: i, column: latCol, value: lat, issue: `Latitude ${lat} out of range [-90, 90]` });
      }
      if (lat === 0 && typeof lng === 'number' && lng === 0) {
        anomalies.push({ row: i, column: latCol, value: lat, issue: 'Null Island (0,0) — likely missing data' });
      }
    }

    if (typeof lng === 'number') {
      if (lng < -180 || lng > 180) {
        anomalies.push({ row: i, column: lngCol, value: lng, issue: `Longitude ${lng} out of range [-180, 180]` });
      }
    }
  });

  return anomalies.slice(0, 20); // limit to 20
}

// ─── Full Geo Report ──────────────────────────────────────

export function analyzeGeospatial(data: DataFrame): GeoReport {
  const pairs = detectGeoColumns(data);
  const insights: GeoInsight[] = [];
  let anomalies: GeoAnomaly[] = [];

  if (pairs.length > 0) {
    const primary = pairs[0];
    anomalies = flagGeoAnomalies(data, primary.latCol, primary.lngCol);

    insights.push({
      id: 'geo-detected',
      title: 'Geospatial Data Detected',
      description: `Found coordinate pair: ${primary.latCol} / ${primary.lngCol} (${Math.round(primary.confidence * 100)}% confidence)`,
      severity: 'info',
    });

    if (anomalies.length > 0) {
      insights.push({
        id: 'geo-anomalies',
        title: `${anomalies.length} Coordinate Anomalies`,
        description: anomalies[0].issue,
        severity: 'warning',
      });
    }

    insights.push({
      id: 'geo-distance',
      title: 'Create Distance Feature',
      description: 'Add a Haversine distance column from a reference point (e.g., city center)',
      code: `# Example: distance from New York City\ndf['distance_to_nyc'] = haversine(df['${primary.latCol}'], df['${primary.lngCol}'], 40.7128, -74.0060)`,
      severity: 'suggestion',
    });

    insights.push({
      id: 'geo-cluster',
      title: 'Geospatial Clustering',
      description: 'Use DBSCAN with Haversine metric to find spatial clusters',
      code: `from sklearn.cluster import DBSCAN\n\ncoords = df[['${primary.latCol}', '${primary.lngCol}']].values\ndb = DBSCAN(eps=0.01, min_samples=5, metric='haversine')\ndf['geo_cluster'] = db.fit_predict(np.radians(coords))`,
      severity: 'suggestion',
    });
  }

  return {
    pairs,
    hasGeo: pairs.length > 0,
    anomalies,
    insights,
  };
}
