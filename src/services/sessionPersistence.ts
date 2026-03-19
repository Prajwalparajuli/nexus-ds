// ─── Session Persistence ──────────────────────────────────
// localStorage-based save/restore for session state

import type { SessionState } from '@/types/nexus';

const STORAGE_KEY = 'nexus-ds-session';
const MAX_ROWS_TO_PERSIST = 5000; // Limit data size for localStorage

export function saveSession(state: SessionState): boolean {
  try {
    // Create a lightweight copy for persistence
    const serializable: Partial<SessionState> & { _version: number } = {
      _version: 1,
      id: state.id,
      name: state.name,
      createdAt: state.createdAt,
      updatedAt: Date.now(),
      dataSource: state.dataSource,
      currentStep: state.currentStep,
      issues: state.issues,
      features: state.features,
      modelRecommendations: state.modelRecommendations,
      // Limit data size — don't persist huge datasets
      currentData: state.currentData ? {
        ...state.currentData,
        rows: state.currentData.rows.slice(0, MAX_ROWS_TO_PERSIST),
        rowCount: Math.min(state.currentData.rowCount, MAX_ROWS_TO_PERSIST),
      } : null,
      originalData: state.originalData ? {
        ...state.originalData,
        rows: state.originalData.rows.slice(0, MAX_ROWS_TO_PERSIST),
        rowCount: Math.min(state.originalData.rowCount, MAX_ROWS_TO_PERSIST),
      } : null,
      lineage: state.lineage.slice(-20), // Keep last 20 lineage states
      charts: state.charts,
      isProcessing: false,
    };

    const json = JSON.stringify(serializable);
    
    // Check localStorage quota (~5MB typically)
    if (json.length > 4 * 1024 * 1024) {
      console.warn('Session too large to persist, skipping data rows');
      // Retry without rows
      serializable.currentData = state.currentData ? {
        ...state.currentData,
        rows: [],
        rowCount: 0,
      } : null;
      serializable.originalData = null;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
    } else {
      localStorage.setItem(STORAGE_KEY, json);
    }

    return true;
  } catch (e) {
    console.warn('Failed to persist session:', e);
    return false;
  }
}

export function loadSession(): SessionState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed._version || !parsed.id) return null;

    // Remove internal version field
    delete parsed._version;

    return parsed as SessionState;
  } catch (e) {
    console.warn('Failed to load session:', e);
    return null;
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('Failed to clear session:', e);
  }
}

export function hasPersistedSession(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}
