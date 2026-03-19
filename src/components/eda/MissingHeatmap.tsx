import { useMemo } from 'react';
import { useSession } from '@/store/SessionContext';

interface MissingHeatmapProps {
  maxRows?: number;
}

export function MissingHeatmap({ maxRows = 200 }: MissingHeatmapProps) {
  const { state } = useSession();

  const { grid, columns, totalRows, totalMissing } = useMemo(() => {
    if (!state.currentData) return { grid: [] as boolean[][], columns: [] as string[], totalRows: 0, totalMissing: 0 };

    const df = state.currentData;
    const cols = df.columns.map(c => c.name);
    const sampleRows = df.rows.slice(0, maxRows);
    let missing = 0;

    const g = sampleRows.map(row =>
      cols.map(col => {
        const val = row[col];
        const isMissing = val === null || val === undefined || val === '' || (typeof val === 'number' && isNaN(val));
        if (isMissing) missing++;
        return isMissing;
      })
    );

    return { grid: g, columns: cols, totalRows: sampleRows.length, totalMissing: missing };
  }, [state.currentData, maxRows]);

  if (!state.currentData || columns.length === 0) {
    return (
      <div className="text-center py-8 text-xs text-muted-foreground">
        No data loaded for missing value analysis.
      </div>
    );
  }

  const totalCells = totalRows * columns.length;
  const missingPct = totalCells > 0 ? ((totalMissing / totalCells) * 100).toFixed(1) : '0.0';

  // Column-level missing counts
  const colMissing = columns.map((_, ci) => {
    let count = 0;
    grid.forEach(row => { if (row[ci]) count++; });
    return count;
  });

  // Pixel size per cell
  const cellW = Math.max(2, Math.min(12, Math.floor(400 / columns.length)));
  const cellH = Math.max(1, Math.min(3, Math.floor(300 / totalRows)));

  return (
    <div className="space-y-3">
      {/* Stats header */}
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">
          Showing {totalRows} rows × {columns.length} columns
        </span>
        <span className={totalMissing === 0 ? 'text-emerald-400' : 'text-amber-400'}>
          {totalMissing.toLocaleString()} missing ({missingPct}%)
        </span>
      </div>

      {/* Column labels */}
      <div className="overflow-x-auto">
        <div style={{ display: 'flex', gap: '0px', marginLeft: 0 }}>
          {columns.map((col, ci) => (
            <div
              key={col}
              style={{ width: cellW, minWidth: cellW }}
              className="text-center"
              title={`${col}: ${colMissing[ci]} missing`}
            >
              <div
                className="h-1 rounded-sm mx-[0.5px]"
                style={{
                  background: colMissing[ci] === 0
                    ? 'var(--color-emerald-400, #34d399)'
                    : `rgba(251, 191, 36, ${Math.min(colMissing[ci] / totalRows, 1)})`,
                }}
              />
            </div>
          ))}
        </div>

        {/* Heatmap grid */}
        <div
          className="mt-1 rounded overflow-hidden"
          style={{ maxHeight: 300, overflow: 'hidden' }}
        >
          <canvas
            ref={canvas => {
              if (!canvas) return;
              const ctx = canvas.getContext('2d');
              if (!ctx) return;

              canvas.width = columns.length * cellW;
              canvas.height = totalRows * cellH;

              // Clear
              ctx.fillStyle = '#1a1f1a';
              ctx.fillRect(0, 0, canvas.width, canvas.height);

              // Draw cells
              for (let ri = 0; ri < grid.length; ri++) {
                for (let ci = 0; ci < grid[ri].length; ci++) {
                  if (grid[ri][ci]) {
                    ctx.fillStyle = '#fbbf24'; // amber for missing
                  } else {
                    ctx.fillStyle = 'rgba(163, 177, 138, 0.15)'; // faint sage for present
                  }
                  ctx.fillRect(ci * cellW, ri * cellH, cellW - 0.5, cellH - 0.5);
                }
              }
            }}
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-[10px] text-muted-foreground">
        <div className="flex items-center gap-1">
          <div className="w-3 h-2 rounded-sm" style={{ background: 'rgba(163, 177, 138, 0.15)' }} />
          <span>Present</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-2 rounded-sm bg-amber-400" />
          <span>Missing</span>
        </div>
      </div>
    </div>
  );
}
