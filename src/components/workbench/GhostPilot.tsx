import { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Editor from '@monaco-editor/react';
import {
  Play,
  RotateCcw,
  Copy,
  Check,
  Terminal,
  ChevronDown,
  ChevronUp,
  Bug,
  Wrench,
  ChevronRight,
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { generateCleaningCode, analyzeDataIssues, applyCleaning, getApplicableTechniques, getTechniquesByCategory, CATEGORY_LABELS, recalculateColumnStats } from '@/services/dataService';
import type { CleaningTechnique } from '@/services/dataService';
import { cn } from '@/lib/utils';
import type { DataIssue } from '@/types/nexus';
import { toast } from 'sonner';

type TabType = 'issues' | 'clean' | 'console';

interface IssueCardProps {
  issue: DataIssue;
  isSelected: boolean;
  onClick: () => void;
}

function IssueCard({ issue, isSelected, onClick }: IssueCardProps) {
  const severityColors = {
    low: 'border-border bg-surface-2/30',
    medium: 'border-amber-500/30 bg-nexus-sand-400/5',
    high: 'border-red-500/30 bg-red-400/5',
  };

  const severityIcons = {
    low: <div className="w-2 h-2 rounded-full bg-slate-500" />,
    medium: <div className="w-2 h-2 rounded-full bg-amber-400" />,
    high: <div className="w-2 h-2 rounded-full bg-red-400" />,
  };

  const typeLabels = {
    missing: 'Missing Values',
    outlier: 'Outliers',
    duplicate: 'Duplicates',
    inconsistent: 'Inconsistent',
    type_mismatch: 'Type Error',
  };

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full text-left p-3 rounded-lg border transition-all duration-200",
        isSelected 
          ? "border-primary bg-primary/10" 
          : severityColors[issue.severity],
        "hover:border-primary/50"
      )}
    >
      <div className="flex items-start gap-3">
        {severityIcons[issue.severity]}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-medium text-muted-foreground">{typeLabels[issue.type]}</span>
            <span className="text-xs text-muted-foreground">•</span>
            <span className="text-xs text-foreground truncate">{issue.column}</span>
          </div>
          <p className="text-sm text-foreground">{issue.description}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {issue.affectedRows.toLocaleString()} rows affected
          </p>
        </div>
      </div>
    </button>
  );
}

// ── Technique Card ─────────────────────────────────────────────
interface TechniqueCardProps {
  technique: CleaningTechnique;
  column: string;
  onApply: (technique: CleaningTechnique, column: string) => void;
}

function TechniqueCard({ technique, column, onApply }: TechniqueCardProps) {
  return (
    <div className="flex items-center justify-between gap-2 p-2 rounded-md hover:bg-surface-2/50 transition-colors group">
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium text-foreground truncate">{technique.name}</div>
        <div className="text-[10px] text-muted-foreground truncate">{technique.description}</div>
      </div>
      <button
        onClick={() => onApply(technique, column)}
        className="flex-shrink-0 px-2 py-1 text-[10px] font-medium rounded bg-primary/15 text-primary hover:bg-primary/25 transition-colors opacity-0 group-hover:opacity-100"
      >
        Apply
      </button>
    </div>
  );
}

export function GhostPilot() {
  const { state, dispatch } = useSession();
  const [activeTab, setActiveTab] = useState<TabType>('issues');
  const [selectedIssue, setSelectedIssue] = useState<DataIssue | null>(null);
  const [code, setCode] = useState<string>('# Select an issue or a cleaning technique\n');
  const [isExecuting, setIsExecuting] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState(true);
  const [copied, setCopied] = useState(false);
  const editorRef = useRef<any>(null);

  // Clean tab state
  const [selectedColumn, setSelectedColumn] = useState<string>('');
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(['missing']));

  // Determine column type for filtering techniques
  const selectedColType = useMemo(() => {
    if (!selectedColumn || !state.currentData) return '';
    return state.currentData.columns.find(c => c.name === selectedColumn)?.type || '';
  }, [selectedColumn, state.currentData]);

  // Group applicable techniques by category
  const techniquesByCategory = useMemo(() => {
    if (!selectedColType) return getTechniquesByCategory();
    const applicable = getApplicableTechniques(selectedColType);
    const grouped: Record<string, CleaningTechnique[]> = {};
    applicable.forEach(t => {
      if (!grouped[t.category]) grouped[t.category] = [];
      grouped[t.category].push(t);
    });
    return grouped;
  }, [selectedColType]);

  // Default to first column
  useEffect(() => {
    if (state.currentData && state.currentData.columns.length > 0 && !selectedColumn) {
      setSelectedColumn(state.currentData.columns[0].name);
    }
  }, [state.currentData, selectedColumn]);

  // Update code when issue is selected
  useEffect(() => {
    if (selectedIssue) {
      setCode(generateCleaningCode(selectedIssue));
    }
  }, [selectedIssue]);

  const handleApplyTechnique = (technique: CleaningTechnique, column: string) => {
    if (!state.currentData) return;

    // Generate and show code
    const generatedCode = technique.generateCode(column);
    setCode(generatedCode);

    // Apply the transformation locally
    const rawData = technique.apply(state.currentData, column);
    // Recalculate column statistics to keep metadata in sync
    const newData = recalculateColumnStats(rawData);
    dispatch({ type: 'UPDATE_DATA', payload: newData });

    // Re-analyze for issues
    const newIssues = analyzeDataIssues(newData);
    dispatch({ type: 'SET_ISSUES', payload: newIssues });

    // Add cleaning step to lineage
    dispatch({
      type: 'ADD_CLEANING_STEP',
      payload: {
        id: `step-${Date.now()}`,
        timestamp: Date.now(),
        description: `${technique.name} on ${column}`,
        code: generatedCode,
        affectedColumns: [column],
        rowsBefore: state.currentData.rowCount,
        rowsAfter: newData.rowCount,
      },
    });

    setLogs(prev => [
      ...prev,
      `[${new Date().toISOString()}] Applied "${technique.name}" on column "${column}"`,
      `[${new Date().toISOString()}] Rows: ${state.currentData.rowCount} → ${newData.rowCount}`,
    ]);

    toast.success(`Applied: ${technique.name} on ${column}`);
  };

  const handleExecute = async () => {
    if (!state.currentData) return;
    
    setIsExecuting(true);
    setLogs([]);
    
    let newData = state.currentData;
    let currentLogs: string[] = [];

    if (selectedIssue) {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 800));
      newData = applyCleaning(state.currentData, selectedIssue);
      currentLogs = [`[${new Date().toISOString()}] Applied fix for ${selectedIssue.type} on ${selectedIssue.column}`];
      currentLogs.push(`[${new Date().toISOString()}] Code executed successfully`);
      currentLogs.push(`[${new Date().toISOString()}] Rows processed: ${newData.rowCount}`);
    } else {
      // Basic mock execution
      await new Promise(resolve => setTimeout(resolve, 500));
      currentLogs = [`[${new Date().toISOString()}] Code executed (preview only — no Python runtime)`];
    }
    
    setLogs(currentLogs);
    
    dispatch({ type: 'UPDATE_DATA', payload: newData });

    // Add cleaning step to lineage
    dispatch({
      type: 'ADD_CLEANING_STEP',
      payload: {
        id: `step-${Date.now()}`,
        timestamp: Date.now(),
        description: selectedIssue 
          ? `Fixed ${selectedIssue.type} in ${selectedIssue.column}`
          : 'Applied custom transformation',
        code,
        affectedColumns: selectedIssue ? [selectedIssue.column] : [],
        rowsBefore: state.currentData.rowCount,
        rowsAfter: newData.rowCount,
      },
    });

    // Re-analyze for issues
    const newIssues = analyzeDataIssues(newData);
    dispatch({ type: 'SET_ISSUES', payload: newIssues });
    
    setIsExecuting(false);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEditorMount = (editor: any) => {
    editorRef.current = editor;
  };

  const editorOptions = {
    minimap: { enabled: false },
    fontSize: 12,
    fontFamily: 'JetBrains Mono, monospace',
    lineNumbers: 'on' as const,
    roundedSelection: false,
    scrollBeyondLastLine: false,
    readOnly: false,
    automaticLayout: true,
    padding: { top: 8, bottom: 8 },
    folding: true,
    renderLineHighlight: 'all' as const,
    matchBrackets: 'always' as const,
    tabSize: 4,
    insertSpaces: true,
  };

  const toggleCategory = (cat: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat); else next.add(cat);
      return next;
    });
  };

  return (
    <div className="h-full flex flex-col bg-secondary dark:bg-slate-950">
      {/* Compact Tab Bar */}
      <div className="flex-shrink-0 border-b border-border flex items-center justify-between px-2 py-1.5 bg-surface-1/50">
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => setActiveTab('issues')}
            className={cn(
              "px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
              activeTab === 'issues' 
                ? "bg-primary/20 text-primary" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Bug className="w-3.5 h-3.5" />
            Issues
            {state.issues.length > 0 && (
              <span className="px-1 py-0.5 rounded bg-nexus-sand-400/20 text-nexus-sand-400 text-[10px] leading-none">
                {state.issues.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('clean')}
            className={cn(
              "px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
              activeTab === 'clean' 
                ? "bg-primary/20 text-primary" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Wrench className="w-3.5 h-3.5" />
            Clean
          </button>
          <button
            onClick={() => setActiveTab('console')}
            className={cn(
              "px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5",
              activeTab === 'console' 
                ? "bg-primary/20 text-primary" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Terminal className="w-3.5 h-3.5" />
            Code
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            onClick={handleCopy}
            className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors"
            title="Copy code"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-nexus-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setCode('')}
            className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors"
            title="Clear"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleExecute}
            disabled={isExecuting || !code.trim()}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
              isExecuting || !code.trim()
                ? "bg-surface-3 text-muted-foreground cursor-not-allowed"
                : "bg-nexus-teal-400 hover:bg-nexus-teal-500 text-white"
            )}
          >
            {isExecuting ? (
              <>
                <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Run
              </>
            ) : (
              <>
                <Play className="w-3 h-3" />
                Run
              </>
            )}
          </button>
        </div>
      </div>

      {/* Content — Stacked Vertically */}
      <div className="flex-1 flex flex-col overflow-hidden min-h-0">
        <AnimatePresence mode="wait">
          {/* ── Issues Tab ── */}
          {activeTab === 'issues' && (
            <motion.div
              key="issues"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 overflow-auto custom-scrollbar"
            >
              <div className="p-3 space-y-2">
                {state.issues.length === 0 ? (
                  <div className="text-center py-8">
                    <Check className="w-10 h-10 text-nexus-teal-400 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No issues found!</p>
                    <p className="text-xs text-muted-foreground mt-1">Your data looks clean.</p>
                  </div>
                ) : (
                  state.issues.map(issue => (
                    <IssueCard
                      key={issue.id}
                      issue={issue}
                      isSelected={selectedIssue?.id === issue.id}
                      onClick={() => {
                        setSelectedIssue(issue);
                        setActiveTab('console');
                      }}
                    />
                  ))
                )}
              </div>
            </motion.div>
          )}

          {/* ── Clean Tab — Technique Catalog ── */}
          {activeTab === 'clean' && (
            <motion.div
              key="clean"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 overflow-auto custom-scrollbar"
            >
              {/* Column Picker */}
              <div className="p-3 border-b border-border">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">Target Column</label>
                <select
                  value={selectedColumn}
                  onChange={(e) => setSelectedColumn(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-md bg-surface-1 border border-border text-foreground focus:outline-none focus:border-primary/50"
                >
                  {state.currentData?.columns.map(col => (
                    <option key={col.name} value={col.name}>
                      {col.name} ({col.type})
                    </option>
                  ))}
                </select>
              </div>

              {/* Categorized Technique Accordion */}
              <div className="p-2">
                {Object.entries(techniquesByCategory).map(([category, techniques]) => (
                  <div key={category} className="mb-1">
                    <button
                      onClick={() => toggleCategory(category)}
                      className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-surface-2/50 transition-colors"
                    >
                      <ChevronRight className={cn(
                        "w-3 h-3 transition-transform",
                        expandedCategories.has(category) && "rotate-90"
                      )} />
                      {CATEGORY_LABELS[category] || category}
                      <span className="text-[10px] text-muted-foreground/60 ml-auto">{techniques.length}</span>
                    </button>

                    {expandedCategories.has(category) && (
                      <div className="ml-3 border-l border-border/50 pl-1.5 space-y-0.5">
                        {techniques.map(tech => (
                          <TechniqueCard
                            key={tech.id}
                            technique={tech}
                            column={selectedColumn}
                            onApply={handleApplyTechnique}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* ── Console / Code Tab ── */}
          {activeTab === 'console' && (
            <motion.div
              key="console"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col overflow-hidden min-h-0"
            >
              {/* Code Editor */}
              <div className="flex-1 min-h-[200px]">
                <Editor
                  height="100%"
                  defaultLanguage="python"
                  value={code}
                  onChange={(value) => setCode(value || '')}
                  onMount={handleEditorMount}
                  options={editorOptions}
                  theme="vs-dark"
                  loading={
                    <div className="h-full flex items-center justify-center">
                      <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                    </div>
                  }
                />
              </div>

              {/* Console Output */}
              <div 
                className={cn(
                  "flex-shrink-0 border-t border-border bg-secondary dark:bg-slate-950 transition-all duration-300",
                  showLogs ? "h-36" : "h-7"
                )}
              >
                <button
                  onClick={() => setShowLogs(!showLogs)}
                  className="w-full h-7 flex items-center justify-between px-3 bg-surface-1/50 hover:bg-surface-2/50 transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    <Terminal className="w-3 h-3 text-muted-foreground" />
                    <span className="text-[11px] text-muted-foreground">Output</span>
                    {logs.length > 0 && (
                      <span className="text-[10px] text-nexus-teal-400">{logs.length}</span>
                    )}
                  </div>
                  {showLogs ? (
                    <ChevronDown className="w-3 h-3 text-muted-foreground" />
                  ) : (
                    <ChevronUp className="w-3 h-3 text-muted-foreground" />
                  )}
                </button>

                {showLogs && (
                  <div className="h-[calc(100%-28px)] overflow-auto custom-scrollbar p-3 font-mono text-[11px]">
                    {logs.length === 0 ? (
                      <p className="text-muted-foreground italic">No output yet. Apply a technique or run code.</p>
                    ) : (
                      <div className="space-y-0.5">
                        {logs.map((log, index) => (
                          <div 
                            key={index} 
                            className={cn(
                              "text-muted-foreground",
                              log.includes('Error') && "text-red-400",
                              log.includes('success') && "text-nexus-teal-400",
                              log.includes('Applied') && "text-nexus-teal-400"
                            )}
                          >
                            {log}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
