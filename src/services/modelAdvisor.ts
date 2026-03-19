// ─── Smart Model Advisor ─────────────────────────────────
// Data-driven algorithm recommendation instead of hardcoded

import type { DataFrame } from '@/types/nexus';

export interface ModelScore {
  algorithm: string;
  category: 'classification' | 'regression' | 'clustering' | 'anomaly';
  suitabilityScore: number;
  description: string;
  pros: string[];
  cons: string[];
  sampleCode: string;
  reasoning: string[];
}

interface DataProfile {
  rowCount: number;
  featureCount: number;
  numericCount: number;
  categoricalCount: number;
  missingPct: number;
  targetType: 'numeric' | 'binary' | 'multiclass' | 'none';
  targetCardinality: number;
  classImbalance: number; // ratio of majority to minority
  highCardinality: boolean;
  rowFeatureRatio: number;
}

// ─── Core Analysis ────────────────────────────────────────

export function analyzeModelFit(
  data: DataFrame,
  targetColumn?: string
): ModelScore[] {
  const profile = buildProfile(data, targetColumn);
  const candidates = getCandidates(profile);

  // Score each candidate
  const scored: ModelScore[] = candidates.map(model => {
    const score = computeScore(model, profile);
    return { ...model, suitabilityScore: Math.round(score * 100) / 100 };
  });

  // Sort by score descending, return top 5
  return scored.sort((a, b) => b.suitabilityScore - a.suitabilityScore).slice(0, 5);
}

// ─── Data Profiling ───────────────────────────────────────

function buildProfile(data: DataFrame, targetColumn?: string): DataProfile {
  const numericCols = data.columns.filter(c => c.type === 'number');
  const categoricalCols = data.columns.filter(c => c.type === 'category' || c.type === 'string');
  const totalNulls = data.columns.reduce((sum, c) => sum + c.nullCount, 0);
  const totalCells = data.rowCount * data.columnCount;
  const missingPct = totalCells > 0 ? (totalNulls / totalCells) * 100 : 0;

  let targetType: DataProfile['targetType'] = 'none';
  let targetCardinality = 0;
  let classImbalance = 1;

  if (targetColumn) {
    const tc = data.columns.find(c => c.name === targetColumn);
    if (tc) {
      targetCardinality = tc.uniqueCount;
      if (tc.type === 'number' && tc.uniqueCount > 10) {
        targetType = 'numeric';
      } else if (tc.type === 'boolean' || tc.uniqueCount === 2) {
        targetType = 'binary';
      } else if (tc.uniqueCount <= 10) {
        targetType = 'multiclass';
      }

      // Check class imbalance
      if (tc.type === 'category' && tc.stats && 'topValues' in tc.stats) {
        const counts = tc.stats.topValues.map(v => v.count);
        if (counts.length >= 2) {
          classImbalance = Math.max(...counts) / Math.min(...counts);
        }
      }
      if (tc.type === 'boolean') {
        const trueCount = data.rows.filter(r => r[targetColumn] === true).length;
        const falseCount = data.rowCount - trueCount;
        classImbalance = Math.max(trueCount, falseCount) / Math.max(1, Math.min(trueCount, falseCount));
      }
    }
  }

  const highCardinality = categoricalCols.some(c => c.uniqueCount > 50);

  return {
    rowCount: data.rowCount,
    featureCount: data.columnCount - (targetColumn ? 1 : 0),
    numericCount: numericCols.length,
    categoricalCount: categoricalCols.length,
    missingPct,
    targetType,
    targetCardinality,
    classImbalance,
    highCardinality,
    rowFeatureRatio: data.rowCount / Math.max(1, data.columnCount),
  };
}

// ─── Candidate Models ─────────────────────────────────────

function getCandidates(profile: DataProfile): ModelScore[] {
  const models: ModelScore[] = [];

  if (profile.targetType === 'binary' || profile.targetType === 'multiclass') {
    // Classification models
    models.push(
      {
        algorithm: 'Random Forest Classifier',
        category: 'classification',
        suitabilityScore: 0,
        description: 'Ensemble of decision trees with bagging. Great all-rounder.',
        pros: ['Handles mixed types', 'Robust to outliers', 'Built-in feature importance', 'Handles missing values natively'],
        cons: ['Can overfit with many trees', 'Less interpretable than single tree', 'Slower for very large datasets'],
        sampleCode: `from sklearn.ensemble import RandomForestClassifier\nfrom sklearn.model_selection import train_test_split\n\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)\nrf = RandomForestClassifier(n_estimators=100, random_state=42)\nrf.fit(X_train, y_train)\nprint(f"Accuracy: {rf.score(X_test, y_test):.4f}")`,
        reasoning: [],
      },
      {
        algorithm: 'XGBoost Classifier',
        category: 'classification',
        suitabilityScore: 0,
        description: 'Gradient boosted trees. Often best-in-class for tabular data.',
        pros: ['State-of-the-art performance', 'Built-in regularization', 'Handles missing values', 'Fast training'],
        cons: ['Requires tuning', 'Less interpretable', 'Can overfit on small datasets'],
        sampleCode: `from xgboost import XGBClassifier\n\nxgb = XGBClassifier(n_estimators=200, max_depth=6, learning_rate=0.1, random_state=42)\nxgb.fit(X_train, y_train)\nprint(f"Accuracy: {xgb.score(X_test, y_test):.4f}")`,
        reasoning: [],
      },
      {
        algorithm: 'Logistic Regression',
        category: 'classification',
        suitabilityScore: 0,
        description: 'Linear model for classification. Fast, interpretable baseline.',
        pros: ['Very fast', 'Highly interpretable', 'Works well with scaled features', 'Probabilistic output'],
        cons: ['Linear decision boundary', 'Needs feature scaling', 'Requires encoding categoricals'],
        sampleCode: `from sklearn.linear_model import LogisticRegression\nfrom sklearn.preprocessing import StandardScaler\n\nscaler = StandardScaler()\nX_train_s = scaler.fit_transform(X_train)\nX_test_s = scaler.transform(X_test)\nlr = LogisticRegression(max_iter=1000)\nlr.fit(X_train_s, y_train)\nprint(f"Accuracy: {lr.score(X_test_s, y_test):.4f}")`,
        reasoning: [],
      },
      {
        algorithm: 'LightGBM Classifier',
        category: 'classification',
        suitabilityScore: 0,
        description: 'Fast gradient boosting. Handles categoricals natively.',
        pros: ['Very fast training', 'Handles categoricals natively', 'Low memory', 'Great for large datasets'],
        cons: ['Sensitive to small datasets', 'Leaf-wise growth can overfit'],
        sampleCode: `from lightgbm import LGBMClassifier\n\nlgbm = LGBMClassifier(n_estimators=200, num_leaves=31, learning_rate=0.1)\nlgbm.fit(X_train, y_train, categorical_feature='auto')\nprint(f"Accuracy: {lgbm.score(X_test, y_test):.4f}")`,
        reasoning: [],
      },
      {
        algorithm: 'K-Nearest Neighbors',
        category: 'classification',
        suitabilityScore: 0,
        description: 'Instance-based learning. Simple, no training phase.',
        pros: ['No training phase', 'Simple to understand', 'Good for small datasets', 'Non-parametric'],
        cons: ['Slow prediction for large datasets', 'Sensitive to feature scaling', 'Curse of dimensionality'],
        sampleCode: `from sklearn.neighbors import KNeighborsClassifier\n\nknn = KNeighborsClassifier(n_neighbors=5)\nknn.fit(X_train_s, y_train)\nprint(f"Accuracy: {knn.score(X_test_s, y_test):.4f}")`,
        reasoning: [],
      },
    );
  }

  if (profile.targetType === 'numeric') {
    // Regression models
    models.push(
      {
        algorithm: 'Random Forest Regressor',
        category: 'regression',
        suitabilityScore: 0,
        description: 'Ensemble of decision trees for continuous targets.',
        pros: ['Handles non-linear relationships', 'Robust to outliers', 'Feature importance'],
        cons: ['Cannot extrapolate', 'Memory-heavy', 'Less interpretable'],
        sampleCode: `from sklearn.ensemble import RandomForestRegressor\n\nrf = RandomForestRegressor(n_estimators=100, random_state=42)\nrf.fit(X_train, y_train)\nprint(f"R²: {rf.score(X_test, y_test):.4f}")`,
        reasoning: [],
      },
      {
        algorithm: 'XGBoost Regressor',
        category: 'regression',
        suitabilityScore: 0,
        description: 'Gradient boosted trees for regression. Best-in-class tabular performance.',
        pros: ['State-of-the-art for tabular', 'Handles missing data', 'Built-in regularization'],
        cons: ['Requires hyperparameter tuning', 'Can overfit small datasets'],
        sampleCode: `from xgboost import XGBRegressor\n\nxgb = XGBRegressor(n_estimators=200, max_depth=6, learning_rate=0.1)\nxgb.fit(X_train, y_train)\nprint(f"R²: {xgb.score(X_test, y_test):.4f}")`,
        reasoning: [],
      },
      {
        algorithm: 'Linear Regression',
        category: 'regression',
        suitabilityScore: 0,
        description: 'Simple linear model. Fast baseline with full interpretability.',
        pros: ['Very fast', 'Fully interpretable coefficients', 'No hyperparameters'],
        cons: ['Assumes linear relationships', 'Sensitive to outliers', 'Needs scaled features'],
        sampleCode: `from sklearn.linear_model import LinearRegression\n\nlr = LinearRegression()\nlr.fit(X_train, y_train)\nprint(f"R²: {lr.score(X_test, y_test):.4f}")`,
        reasoning: [],
      },
      {
        algorithm: 'Ridge Regression',
        category: 'regression',
        suitabilityScore: 0,
        description: 'Linear regression with L2 regularization. Prevents overfitting.',
        pros: ['Handles multicollinearity', 'Regularization prevents overfitting', 'Fast'],
        cons: ['Still linear', 'Feature scaling required'],
        sampleCode: `from sklearn.linear_model import Ridge\n\nridge = Ridge(alpha=1.0)\nridge.fit(X_train_s, y_train)\nprint(f"R²: {ridge.score(X_test_s, y_test):.4f}")`,
        reasoning: [],
      },
      {
        algorithm: 'SVR (Support Vector Regression)',
        category: 'regression',
        suitabilityScore: 0,
        description: 'Kernel-based regression. Good for small, complex datasets.',
        pros: ['Handles non-linear data', 'Effective in high dimensions', 'Controlled by C and kernel params'],
        cons: ['Slow on large datasets', 'Sensitive to scaling', 'Hard to interpret'],
        sampleCode: `from sklearn.svm import SVR\n\nsvr = SVR(kernel='rbf', C=1.0)\nsvr.fit(X_train_s, y_train)\nprint(f"R²: {svr.score(X_test_s, y_test):.4f}")`,
        reasoning: [],
      },
    );
  }

  if (profile.targetType === 'none') {
    // Unsupervised / clustering
    models.push(
      {
        algorithm: 'K-Means Clustering',
        category: 'clustering',
        suitabilityScore: 0,
        description: 'Partition data into K clusters. Fast and scalable.',
        pros: ['Very fast', 'Scalable', 'Easy to interpret', 'Works well with scaled numeric data'],
        cons: ['Assumes spherical clusters', 'Need to specify K', 'Sensitive to outliers'],
        sampleCode: `from sklearn.cluster import KMeans\nfrom sklearn.preprocessing import StandardScaler\n\nscaler = StandardScaler()\nX_scaled = scaler.fit_transform(df_numeric)\nkmeans = KMeans(n_clusters=3, random_state=42, n_init=10)\ndf['cluster'] = kmeans.fit_predict(X_scaled)\nprint(f"Inertia: {kmeans.inertia_:.2f}")`,
        reasoning: [],
      },
      {
        algorithm: 'DBSCAN',
        category: 'clustering',
        suitabilityScore: 0,
        description: 'Density-based clustering. Finds arbitrarily shaped clusters.',
        pros: ['No need to specify K', 'Finds arbitrary cluster shapes', 'Detects outliers as noise'],
        cons: ['Sensitive to epsilon and min_samples', 'Struggles with varying densities', 'Not ideal for high dimensions'],
        sampleCode: `from sklearn.cluster import DBSCAN\n\ndbscan = DBSCAN(eps=0.5, min_samples=5)\ndf['cluster'] = dbscan.fit_predict(X_scaled)\nprint(f"Clusters found: {len(set(df['cluster'])) - (1 if -1 in df['cluster'].values else 0)}")`,
        reasoning: [],
      },
      {
        algorithm: 'Isolation Forest',
        category: 'anomaly',
        suitabilityScore: 0,
        description: 'Anomaly detection. Isolates outliers efficiently.',
        pros: ['Fast training', 'Handles high dimensions', 'Unsupervised'],
        cons: ['Binary output only (normal/anomaly)', 'Assumes anomalies are rare'],
        sampleCode: `from sklearn.ensemble import IsolationForest\n\nifo = IsolationForest(contamination=0.05, random_state=42)\ndf['anomaly'] = ifo.fit_predict(X_scaled)\nprint(f"Anomalies detected: {(df['anomaly'] == -1).sum()}")`,
        reasoning: [],
      },
      {
        algorithm: 'PCA (Dimensionality Reduction)',
        category: 'clustering',
        suitabilityScore: 0,
        description: 'Reduce dimensions while preserving variance. Great for visualization.',
        pros: ['Reduces dimensionality', 'Captures most variance', 'Speeds up downstream models'],
        cons: ['Linear only', 'Hard to interpret components', 'Loses some information'],
        sampleCode: `from sklearn.decomposition import PCA\n\npca = PCA(n_components=2)\nX_pca = pca.fit_transform(X_scaled)\nprint(f"Explained variance: {pca.explained_variance_ratio_.sum():.2%}")`,
        reasoning: [],
      },
    );
  }

  return models;
}

// ─── Scoring Logic ────────────────────────────────────────

function computeScore(model: ModelScore, profile: DataProfile): number {
  let score = 50; // base
  const reasons: string[] = [];

  const isTreeBased = ['Random Forest', 'XGBoost', 'LightGBM', 'Isolation Forest'].some(t =>
    model.algorithm.includes(t)
  );
  const isLinear = ['Linear', 'Logistic', 'Ridge', 'SVR'].some(t => model.algorithm.includes(t));
  const isKNN = model.algorithm.includes('KNN') || model.algorithm.includes('K-Nearest');

  // Row count scoring
  if (profile.rowCount > 5000) {
    if (isTreeBased) { score += 15; reasons.push('Large dataset favors tree-based models'); }
    if (model.algorithm.includes('LightGBM')) { score += 5; reasons.push('LightGBM excels with large datasets'); }
    if (isKNN) { score -= 15; reasons.push('KNN prediction slow on large datasets'); }
    if (model.algorithm.includes('SVR') || model.algorithm.includes('SVM')) { score -= 10; reasons.push('SVM scales poorly with dataset size'); }
  } else if (profile.rowCount < 500) {
    if (isLinear) { score += 10; reasons.push('Small dataset → simpler models preferred'); }
    if (isKNN) { score += 5; reasons.push('KNN works well with small datasets'); }
    if (model.algorithm.includes('XGBoost') || model.algorithm.includes('LightGBM')) {
      score -= 10; reasons.push('Boosting can overfit small datasets');
    }
  }

  // Feature ratio
  if (profile.rowFeatureRatio < 10) {
    if (model.algorithm.includes('Ridge')) { score += 10; reasons.push('Low row/feature ratio → regularization helps'); }
    if (isLinear && !model.algorithm.includes('Ridge')) { score -= 5; reasons.push('Too few samples per feature for unregularized models'); }
  }

  // Missing data
  if (profile.missingPct > 10) {
    if (isTreeBased) { score += 10; reasons.push('Tree-based models handle missing values natively'); }
    if (isLinear || isKNN) { score -= 10; reasons.push('Linear/KNN models need complete data → imputation required'); }
  }

  // Categorical features
  if (profile.categoricalCount > profile.numericCount) {
    if (isTreeBased) { score += 10; reasons.push('Many categoricals → tree-based models handle them well'); }
    if (model.algorithm.includes('LightGBM')) { score += 5; reasons.push('LightGBM handles categoricals natively'); }
    if (isLinear) { score -= 5; reasons.push('Categoricals need encoding for linear models'); }
  }

  // Class imbalance
  if (profile.classImbalance > 3 && (profile.targetType === 'binary' || profile.targetType === 'multiclass')) {
    if (isTreeBased) { score += 5; reasons.push('Tree models handle class imbalance with class_weight'); }
    if (isLinear) { score -= 5; reasons.push('Linear models more sensitive to class imbalance'); }
  }

  // High cardinality
  if (profile.highCardinality) {
    if (isTreeBased) { score += 5; reasons.push('Tree-based models handle high cardinality well'); }
    if (isKNN) { score -= 10; reasons.push('High cardinality problematic for KNN'); }
  }

  // Clustering - specific boosts
  if (profile.targetType === 'none') {
    if (model.algorithm.includes('K-Means') && profile.numericCount > 2) {
      score += 10; reasons.push('Good numeric feature coverage for K-Means');
    }
    if (model.algorithm.includes('PCA') && profile.featureCount > 5) {
      score += 10; reasons.push('Many features → PCA useful for dimensionality reduction');
    }
    if (model.algorithm.includes('Isolation') && profile.rowCount > 1000) {
      score += 10; reasons.push('Sufficient data for anomaly detection');
    }
  }

  model.reasoning = reasons;
  return Math.max(10, Math.min(99, score));
}

// ─── Quick Summary ────────────────────────────────────────

export function getTaskType(data: DataFrame, targetColumn?: string): string {
  if (!targetColumn) return 'Unsupervised Learning (no target specified)';
  const tc = data.columns.find(c => c.name === targetColumn);
  if (!tc) return 'Unknown';
  if (tc.type === 'number' && tc.uniqueCount > 10) return 'Regression';
  if (tc.type === 'boolean' || tc.uniqueCount === 2) return 'Binary Classification';
  if (tc.uniqueCount <= 10) return 'Multi-class Classification';
  return 'Regression';
}
