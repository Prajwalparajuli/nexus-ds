import { motion, AnimatePresence } from 'framer-motion';
import { X, Keyboard } from 'lucide-react';
import { shortcutList } from '@/hooks/useKeyboardShortcuts';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
          onClick={e => e.stopPropagation()}
          className="w-full max-w-lg glass-card rounded-2xl shadow-floating overflow-hidden"
        >
          {/* Gradient accent line */}
          <div className="h-[2px] bg-gradient-to-r from-primary via-primary/60 to-primary" />

          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border/40 dark:border-border/40">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/15 to-primary/15 flex items-center justify-center border border-primary/15">
                <Keyboard className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">Keyboard Shortcuts</h2>
                <p className="text-sm text-muted-foreground">Speed up your workflow</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground dark:hover:text-foreground hover:bg-secondary/60 dark:hover:bg-surface-2/60 transition-all duration-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Shortcuts List */}
          <div className="p-5 max-h-[60vh] overflow-auto custom-scrollbar">
            <div className="grid gap-2">
              {shortcutList.map((shortcut, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-xl bg-slate-100/40 dark:bg-surface-2/30 border border-border/30 dark:border-border/30 hover:bg-secondary/50 dark:hover:bg-surface-2/50 transition-all duration-200"
                  style={{ opacity: 1 - index * 0.03 }}
                >
                  <span className="text-sm text-foreground">{shortcut.description}</span>
                  <div className="flex items-center gap-1.5">
                    {shortcut.keys.map((key, i) => (
                      <kbd
                        key={i}
                        className="min-w-[28px] px-2 py-1 rounded-md bg-slate-200/80 dark:bg-surface-3/80 text-foreground text-xs font-mono border border-border/50  text-center shadow-inner-light active:translate-y-px active:shadow-none transition-all duration-100"
                      >
                        {key}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-border/30 dark:border-border/30 bg-slate-50/20 dark:bg-surface-2/20">
            <p className="text-sm text-muted-foreground text-center">
              Press{' '}
              <kbd className="kbd-premium mx-0.5">⇧</kbd>
              <kbd className="kbd-premium mx-0.5">?</kbd>{' '}
              anytime to show this dialog
            </p>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
