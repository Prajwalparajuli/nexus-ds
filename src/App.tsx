import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Toaster, toast } from 'sonner';
import { 
  Download,
  ChevronRight,
  Sparkles,
  Table2,
  BarChart3,
  Search,
} from 'lucide-react';
import { NexusLogo } from '@/components/icons/NexusIcons';
import { SessionProvider, useSession } from '@/store/SessionContext';
import { ThemeProvider, useTheme } from '@/store/ThemeContext';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { BentoGrid } from '@/components/ingestion/BentoGrid';
import { SplitViewWorkbench } from '@/components/workbench/SplitViewWorkbench';
import { EDACanvas } from '@/components/eda/EDACanvas';
import { FeatureForge } from '@/components/features/FeatureForge';
import { ExportDrawer } from '@/components/export/ExportDrawer';
import { StatusBar } from '@/components/status/StatusBar';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { ShortcutsModal } from '@/components/ui/ShortcutsModal';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { UndoRedoButtons } from '@/components/ui/UndoRedoButtons';
import { InteractiveTutorial } from '@/components/onboarding/InteractiveTutorial';
import { cn } from '@/lib/utils';
import type { DataSourceType } from '@/types/nexus';
import './App.css';

// ── Simplified 3-step flow ─────────────────────────────────────
type ViewType = 'load' | 'workspace' | 'export';
type WorkspaceTab = 'data' | 'eda' | 'features';

// ── Step Indicator ─────────────────────────────────────────────
const STEPS: { id: ViewType; label: string; num: number }[] = [
  { id: 'load', label: 'Load Data', num: 1 },
  { id: 'workspace', label: 'Workspace', num: 2 },
  { id: 'export', label: 'Export', num: 3 },
];

function StepIndicator({ current, hasData, onStep }: {
  current: ViewType;
  hasData: boolean;
  onStep: (step: ViewType) => void;
}) {
  const currentIdx = STEPS.findIndex(s => s.id === current);

  return (
    <div className="flex items-center gap-1">
      {STEPS.map((step, i) => {
        const isActive = step.id === current;
        const isCompleted = i < currentIdx;
        const isDisabled = (step.id === 'workspace' || step.id === 'export') && !hasData;

        return (
          <div key={step.id} className="flex items-center">
            <button
              disabled={isDisabled}
              onClick={() => onStep(step.id)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
                isActive
                  ? "bg-primary/15 text-primary border border-primary/20"
                  : isCompleted
                  ? "text-primary/70 hover:bg-primary/10"
                  : isDisabled
                  ? "text-muted-foreground/40 cursor-not-allowed"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              )}
            >
              <span className={cn(
                "w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border transition-all",
                isActive ? "border-primary bg-primary text-primary-foreground"
                : isCompleted ? "border-primary/50 bg-primary/20 text-primary"
                : "border-border bg-secondary text-muted-foreground"
              )}>
                {isCompleted ? '✓' : step.num}
              </span>
              <span className="hidden sm:inline">{step.label}</span>
            </button>
            {i < STEPS.length - 1 && (
              <ChevronRight className={cn(
                "w-3.5 h-3.5 mx-0.5",
                i < currentIdx ? "text-primary/50" : "text-border"
              )} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Workspace Tab Bar ──────────────────────────────────────────
function WorkspaceTabBar({ tab, onTab }: { tab: WorkspaceTab; onTab: (t: WorkspaceTab) => void }) {
  const tabs: { id: WorkspaceTab; icon: React.ReactNode; label: string }[] = [
    { id: 'data', icon: <Table2 className="w-4 h-4" />, label: 'Data Table' },
    { id: 'eda', icon: <BarChart3 className="w-4 h-4" />, label: 'EDA Charts' },
    { id: 'features', icon: <Sparkles className="w-4 h-4" />, label: 'Feature Forge' },
  ];

  return (
    <div className="h-10 border-b border-border bg-card dark:bg-surface-1 flex items-center px-3 gap-1" id="workspace-tabs">
      {tabs.map(t => (
        <button
          key={t.id}
          onClick={() => onTab(t.id)}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200",
            tab === t.id
              ? "bg-primary/15 text-primary border border-primary/20"
              : "text-muted-foreground hover:text-foreground hover:bg-secondary border border-transparent"
          )}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// MAIN APP
// ══════════════════════════════════════════════════════════════════
function AppContent() {
  const { state } = useSession();
  const { resolvedTheme: theme } = useTheme();
  const [currentView, setCurrentView] = useState<ViewType>('load');
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('data');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  useKeyboardShortcuts();

  // Listen for custom events
  useEffect(() => {
    const handleOpenPalette = () => setIsCommandPaletteOpen(true);
    const handleNavigate = (e: CustomEvent) => {
      const view = e.detail as string;
      if (['load', 'workspace', 'export'].includes(view)) setCurrentView(view as ViewType);
      // Legacy nav mappings
      if (view === 'ingestion') setCurrentView('load');
      if (view === 'workbench' || view === 'eda' || view === 'features') {
        setCurrentView('workspace');
        if (view === 'eda') setWorkspaceTab('eda');
        else if (view === 'features') setWorkspaceTab('features');
        else setWorkspaceTab('data');
      }
    };
    const handleShowShortcuts = () => setIsShortcutsOpen(true);
    const handleExecuteCode = () => {
      document.dispatchEvent(new CustomEvent('execute-code-request'));
    };

    document.addEventListener('open-command-palette', handleOpenPalette);
    document.addEventListener('navigate-to', handleNavigate as EventListener);
    document.addEventListener('show-shortcuts', handleShowShortcuts);
    document.addEventListener('execute-code', handleExecuteCode);

    return () => {
      document.removeEventListener('open-command-palette', handleOpenPalette);
      document.removeEventListener('navigate-to', handleNavigate as EventListener);
      document.removeEventListener('show-shortcuts', handleShowShortcuts);
      document.removeEventListener('execute-code', handleExecuteCode);
    };
  }, []);

  const hasData = !!state.currentData;

  // Auto-navigate to workspace when data is loaded
  useEffect(() => {
    if (hasData && currentView === 'load') {
      setCurrentView('workspace');
    }
  }, [hasData]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelectSource = useCallback((type: DataSourceType) => {
    toast.info(`${type} connection coming soon! Use Sample Dataset for now.`);
  }, []);

  const handleGenerateReport = useCallback(() => {
    setIsExportOpen(true);
  }, []);

  // Handle step navigation
  const handleStepClick = useCallback((step: ViewType) => {
    if (step === 'export') {
      setIsExportOpen(true);
      return;
    }
    setCurrentView(step);
  }, []);

  const handleNavigate = useCallback((view: string) => {
    if (['load', 'workspace', 'export'].includes(view)) {
      setCurrentView(view as ViewType);
    }
  }, []);

  const renderContent = () => {
    switch (currentView) {
      case 'load':
        return (
          <motion.div
            key="load"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="h-full flex items-center justify-center p-8"
          >
            <BentoGrid onSelectSource={handleSelectSource} />
          </motion.div>
        );
      case 'workspace':
        return (
          <motion.div
            key="workspace"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="h-full flex flex-col"
          >
            {/* Workspace Tab Bar */}
            <WorkspaceTabBar tab={workspaceTab} onTab={setWorkspaceTab} />
            
            {/* Workspace Content */}
            <div className="flex-1 overflow-hidden">
              <AnimatePresence mode="wait">
                {workspaceTab === 'data' && (
                  <motion.div key="data-tab" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full">
                    <SplitViewWorkbench onGenerateReport={handleGenerateReport} />
                  </motion.div>
                )}
                {workspaceTab === 'eda' && (
                  <motion.div key="eda-tab" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full">
                    <EDACanvas />
                  </motion.div>
                )}
                {workspaceTab === 'features' && (
                  <motion.div key="features-tab" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full">
                    <FeatureForge isOpen={true} onClose={() => setWorkspaceTab('data')} inline />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-background text-foreground overflow-hidden">
      <Toaster
        position="top-right"
        theme={theme}
        toastOptions={{
          style: {
            background: 'hsl(var(--card))',
            border: '1px solid hsl(var(--border))',
            color: 'hsl(var(--foreground))',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
          },
        }}
      />

      {/* ── Compact Header ────────────────────────────────────── */}
      <header className="h-12 bg-card flex items-center justify-between px-3 relative z-10 border-b border-border" id="app-header">
        {/* Left: Logo + Steps */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/20 flex items-center justify-center">
              <NexusLogo className="w-4 h-4 text-primary" />
            </div>
            <h1 className="text-sm font-bold text-foreground tracking-tight hidden sm:block">Nexus DS</h1>
          </div>

          <div className="w-px h-6 bg-border" />

          {/* Step Indicator */}
          <StepIndicator current={currentView} hasData={hasData} onStep={handleStepClick} />
        </div>

        {/* Right: Essentials only */}
        <div className="flex items-center gap-1.5">
          {hasData && <UndoRedoButtons />}
          <ThemeToggle />
          
          <button
            onClick={() => setIsCommandPaletteOpen(true)}
            className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg search-pill"
          >
            <Search className="w-3.5 h-3.5 text-muted-foreground" />
            <kbd className="kbd-premium">⌘K</kbd>
          </button>

          {hasData && (
            <button
              onClick={() => setIsExportOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:opacity-90 transition-all"
              id="export-button"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          )}
        </div>
      </header>

      {/* ── Content Area ──────────────────────────────────────── */}
      <main className="flex-1 overflow-auto custom-scrollbar relative">
        <AnimatePresence mode="wait">
          {renderContent()}
        </AnimatePresence>
      </main>

      {/* ── Status Bar ───────────────────────────────────────── */}
      <StatusBar />

      {/* ── Modals ────────────────────────────────────────────── */}
      <CommandPalette 
        isOpen={isCommandPaletteOpen} 
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigate={handleNavigate}
        onExport={() => setIsExportOpen(true)}
        onToggleShortcuts={() => setIsShortcutsOpen(true)}
      />
      <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      <ExportDrawer isOpen={isExportOpen} onClose={() => setIsExportOpen(false)} />
      <InteractiveTutorial />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <SessionProvider>
        <AppContent />
      </SessionProvider>
    </ThemeProvider>
  );
}

export default App;
