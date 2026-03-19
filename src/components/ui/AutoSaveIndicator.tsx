import { useState, useEffect } from 'react';
import { Check, CloudOff, Loader2 } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { cn } from '@/lib/utils';

type SaveStatus = 'saved' | 'saving' | 'offline' | 'error';

export function AutoSaveIndicator() {
  const { state } = useSession();
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [lastSaved, setLastSaved] = useState<Date>(new Date());

  useEffect(() => {
    // Simulate auto-save when data changes
    const hasChanges = state.lineage.length > 0 || state.features.length > 0;
    
    if (hasChanges) {
      setStatus('saving');
      const timer = setTimeout(() => {
        setStatus('saved');
        setLastSaved(new Date());
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [state.lineage, state.features, state.updatedAt]);

  const statusConfig = {
    saved: {
      icon: <Check className="w-3.5 h-3.5" />,
      text: 'Saved',
      color: 'text-nexus-teal-400',
      bgColor: 'bg-nexus-teal-400/10',
    },
    saving: {
      icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
      text: 'Saving...',
      color: 'text-nexus-sand-400',
      bgColor: 'bg-nexus-sand-400/10',
    },
    offline: {
      icon: <CloudOff className="w-3.5 h-3.5" />,
      text: 'Offline',
      color: 'text-muted-foreground',
      bgColor: 'bg-slate-400/10',
    },
    error: {
      icon: <CloudOff className="w-3.5 h-3.5" />,
      text: 'Save failed',
      color: 'text-red-400',
      bgColor: 'bg-red-400/10',
    },
  };

  const config = statusConfig[status];

  return (
    <div
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors",
        config.bgColor,
        config.color
      )}
      title={`Last saved: ${lastSaved.toLocaleTimeString()}`}
    >
      {config.icon}
      <span>{config.text}</span>
    </div>
  );
}
