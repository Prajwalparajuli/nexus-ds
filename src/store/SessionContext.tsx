import React, { createContext, useContext, useReducer, type ReactNode } from 'react';
import type { 
  SessionState, 
  DataFrame, 
  DataSource, 
  CleaningStep, 
  LineageState, 
  DataIssue, 
  EDAChart,
  FeatureEngineeringOp,
  ModelRecommendation
} from '@/types/nexus';

interface SessionContextType {
  state: SessionState;
  dispatch: React.Dispatch<SessionAction>;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export type SessionAction =
  | { type: 'SET_DATA_SOURCE'; payload: DataSource }
  | { type: 'SET_DATA'; payload: DataFrame }
  | { type: 'SET_ORIGINAL_DATA'; payload: DataFrame }
  | { type: 'ADD_LINEAGE_STATE'; payload: LineageState }
  | { type: 'SET_ISSUES'; payload: DataIssue[] }
  | { type: 'ADD_CLEANING_STEP'; payload: CleaningStep }
  | { type: 'SET_CHARTS'; payload: EDAChart[] }
  | { type: 'ADD_CHART'; payload: EDAChart }
  | { type: 'ADD_FEATURE'; payload: FeatureEngineeringOp }
  | { type: 'SET_MODEL_RECOMMENDATIONS'; payload: ModelRecommendation[] }
  | { type: 'SET_PROCESSING'; payload: boolean }
  | { type: 'SET_CURRENT_STEP'; payload: SessionState['currentStep'] }
  | { type: 'UPDATE_DATA'; payload: DataFrame }
  | { type: 'RESET_SESSION' }
  | { type: 'LOAD_SESSION'; payload: SessionState }
  | { type: 'UNDO' }
  | { type: 'REDO' };

const initialState: SessionState = {
  id: `session-${Date.now()}`,
  name: 'Untitled Session',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  dataSource: undefined,
  currentData: null,
  originalData: null,
  lineage: [],
  redoStack: [],
  issues: [],
  charts: [],
  features: [],
  modelRecommendations: [],
  isProcessing: false,
  currentStep: 'ingestion',
};

function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'SET_DATA_SOURCE':
      return {
        ...state,
        dataSource: action.payload,
        updatedAt: Date.now(),
      };
    case 'SET_DATA':
      return {
        ...state,
        currentData: action.payload,
        lineage: [],
        redoStack: [],
        updatedAt: Date.now(),
      };
    case 'SET_ORIGINAL_DATA':
      return {
        ...state,
        originalData: action.payload,
        updatedAt: Date.now(),
      };
    case 'ADD_LINEAGE_STATE':
      return {
        ...state,
        lineage: [...state.lineage, action.payload],
        redoStack: [],
        updatedAt: Date.now(),
      };
    case 'SET_ISSUES':
      return {
        ...state,
        issues: action.payload,
        updatedAt: Date.now(),
      };
    case 'ADD_CLEANING_STEP':
      return {
        ...state,
        lineage: [...state.lineage, {
          id: `state-${Date.now()}`,
          timestamp: Date.now(),
          description: action.payload.description,
          dataSnapshot: state.currentData!,
          cleaningStep: action.payload,
        }],
        redoStack: [],
        updatedAt: Date.now(),
      };
    case 'SET_CHARTS':
      return {
        ...state,
        charts: action.payload,
        updatedAt: Date.now(),
      };
    case 'ADD_CHART':
      return {
        ...state,
        charts: [...state.charts, action.payload],
        updatedAt: Date.now(),
      };
    case 'ADD_FEATURE':
      return {
        ...state,
        lineage: [...state.lineage, {
          id: `state-${Date.now()}`,
          timestamp: Date.now(),
          description: `Added feature: ${action.payload.name}`,
          dataSnapshot: state.currentData!,
        }],
        redoStack: [],
        features: [...state.features, action.payload],
        updatedAt: Date.now(),
      };
    case 'SET_MODEL_RECOMMENDATIONS':
      return {
        ...state,
        modelRecommendations: action.payload,
        updatedAt: Date.now(),
      };
    case 'SET_PROCESSING':
      return {
        ...state,
        isProcessing: action.payload,
      };
    case 'SET_CURRENT_STEP':
      return {
        ...state,
        currentStep: action.payload,
        updatedAt: Date.now(),
      };
    case 'UPDATE_DATA':
      return {
        ...state,
        currentData: action.payload,
        updatedAt: Date.now(),
      };
    case 'RESET_SESSION':
      return {
        ...initialState,
        id: `session-${Date.now()}`,
        createdAt: Date.now(),
      };
    case 'LOAD_SESSION':
      return {
        ...action.payload,
        updatedAt: Date.now(),
      };
    case 'UNDO': {
      if (state.lineage.length === 0 || !state.currentData) return state;
      const previousState = state.lineage[state.lineage.length - 1];
      const newLineage = state.lineage.slice(0, -1);
      const currentStateForRedo: LineageState = {
        id: `state-${Date.now()}`,
        timestamp: Date.now(),
        description: previousState.description,
        dataSnapshot: state.currentData,
      };
      return {
        ...state,
        lineage: newLineage,
        redoStack: [...state.redoStack, currentStateForRedo],
        currentData: previousState.dataSnapshot,
        updatedAt: Date.now(),
      };
    }
    case 'REDO': {
      if (state.redoStack.length === 0 || !state.currentData) return state;
      const nextState = state.redoStack[state.redoStack.length - 1];
      const newRedoStack = state.redoStack.slice(0, -1);
      const currentStateForUndo: LineageState = {
        id: `state-${Date.now()}`,
        timestamp: Date.now(),
        description: nextState.description,
        dataSnapshot: state.currentData,
      };
      return {
        ...state,
        lineage: [...state.lineage, currentStateForUndo],
        redoStack: newRedoStack,
        currentData: nextState.dataSnapshot,
        updatedAt: Date.now(),
      };
    }
    default:
      return state;
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(sessionReducer, initialState);

  return (
    <SessionContext.Provider value={{ state, dispatch }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}
