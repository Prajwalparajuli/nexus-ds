import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, 
  Database, 
  Code2, 
  BarChart3, 
  Wand2, 
  Settings, 
  Moon, 
  Sun, 
  Monitor,
  Keyboard,
  FileJson,
  FileSpreadsheet,
  FileCode
} from 'lucide-react';
import { toast } from 'sonner';
import { useTheme } from '@/store/ThemeContext';
import { cn } from '@/lib/utils';

interface Command {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  shortcut?: string[];
  action: () => void;
  category: string;
  iconColor?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (view: string) => void;
  onExport: () => void;
  onToggleShortcuts: () => void;
}

export function CommandPalette({ 
  isOpen, 
  onClose, 
  onNavigate, 
  onExport,
  onToggleShortcuts 
}: CommandPaletteProps) {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { setTheme } = useTheme();

  const commands: Command[] = useMemo(() => [
    // Navigation
    {
      id: 'nav-ingestion',
      title: 'Go to Data Ingestion',
      description: 'Load data from various sources',
      icon: <Database className="w-4 h-4" />,
      shortcut: ['⌘', '1'],
      action: () => { onNavigate('ingestion'); onClose(); },
      category: 'Navigation',
      iconColor: 'text-nexus-teal-400 bg-nexus-teal-400/10 border-emerald-500/15',
    },
    {
      id: 'nav-workbench',
      title: 'Go to Cleaning Lab',
      description: 'Clean and transform your data',
      icon: <Code2 className="w-4 h-4" />,
      shortcut: ['⌘', '2'],
      action: () => { onNavigate('workbench'); onClose(); },
      category: 'Navigation',
      iconColor: 'text-primary bg-primary/10 border-primary/15',
    },
    {
      id: 'nav-eda',
      title: 'Go to EDA & Insights',
      description: 'Explore data with visualizations',
      icon: <BarChart3 className="w-4 h-4" />,
      shortcut: ['⌘', '3'],
      action: () => { onNavigate('eda'); onClose(); },
      category: 'Navigation',
      iconColor: 'text-primary bg-primary/10 border-primary/15',
    },
    {
      id: 'nav-features',
      title: 'Go to Feature Forge',
      description: 'Create new features',
      icon: <Wand2 className="w-4 h-4" />,
      action: () => { onNavigate('features'); onClose(); },
      category: 'Navigation',
      iconColor: 'text-nexus-sand-400 bg-nexus-sand-400/10 border-amber-500/15',
    },
    // Theme
    {
      id: 'theme-dark',
      title: 'Switch to Dark Theme',
      description: 'Use dark color scheme',
      icon: <Moon className="w-4 h-4" />,
      action: () => { setTheme('dark'); onClose(); },
      category: 'Appearance',
      iconColor: 'text-muted-foreground bg-slate-500/10 border-border/15',
    },
    {
      id: 'theme-light',
      title: 'Switch to Light Theme',
      description: 'Use light color scheme',
      icon: <Sun className="w-4 h-4" />,
      action: () => { setTheme('light'); onClose(); },
      category: 'Appearance',
      iconColor: 'text-nexus-sand-400 bg-nexus-sand-400/10 border-amber-500/15',
    },
    {
      id: 'theme-system',
      title: 'Use System Theme',
      description: 'Follow system preference',
      icon: <Monitor className="w-4 h-4" />,
      action: () => { setTheme('system'); onClose(); },
      category: 'Appearance',
      iconColor: 'text-nexus-teal-400 bg-sky-500/10 border-sky-500/15',
    },
    // Export
    {
      id: 'export-csv',
      title: 'Export as CSV',
      description: 'Download cleaned data as CSV',
      icon: <FileSpreadsheet className="w-4 h-4" />,
      action: () => { onExport(); onClose(); },
      category: 'Export',
      iconColor: 'text-nexus-teal-400 bg-nexus-teal-400/10 border-emerald-500/15',
    },
    {
      id: 'export-json',
      title: 'Export as JSON',
      description: 'Download data as JSON',
      icon: <FileJson className="w-4 h-4" />,
      action: () => { onExport(); onClose(); },
      category: 'Export',
      iconColor: 'text-nexus-sand-400 bg-nexus-sand-400/10 border-amber-500/15',
    },
    {
      id: 'export-pipeline',
      title: 'Export Pipeline Script',
      description: 'Download Python pipeline',
      icon: <FileCode className="w-4 h-4" />,
      action: () => { onExport(); onClose(); },
      category: 'Export',
      iconColor: 'text-primary bg-primary/10 border-primary/15',
    },
    // Tools
    {
      id: 'shortcuts',
      title: 'Keyboard Shortcuts',
      description: 'View all available shortcuts',
      icon: <Keyboard className="w-4 h-4" />,
      shortcut: ['⇧', '?'],
      action: () => { onToggleShortcuts(); onClose(); },
      category: 'Tools',
      iconColor: 'text-primary bg-primary/10 border-primary/15',
    },
    {
      id: 'settings',
      title: 'Settings',
      description: 'Configure Nexus DS',
      icon: <Settings className="w-4 h-4" />,
      action: () => { toast.info('Settings coming soon'); onClose(); },
      category: 'Tools',
      iconColor: 'text-muted-foreground bg-slate-500/10 border-border/15',
    },
  ], [onNavigate, onExport, onToggleShortcuts, setTheme]);

  const filteredCommands = useMemo(() => {
    if (!search.trim()) return commands;
    const lower = search.toLowerCase();
    return commands.filter(cmd => 
      cmd.title.toLowerCase().includes(lower) ||
      cmd.description.toLowerCase().includes(lower) ||
      cmd.category.toLowerCase().includes(lower)
    );
  }, [commands, search]);

  const groupedCommands = useMemo(() => {
    const groups: Record<string, Command[]> = {};
    filteredCommands.forEach(cmd => {
      if (!groups[cmd.category]) groups[cmd.category] = [];
      groups[cmd.category].push(cmd);
    });
    return groups;
  }, [filteredCommands]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(i => Math.min(i + 1, filteredCommands.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(i => Math.max(i - 1, 0));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const cmd = filteredCommands[selectedIndex];
        if (cmd) cmd.action();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredCommands, selectedIndex, onClose]);

  if (!isOpen) return null;

  let globalIndex = 0;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-start justify-center pt-[20vh]"
      >
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
          onClick={e => e.stopPropagation()}
          className="w-full max-w-2xl glass-card rounded-2xl shadow-floating overflow-hidden"
        >
          {/* Gradient accent line */}
          <div className="h-[2px] bg-gradient-to-r from-primary via-primary/60 to-primary" />

          {/* Search Input */}
          <div className="flex items-center gap-3 px-5 py-4 border-b border-border/40 dark:border-border/40">
            <Search className="w-5 h-5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search commands..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 bg-transparent text-foreground dark:text-foreground placeholder:text-muted-foreground dark:placeholder:text-muted-foreground outline-none text-sm"
              autoFocus
            />
            <kbd className="kbd-premium">ESC</kbd>
          </div>

          {/* Commands List */}
          <div className="max-h-[60vh] overflow-auto custom-scrollbar py-2">
            {Object.entries(groupedCommands).map(([category, cmds]) => (
              <div key={category}>
                <div className="px-5 py-2">
                  <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-[0.15em]">
                    {category}
                  </span>
                </div>
                {cmds.map((cmd) => {
                  const isSelected = globalIndex === selectedIndex;
                  const currentIndex = globalIndex++;
                  
                  return (
                    <button
                      key={cmd.id}
                      onClick={cmd.action}
                      onMouseEnter={() => setSelectedIndex(currentIndex)}
                      className={cn(
                        "w-full px-4 py-2.5 flex items-center gap-3 transition-all duration-200 mx-1 rounded-lg",
                        isSelected 
                          ? "bg-primary/10 border-l-2 border-primary" 
                          : "hover:bg-secondary/60 dark:hover:bg-surface-2/40 border-l-2 border-transparent"
                      )}
                      style={{ width: 'calc(100% - 8px)' }}
                    >
                      <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center border transition-all duration-200",
                        cmd.iconColor || "text-muted-foreground bg-surface-2 border-border"
                      )}>
                        {cmd.icon}
                      </div>
                      <div className="flex-1 text-left">
                        <div className={cn(
                          "text-sm font-medium",
                          isSelected ? "text-primary dark:text-primary" : "text-slate-800 dark:text-foreground"
                        )}>
                          {cmd.title}
                        </div>
                        <div className="text-xs text-muted-foreground">{cmd.description}</div>
                      </div>
                      {cmd.shortcut && (
                        <div className="flex items-center gap-1">
                          {cmd.shortcut.map((key, i) => (
                            <kbd key={i} className="kbd-premium">{key}</kbd>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
            
            {filteredCommands.length === 0 && (
              <div className="px-4 py-8 text-center text-muted-foreground text-sm">
                No commands found
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-border/30 dark:border-border/30 flex items-center justify-between text-xs text-muted-foreground bg-slate-50/20 dark:bg-surface-2/20">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <kbd className="kbd-premium text-[10px]">↑↓</kbd>
                navigate
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="kbd-premium text-[10px]">↵</kbd>
                select
              </span>
            </div>
            <div>{filteredCommands.length} commands</div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
