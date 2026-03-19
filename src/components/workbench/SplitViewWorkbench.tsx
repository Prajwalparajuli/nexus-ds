import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  PanelLeft, 
  Table2,
  AlertCircle,
  Brain,
  Merge,
  BarChart3,
  Columns3,
  SplitSquareVertical,
  BookOpen,
  GitCompareArrows,
  Target,
  MoreHorizontal,
  FileDown,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { DataCanvas } from './DataCanvas';
import { GhostPilot } from './GhostPilot';
import { DataLineage } from './DataLineage';
import { JoinWizard } from './JoinWizard';
import { AggregationBuilder } from './AggregationBuilder';
import { ColumnOps } from './ColumnOps';
import { SplitPlanner } from '@/components/features/SplitPlanner';
import { DataDictionary } from '@/components/export/DataDictionary';
import { DriftCompare } from './DriftCompare';
import { SizeWarningBanner } from './SizeWarningBanner';
import { TargetAnalysis } from '@/components/eda/TargetAnalysis';
import { DomainIntelligencePanel } from '@/components/intelligence/DomainIntelligencePanel';
import { cn } from '@/lib/utils';

interface SplitViewWorkbenchProps {
  onGenerateReport: () => void;
}

export function SplitViewWorkbench({ onGenerateReport }: SplitViewWorkbenchProps) {
  const { state } = useSession();
  const [showLineage, setShowLineage] = useState(false);
  const [showIntelligence, setShowIntelligence] = useState(false);
  const [showJoinWizard, setShowJoinWizard] = useState(false);
  const [showAggBuilder, setShowAggBuilder] = useState(false);
  const [showColumnOps, setShowColumnOps] = useState(false);
  const [showSplitPlanner, setShowSplitPlanner] = useState(false);
  const [showDataDict, setShowDataDict] = useState(false);
  const [showDrift, setShowDrift] = useState(false);
  const [showTarget, setShowTarget] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(380);
  const [bottomOpen, setBottomOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  // Close "More" menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    if (showMoreMenu) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMoreMenu]);

  const moreMenuItems = [
    { icon: BarChart3, label: 'Aggregate', action: () => { setShowAggBuilder(true); setShowMoreMenu(false); } },
    { icon: SplitSquareVertical, label: 'Split Planner', action: () => { setShowSplitPlanner(true); setShowMoreMenu(false); } },
    { icon: BookOpen, label: 'Dictionary', action: () => { setShowDataDict(true); setShowMoreMenu(false); } },
    { icon: GitCompareArrows, label: 'Drift Compare', action: () => { setShowDrift(true); setShowMoreMenu(false); } },
    { icon: Target, label: 'Target Analysis', action: () => { setShowTarget(true); setShowMoreMenu(false); } },
    { icon: FileDown, label: 'Generate Report', action: () => { onGenerateReport(); setShowMoreMenu(false); } },
  ];

  return (
    <div className="h-full flex">
      {/* Data Lineage Timeline — Collapsible */}
      <AnimatePresence mode="wait">
        {showLineage && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            className="flex-shrink-0 border-r border-border/40 dark:border-border/40 bg-card/30 dark:bg-surface-2/30 overflow-hidden"
          >
            <DataLineage />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Workbench */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Simplified Toolbar */}
        <div className="h-11 bg-card dark:bg-surface-1 flex items-center justify-between px-4 border-b border-border relative z-20">
          <div className="flex items-center gap-2 text-sm">
            <Table2 className="w-4 h-4 text-muted-foreground" />
            <span className="text-foreground font-medium">
              {state.currentData?.rowCount.toLocaleString() || 0}
            </span>
            <span className="text-muted-foreground">×</span>
            <span className="text-foreground font-medium">
              {state.currentData?.columnCount || 0}
            </span>
            <span className="text-muted-foreground text-xs">rows × cols</span>
          </div>

          <div className="flex items-center gap-2">
            {state.issues.length > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-nexus-sand-400/10 border border-amber-400/15">
                <AlertCircle className="w-3.5 h-3.5 text-nexus-sand-400" />
                <span className="text-xs text-nexus-sand-400 font-medium">{state.issues.length} issues</span>
              </div>
            )}
            
            {/* Single "Tools" dropdown — replaces Join, Columns, More, Intelligence, Lineage */}
            <div className="relative" ref={moreMenuRef}>
              <button
                onClick={() => setShowMoreMenu(!showMoreMenu)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
                  showMoreMenu
                    ? 'bg-primary/15 text-primary border border-primary/20'
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary border border-transparent'
                )}
              >
                <MoreHorizontal className="w-4 h-4" />
                Tools
              </button>
              <AnimatePresence>
                {showMoreMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-56 bg-popover dark:bg-[hsl(0,0%,14%)] border border-border rounded-xl shadow-2xl z-[100] overflow-hidden"
                  >
                    <div className="py-1">
                      <div className="px-3 py-1.5 text-[10px] text-muted-foreground uppercase tracking-wider">Data Tools</div>
                      <button onClick={() => { setShowJoinWizard(true); setShowMoreMenu(false); }} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 dark:hover:bg-surface-2/60 transition-colors">
                        <Merge className="w-4 h-4" /> Join Datasets
                      </button>
                      <button onClick={() => { setShowColumnOps(true); setShowMoreMenu(false); }} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 dark:hover:bg-surface-2/60 transition-colors">
                        <Columns3 className="w-4 h-4" /> Column Operations
                      </button>
                      {moreMenuItems.map((item) => (
                        <button
                          key={item.label}
                          onClick={item.action}
                          className="w-full flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 dark:hover:bg-surface-2/60 transition-colors"
                        >
                          <item.icon className="w-4 h-4" />
                          {item.label}
                        </button>
                      ))}
                      <div className="h-px bg-border my-1" />
                      <div className="px-3 py-1.5 text-[10px] text-muted-foreground uppercase tracking-wider">Panels</div>
                      <button onClick={() => { setShowLineage(!showLineage); setShowMoreMenu(false); }} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 dark:hover:bg-surface-2/60 transition-colors">
                        <PanelLeft className="w-4 h-4" /> {showLineage ? 'Hide' : 'Show'} Lineage
                      </button>
                      <button onClick={() => { setShowIntelligence(!showIntelligence); setShowMoreMenu(false); }} className="w-full flex items-center gap-3 px-4 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60 dark:hover:bg-surface-2/60 transition-colors">
                        <Brain className="w-4 h-4" /> {showIntelligence ? 'Hide' : 'Show'} Intelligence
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Size Warning */}
        <SizeWarningBanner />

        {/* Main Content */}
        <div 
          ref={containerRef}
          className="flex-1 flex overflow-hidden"
        >
          {/* Data Canvas — takes remaining space */}
          <div className="flex-1 h-full overflow-hidden">
            <DataCanvas />
          </div>

          {/* Right Sidebar Toggle — visible when sidebar is closed */}
          {!bottomOpen && (
            <button
              onClick={() => setBottomOpen(true)}
              className="h-full w-10 flex flex-col items-center justify-center gap-2 bg-secondary/50 dark:bg-surface-2/50 hover:bg-primary/10 border-l border-border transition-all duration-200 cursor-pointer group"
            >
              <ChevronUp className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground -rotate-90" />
              <span className="text-[10px] text-muted-foreground group-hover:text-foreground font-medium [writing-mode:vertical-lr] rotate-180">
                Issues & Console
              </span>
            </button>
          )}

          {/* Right Sidebar — Issues, Suggestions, Console */}
          <AnimatePresence>
            {bottomOpen && (
              <motion.div
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: sidebarWidth, opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
                className="relative flex-shrink-0 h-full border-l border-border overflow-hidden"
                style={{ minWidth: 0 }}
              >
                {/* Drag resize handle */}
                <div
                  onMouseDown={(e) => {
                    e.preventDefault();
                    const startX = e.clientX;
                    const startWidth = sidebarWidth;
                    const onMouseMove = (ev: MouseEvent) => {
                      const delta = startX - ev.clientX;
                      setSidebarWidth(Math.max(280, Math.min(600, startWidth + delta)));
                    };
                    const onMouseUp = () => {
                      document.removeEventListener('mousemove', onMouseMove);
                      document.removeEventListener('mouseup', onMouseUp);
                      document.body.style.cursor = '';
                      document.body.style.userSelect = '';
                    };
                    document.body.style.cursor = 'col-resize';
                    document.body.style.userSelect = 'none';
                    document.addEventListener('mousemove', onMouseMove);
                    document.addEventListener('mouseup', onMouseUp);
                  }}
                  className="absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-primary/30 active:bg-primary/50 transition-colors z-50 group"
                >
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-full bg-border group-hover:bg-primary/50 transition-colors" />
                </div>

                {/* Sidebar header */}
                <div className="h-10 flex items-center justify-between px-3 border-b border-border bg-card dark:bg-surface-1">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Issues & Console</span>
                  <button
                    onClick={() => setBottomOpen(false)}
                    className="p-1 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ChevronDown className="w-3.5 h-3.5 rotate-[-90deg]" />
                  </button>
                </div>

                {/* GhostPilot content */}
                <div className="h-[calc(100%-40px)] overflow-auto">
                  <GhostPilot />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Domain Intelligence — Floating Overlay Drawer */}
        <AnimatePresence>
          {showIntelligence && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="absolute top-14 left-0 right-0 bottom-0 bg-black/30 z-30"
                onClick={() => setShowIntelligence(false)}
              />
              {/* Drawer */}
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
                className="absolute top-14 right-0 bottom-0 w-[380px] z-40 shadow-2xl bg-[var(--bg-primary,#0f1117)]"
              >
                <DomainIntelligencePanel className="h-full rounded-none border-0 border-l border-border/40" />
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Modals */}
        <JoinWizard open={showJoinWizard} onClose={() => setShowJoinWizard(false)} />
        <AggregationBuilder open={showAggBuilder} onClose={() => setShowAggBuilder(false)} />
        <ColumnOps open={showColumnOps} onClose={() => setShowColumnOps(false)} />
        <SplitPlanner open={showSplitPlanner} onClose={() => setShowSplitPlanner(false)} />
        <DataDictionary open={showDataDict} onClose={() => setShowDataDict(false)} />
        <DriftCompare open={showDrift} onClose={() => setShowDrift(false)} />
        <TargetAnalysis open={showTarget} onClose={() => setShowTarget(false)} />
      </div>
    </div>
  );
}

