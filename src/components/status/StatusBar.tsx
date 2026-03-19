import { useMemo } from 'react';
import { 
  Shield, 
  Activity,
  Cpu
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { computeQualityScore } from '@/services/qualityScore';

export function StatusBar() {
  const { state } = useSession();

  const quality = useMemo(() => {
    if (!state.currentData) return null;
    return computeQualityScore(state.currentData);
  }, [state.currentData]);

  return (
    <div className="h-7 bg-card dark:bg-surface-1 flex items-center justify-between px-4 text-[11px] relative z-10 border-t border-border">
      {/* Left - Compact security indicator */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Shield className="w-3 h-3" />
          <span>Read-Only Sandbox</span>
        </div>

        {state.currentData && (
          <div className="flex items-center gap-1.5 text-muted-foreground pl-3 border-l border-border">
            <span>
              {state.currentData.rowCount.toLocaleString()} × {state.currentData.columnCount}
            </span>
            <span className="hidden sm:inline text-muted-foreground/60">·</span>
            <span className="hidden sm:inline truncate max-w-[160px]">{state.dataSource?.name}</span>
          </div>
        )}
      </div>

      {/* Center/Right - Quality + Status */}
      <div className="flex items-center gap-3">
        {quality && (
          <div
            className="flex items-center gap-1.5"
            title={`Data Quality Score: ${quality.grade} (${quality.overall}/100)\nA=Excellent (75+), B=Good (50-74), C/D=Needs improvement`}
          >
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                quality.overall >= 75 ? 'bg-emerald-500/15 text-emerald-400' :
                quality.overall >= 50 ? 'bg-amber-500/15 text-amber-400' :
                'bg-red-500/15 text-red-400'
              }`}
            >
              {quality.grade} {quality.overall}
            </span>
          </div>
        )}

        {state.isProcessing && (
          <div className="flex items-center gap-1.5 text-nexus-sand-400">
            <Cpu className="w-3 h-3 animate-spin" />
            <span>Processing…</span>
          </div>
        )}
        
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Activity className="w-3 h-3 text-nexus-teal-400" />
          <span className="hidden sm:inline">Connected</span>
        </div>
      </div>
    </div>
  );
}
