import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  GitBranch, 
  RotateCcw, 
  ChevronRight, 
  Sparkles,
  Code,
  Clock,
  Database
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { cn } from '@/lib/utils';

interface LineageNodeProps {
  state: any;
  isActive: boolean;
  onClick: () => void;
  isLast: boolean;
}

function LineageNode({ state, isActive, onClick, isLast }: LineageNodeProps) {
  const hasCleaningStep = !!state.cleaningStep;
  
  return (
    <div className="relative">
      {/* Connection Line */}
      {!isLast && (
        <div className="absolute left-5 top-10 w-0.5 h-full bg-surface-2" />
      )}
      
      <button
        onClick={onClick}
        className={cn(
          "w-full text-left p-3 rounded-xl border transition-all duration-200 relative z-10",
          isActive 
            ? "border-primary bg-primary/10" 
            : "border-border bg-surface-1/50 hover:border-border",
          hasCleaningStep && !isActive && "border-l-2 border-l-emerald-500"
        )}
      >
        <div className="flex items-start gap-3">
          {/* Icon */}
          <div className={cn(
            "w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0",
            hasCleaningStep 
              ? "bg-nexus-teal-400/20 text-nexus-teal-400" 
              : "bg-primary/20 text-primary"
          )}>
            {hasCleaningStep ? <Code className="w-5 h-5" /> : <Database className="w-5 h-5" />}
          </div>
          
          {/* Content */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">
              {state.description}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <Clock className="w-3 h-3 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">
                {new Date(state.timestamp).toLocaleTimeString()}
              </span>
            </div>
            
            {hasCleaningStep && (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {state.cleaningStep.affectedColumns.join(', ')}
                </span>
              </div>
            )}
          </div>
          
          {/* Active Indicator */}
          {isActive && (
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          )}
        </div>
      </button>
    </div>
  );
}

export function DataLineage() {
  const { state, dispatch } = useSession();
  const [selectedStateId, setSelectedStateId] = useState<string | null>(null);
  const [showCode, setShowCode] = useState<string | null>(null);

  const handleRevert = (stateId: string) => {
    const targetState = state.lineage.find(s => s.id === stateId);
    if (targetState) {
      dispatch({ type: 'SET_DATA', payload: targetState.dataSnapshot });
      setSelectedStateId(stateId);
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="h-14 border-b border-border flex items-center justify-between px-4 bg-surface-1/50">
        <div className="flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-primary" />
          <span className="font-medium text-foreground">Data Lineage</span>
        </div>
        <span className="text-xs text-muted-foreground">
          {state.lineage.length} states
        </span>
      </div>

      {/* Timeline */}
      <div className="flex-1 overflow-auto custom-scrollbar p-4">
        {/* Initial State */}
        <div className="mb-4">
          <div className="relative">
            <div className="absolute left-5 top-10 w-0.5 h-full bg-surface-2" />
            
            <button
              onClick={() => {
                if (state.originalData) {
                  dispatch({ type: 'SET_DATA', payload: state.originalData });
                  setSelectedStateId('original');
                }
              }}
              className={cn(
                "w-full text-left p-3 rounded-xl border transition-all duration-200 relative z-10",
                selectedStateId === 'original'
                  ? "border-primary bg-primary/10" 
                  : "border-border bg-surface-1/50 hover:border-border"
              )}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-surface-2 flex items-center justify-center flex-shrink-0">
                  <Database className="w-5 h-5 text-muted-foreground" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">Original Data</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Clock className="w-3 h-3 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      {formatTimestamp(state.createdAt)}
                    </span>
                  </div>
                  {state.originalData && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {state.originalData.rowCount.toLocaleString()} rows
                    </p>
                  )}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Cleaning Steps */}
        <div className="space-y-4">
          {state.lineage.map((lineageState, index) => (
            <div key={lineageState.id} className="relative">
              {!lineageState.cleaningStep && (
                <LineageNode
                  state={lineageState}
                  isActive={selectedStateId === lineageState.id}
                  onClick={() => {
                    dispatch({ type: 'SET_DATA', payload: lineageState.dataSnapshot });
                    setSelectedStateId(lineageState.id);
                  }}
                  isLast={index === state.lineage.length - 1}
                />
              )}
              
              {lineageState.cleaningStep && (
                <div className="relative">
                  {/* Connection Line */}
                  {index < state.lineage.length - 1 && (
                    <div className="absolute left-5 top-10 w-0.5 h-full bg-surface-2" />
                  )}
                  
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={cn(
                      "w-full rounded-xl border transition-all duration-200 overflow-hidden",
                      selectedStateId === lineageState.id
                        ? "border-primary bg-primary/10" 
                        : "border-border bg-surface-1/50"
                    )}
                  >
                    {/* Header */}
                    <button
                      onClick={() => {
                        dispatch({ type: 'SET_DATA', payload: lineageState.dataSnapshot });
                        setSelectedStateId(lineageState.id);
                      }}
                      className="w-full text-left p-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-lg bg-nexus-teal-400/20 flex items-center justify-center flex-shrink-0">
                          <Code className="w-5 h-5 text-nexus-teal-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {lineageState.description}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <Clock className="w-3 h-3 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">
                              {formatTimestamp(lineageState.timestamp)}
                            </span>
                          </div>
                        </div>
                        {selectedStateId === lineageState.id && (
                          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                        )}
                      </div>
                    </button>

                    {/* Code Preview */}
                    <div className="border-t border-border">
                      <button
                        onClick={() => setShowCode(showCode === lineageState.id ? null : lineageState.id)}
                        className="w-full px-3 py-2 flex items-center justify-between text-xs text-muted-foreground hover:bg-surface-2/50 transition-colors"
                      >
                        <span>View Code</span>
                        <ChevronRight className={cn(
                          "w-4 h-4 transition-transform",
                          showCode === lineageState.id && "rotate-90"
                        )} />
                      </button>
                      
                      <AnimatePresence>
                        {showCode === lineageState.id && (
                          <motion.div
                            initial={{ height: 0 }}
                            animate={{ height: 'auto' }}
                            exit={{ height: 0 }}
                            className="overflow-hidden"
                          >
                            <pre className="p-3 bg-slate-950 font-mono text-xs text-muted-foreground overflow-x-auto">
                              {lineageState.cleaningStep.code}
                            </pre>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Actions */}
                    <div className="border-t border-border p-2 flex gap-2">
                      <button
                        onClick={() => handleRevert(lineageState.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2/50 text-xs text-muted-foreground hover:bg-surface-3/50 hover:text-foreground transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Revert
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Empty State */}
        {state.lineage.length === 0 && (
          <div className="text-center py-8">
            <Sparkles className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No transformations yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Apply cleaning steps to see them here
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="h-12 border-t border-border flex items-center justify-between px-4 bg-surface-1/50">
        <span className="text-xs text-muted-foreground">
          {state.currentData?.rowCount.toLocaleString()} rows
        </span>
        <button
          onClick={() => {
            if (state.originalData) {
              dispatch({ type: 'SET_DATA', payload: state.originalData });
              setSelectedStateId('original');
            }
          }}
          className="text-xs text-primary hover:text-primary transition-colors"
        >
          Reset to Original
        </button>
      </div>
    </div>
  );
}
