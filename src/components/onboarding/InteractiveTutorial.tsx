import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ArrowLeft, X, Upload, Table2, BarChart3, Download, Sparkles, MousePointer } from 'lucide-react';
import { cn } from '@/lib/utils';

const TUTORIAL_KEY = 'nexus-tutorial-v2-seen';

interface TutorialStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  targetId?: string; // DOM element ID to highlight
  position: 'center' | 'bottom-right' | 'top-center' | 'bottom-center';
  action?: string; // instruction for user
}

const STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Welcome to Nexus DS',
    description: 'Nexus DS is a data science workbench. It helps you load, clean, explore, and export datasets — all in your browser. Let me show you around.',
    icon: <Sparkles className="w-6 h-6" />,
    position: 'center',
  },
  {
    id: 'steps',
    title: 'Your Workflow: 3 Simple Steps',
    description: 'Nexus DS follows a simple flow: Load your data → Work with it in the Workspace → Export when done. The step indicator at the top always shows where you are.',
    icon: <MousePointer className="w-6 h-6" />,
    targetId: 'app-header',
    position: 'bottom-center',
  },
  {
    id: 'load',
    title: 'Step 1: Load Your Data',
    description: 'Start by uploading a CSV/Excel file or try the Sample Dataset to explore immediately. Once loaded, you\'ll automatically move to the Workspace.',
    icon: <Upload className="w-6 h-6" />,
    position: 'center',
    action: 'Click "Connect" on sample dataset to try it out',
  },
  {
    id: 'data-table',
    title: 'Step 2a: Data Table',
    description: 'The Data Table shows your raw data. Nexus auto-detects issues like missing values and outliers. You\'ll see an issues panel at the bottom with suggestions to fix them.',
    icon: <Table2 className="w-6 h-6" />,
    targetId: 'workspace-tabs',
    position: 'bottom-center',
  },
  {
    id: 'eda',
    title: 'Step 2b: EDA Charts',
    description: 'Switch to the EDA Charts tab to visualize your data. Nexus generates distribution charts automatically. You can also create custom charts by selecting columns.',
    icon: <BarChart3 className="w-6 h-6" />,
    position: 'center',
  },
  {
    id: 'features',
    title: 'Step 2c: Feature Forge',
    description: 'The Feature Forge tab lets you create new columns from existing ones — math operations, date extraction, encoding, scaling, and more.',
    icon: <Sparkles className="w-6 h-6" />,
    position: 'center',
  },
  {
    id: 'export',
    title: 'Step 3: Export',
    description: 'When you\'re done, click the Export button in the header to download your cleaned dataset as CSV along with a reproducible Python pipeline.',
    icon: <Download className="w-6 h-6" />,
    targetId: 'export-button',
    position: 'bottom-right',
  },
  {
    id: 'done',
    title: 'You\'re Ready!',
    description: 'That\'s it! Start by loading a dataset. Use ⌘K anytime to search commands. Nexus auto-saves your work as you go.',
    icon: <Sparkles className="w-6 h-6" />,
    position: 'center',
  },
];

// Spotlight overlay with a "hole" cut out for highlighted element
function SpotlightOverlay({ targetId, onClick }: { targetId?: string; onClick: () => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!targetId) { setRect(null); return; }
    const el = document.getElementById(targetId);
    if (el) {
      const r = el.getBoundingClientRect();
      setRect(r);
    }
  }, [targetId]);

  if (!rect) {
    // Full overlay, no spotlight
    return <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-[200]" onClick={onClick} />;
  }

  const padding = 8;
  return (
    <div className="fixed inset-0 z-[200]" onClick={onClick}>
      <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <mask id="spotlight-mask">
            <rect width="100%" height="100%" fill="white" />
            <rect
              x={rect.left - padding}
              y={rect.top - padding}
              width={rect.width + padding * 2}
              height={rect.height + padding * 2}
              rx="12"
              fill="black"
            />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(0,0,0,0.6)"
          mask="url(#spotlight-mask)"
          style={{ backdropFilter: 'blur(2px)' }}
        />
        {/* Glow ring around highlighted element */}
        <rect
          x={rect.left - padding}
          y={rect.top - padding}
          width={rect.width + padding * 2}
          height={rect.height + padding * 2}
          rx="12"
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="2"
          className="animate-pulse"
        />
      </svg>
    </div>
  );
}

export function InteractiveTutorial() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const seen = localStorage.getItem(TUTORIAL_KEY);
    if (!seen) {
      // Small delay so the app renders first
      const timer = setTimeout(() => setVisible(true), 800);
      return () => clearTimeout(timer);
    }
  }, []);

  const dismiss = useCallback(() => {
    localStorage.setItem(TUTORIAL_KEY, 'true');
    setVisible(false);
  }, []);

  const next = useCallback(() => {
    if (step < STEPS.length - 1) setStep(s => s + 1);
    else dismiss();
  }, [step, dismiss]);

  const prev = useCallback(() => {
    if (step > 0) setStep(s => s - 1);
  }, [step]);

  // Keyboard navigation
  useEffect(() => {
    if (!visible) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
      if (e.key === 'ArrowRight' || e.key === 'Enter') next();
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [visible, next, prev, dismiss]);

  if (!visible) return null;

  const current = STEPS[step];
  const isCenter = current.position === 'center';
  const isLast = step === STEPS.length - 1;

  // Compute card position based on target
  const getCardStyle = (): React.CSSProperties => {
    if (isCenter || !current.targetId) return {};
    const el = document.getElementById(current.targetId);
    if (!el) return {};
    const r = el.getBoundingClientRect();

    switch (current.position) {
      case 'bottom-center':
        return { position: 'fixed', top: r.bottom + 16, left: '50%', transform: 'translateX(-50%)' };
      case 'bottom-right':
        return { position: 'fixed', top: r.bottom + 16, right: 24 };
      case 'top-center':
        return { position: 'fixed', bottom: window.innerHeight - r.top + 16, left: '50%', transform: 'translateX(-50%)' };
      default:
        return {};
    }
  };

  return (
    <AnimatePresence>
      <SpotlightOverlay targetId={current.targetId} onClick={() => {}} />

      <motion.div
        ref={cardRef}
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.95 }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className={cn(
          "z-[201] w-[400px] max-w-[90vw] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden",
          isCenter ? "fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" : "fixed"
        )}
        style={isCenter ? undefined : getCardStyle()}
        onClick={e => e.stopPropagation()}
      >
        {/* Progress bar */}
        <div className="h-1 bg-secondary">
          <motion.div
            className="h-full bg-primary"
            initial={{ width: 0 }}
            animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Skip */}
          <button
            onClick={dismiss}
            className="absolute top-3 right-3 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              {/* Icon */}
              <div className="w-12 h-12 rounded-xl bg-primary/15 border border-primary/20 flex items-center justify-center mb-4 text-primary">
                {current.icon}
              </div>

              {/* Step counter */}
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">
                {step + 1} of {STEPS.length}
              </p>

              <h2 className="text-lg font-semibold text-foreground mb-2">{current.title}</h2>
              <p className="text-sm text-muted-foreground leading-relaxed">{current.description}</p>

              {current.action && (
                <div className="mt-3 px-3 py-2 rounded-lg bg-primary/10 border border-primary/20 text-xs text-primary font-medium">
                  💡 {current.action}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 flex items-center justify-between">
          {/* Progress dots */}
          <div className="flex items-center gap-1.5">
            {STEPS.map((_, i) => (
              <button
                key={i}
                onClick={() => setStep(i)}
                className={cn(
                  "rounded-full transition-all duration-300",
                  i === step ? 'w-5 h-1.5 bg-primary' : i < step ? 'w-1.5 h-1.5 bg-primary/40' : 'w-1.5 h-1.5 bg-border'
                )}
              />
            ))}
          </div>

          {/* Navigation */}
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={prev}
                className="flex items-center gap-1 px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
            )}
            {!isLast && step === 0 && (
              <button onClick={dismiss} className="text-xs text-muted-foreground hover:text-foreground transition-colors mr-1">
                Skip tutorial
              </button>
            )}
            <button
              onClick={next}
              className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 transition-all hover:-translate-y-0.5"
            >
              {isLast ? 'Get Started' : <>Next <ArrowRight className="w-3.5 h-3.5" /></>}
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
