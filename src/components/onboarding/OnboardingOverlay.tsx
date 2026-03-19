import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, Sparkles, Download, ArrowRight, X } from 'lucide-react';

const ONBOARDING_KEY = 'nexus-onboarding-seen';

interface Step {
  icon: React.ReactNode;
  title: string;
  description: string;
  accent: string;
}

const steps: Step[] = [
  {
    icon: <Upload className="w-7 h-7" />,
    title: 'Upload Your Data',
    description: 'Import CSV, Excel, or connect to databases. Start with a sample dataset to explore.',
    accent: 'from-emerald-500/20 to-teal-500/20',
  },
  {
    icon: <Sparkles className="w-7 h-7" />,
    title: 'Clean & Transform',
    description: 'Nexus auto-detects issues like missing values, outliers, and type errors. Fix them in one click.',
    accent: 'from-primary/20 to-amber-500/20',
  },
  {
    icon: <Download className="w-7 h-7" />,
    title: 'Export & Share',
    description: 'Download your cleaned data with a reproducible Python pipeline, ready for production.',
    accent: 'from-blue-500/20 to-violet-500/20',
  },
];

export function OnboardingOverlay() {
  const [visible, setVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const seen = localStorage.getItem(ONBOARDING_KEY);
    if (!seen) {
      setVisible(true);
    }
  }, []);

  const dismiss = () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    setVisible(false);
  };

  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      dismiss();
    }
  };

  if (!visible) return null;

  const step = steps[currentStep];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center"
      >
        {/* Backdrop */}
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={dismiss} />

        {/* Card */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative w-[420px] max-w-[90vw] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
        >
          {/* Skip button */}
          <button
            onClick={dismiss}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors z-10"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Accent gradient band */}
          <div className={`h-1.5 bg-gradient-to-r ${step.accent}`} />

          {/* Content */}
          <div className="p-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.2 }}
              >
                {/* Icon */}
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${step.accent} border border-border flex items-center justify-center mb-5 text-foreground`}>
                  {step.icon}
                </div>

                {/* Step counter */}
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                  Step {currentStep + 1} of {steps.length}
                </p>

                {/* Title */}
                <h2 className="text-xl font-semibold text-foreground mb-2">
                  {step.title}
                </h2>

                {/* Description */}
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {step.description}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Footer */}
          <div className="px-8 pb-6 flex items-center justify-between">
            {/* Dots */}
            <div className="flex items-center gap-2">
              {steps.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === currentStep
                      ? 'w-6 bg-primary'
                      : i < currentStep
                      ? 'w-1.5 bg-primary/40'
                      : 'w-1.5 bg-border'
                  }`}
                />
              ))}
            </div>

            {/* Action */}
            <div className="flex items-center gap-3">
              {currentStep < steps.length - 1 && (
                <button
                  onClick={dismiss}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  Skip
                </button>
              )}
              <button
                onClick={nextStep}
                className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 transition-all hover:-translate-y-0.5"
              >
                {currentStep < steps.length - 1 ? (
                  <>
                    Next
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  'Get Started'
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
