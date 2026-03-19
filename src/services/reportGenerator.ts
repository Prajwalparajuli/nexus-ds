// ─── Report Generator ─────────────────────────────────────
// HTML-based report generation (no external PDF deps)

import type { DataFrame, CleaningStep, EDAChart } from '@/types/nexus';
import { computeQualityScore } from './qualityScore';

export interface ReportConfig {
  title: string;
  includeQuality: boolean;
  includeStats: boolean;
  includeLineage: boolean;
  includeCharts: boolean;
}

export function generateHTMLReport(
  df: DataFrame,
  cleaningSteps: CleaningStep[],
  charts: EDAChart[],
  config: ReportConfig = {
    title: 'Nexus DS — Data Analysis Report',
    includeQuality: true,
    includeStats: true,
    includeLineage: true,
    includeCharts: true,
  }
): string {
  const quality = computeQualityScore(df);
  const timestamp = new Date().toLocaleString();

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${config.title}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Inter', -apple-system, sans-serif; background: #f8f9fa; color: #1a1a1a; padding: 40px; line-height: 1.6; }
    .container { max-width: 900px; margin: 0 auto; }
    h1 { font-size: 28px; margin-bottom: 8px; color: #1a1f1a; }
    h2 { font-size: 18px; margin: 32px 0 12px; padding-bottom: 8px; border-bottom: 2px solid #a3b18a; color: #344e41; }
    h3 { font-size: 14px; margin: 16px 0 8px; color: #5a6350; }
    .meta { color: #6c757d; font-size: 13px; margin-bottom: 24px; }
    .card { background: white; border: 1px solid #dee2e6; border-radius: 8px; padding: 20px; margin: 12px 0; }
    .score-ring { display: inline-flex; align-items: center; gap: 12px; }
    .grade { font-size: 48px; font-weight: 800; color: ${quality.overall >= 75 ? '#52796f' : quality.overall >= 50 ? '#b8854a' : '#c45b3e'}; }
    .score-num { font-size: 14px; color: #6c757d; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 8px 0; }
    th { background: #f1f3f0; text-align: left; padding: 8px 12px; font-weight: 600; border-bottom: 2px solid #dee2e6; }
    td { padding: 8px 12px; border-bottom: 1px solid #eee; }
    tr:hover td { background: #f8f9f8; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
    .badge-num { background: #e3f2fd; color: #1565c0; }
    .badge-str { background: #e8f5e9; color: #2e7d32; }
    .badge-cat { background: #fff3e0; color: #e65100; }
    .badge-dt { background: #fce4ec; color: #c62828; }
    .badge-bool { background: #f3e5f5; color: #6a1b9a; }
    .dim-bar { height: 6px; border-radius: 3px; background: #e9ecef; margin-top: 4px; }
    .dim-fill { height: 100%; border-radius: 3px; background: #a3b18a; }
    .step-list { list-style: none; counter-reset: step; }
    .step-list li { counter-increment: step; padding: 8px 0 8px 36px; position: relative; border-left: 2px solid #dee2e6; margin-left: 12px; }
    .step-list li::before { content: counter(step); position: absolute; left: -12px; top: 8px; width: 24px; height: 24px; background: #a3b18a; color: white; border-radius: 50%; font-size: 11px; font-weight: 600; display: flex; align-items: center; justify-content: center; }
    code { background: #f1f3f0; padding: 2px 6px; border-radius: 3px; font-size: 12px; font-family: 'JetBrains Mono', monospace; }
    .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #dee2e6; color: #adb5bd; font-size: 11px; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${config.title}</h1>
    <p class="meta">Generated: ${timestamp} • ${df.rowCount.toLocaleString()} rows × ${df.columnCount} columns</p>

    ${config.includeQuality ? `
    <h2>Data Quality</h2>
    <div class="card">
      <div class="score-ring">
        <span class="grade">${quality.grade}</span>
        <div>
          <div style="font-size:24px;font-weight:700;">${quality.overall}/100</div>
          <div class="score-num">Overall Quality Score</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:20px;">
        ${quality.dimensions.map(d => `
        <div>
          <div style="display:flex;justify-content:space-between;font-size:13px;">
            <span>${d.name}</span><strong>${d.score}%</strong>
          </div>
          <div class="dim-bar"><div class="dim-fill" style="width:${d.score}%"></div></div>
          <div style="font-size:11px;color:#6c757d;margin-top:2px;">${d.details}</div>
        </div>`).join('')}
      </div>
    </div>` : ''}

    ${config.includeStats ? `
    <h2>Column Summary</h2>
    <div class="card" style="overflow-x:auto;">
      <table>
        <thead>
          <tr>
            <th>Column</th>
            <th>Type</th>
            <th>Non-Null</th>
            <th>Unique</th>
            <th>Quality</th>
          </tr>
        </thead>
        <tbody>
          ${df.columns.map(col => {
            const nullCount = col.nullCount || 0;
            const nonNullPct = df.rowCount > 0 ? ((df.rowCount - nullCount) / df.rowCount * 100).toFixed(1) : '100.0';
            const typeClass = col.type === 'number' ? 'badge-num' : col.type === 'string' ? 'badge-str' : col.type === 'category' ? 'badge-cat' : col.type === 'datetime' ? 'badge-dt' : 'badge-bool';
            return `<tr>
              <td><strong>${col.name}</strong></td>
              <td><span class="badge ${typeClass}">${col.type}</span></td>
              <td>${nonNullPct}%</td>
              <td>${(col.uniqueCount || 0).toLocaleString()}</td>
              <td>${quality.columnScores.find(c => c.column === col.name)?.score.toFixed(0) || '—'}%</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>` : ''}

    ${config.includeLineage && cleaningSteps.length > 0 ? `
    <h2>Transformation Pipeline</h2>
    <div class="card">
      <ol class="step-list">
        ${cleaningSteps.map(step => `
        <li>
          <strong>${step.description}</strong>
          <div><code>${step.code}</code></div>
        </li>`).join('')}
      </ol>
    </div>` : ''}

    ${config.includeCharts && charts.length > 0 ? `
    <h2>Charts Generated</h2>
    <div class="card">
      <p style="font-size:13px;color:#6c757d;">${charts.length} chart(s) were generated during analysis. Charts are interactive in the application.</p>
      <ul style="margin-top:8px;font-size:13px;">
        ${charts.map(c => `<li><strong>${c.title}</strong> — ${c.type} (${c.data?.labels?.length || 0} data points)</li>`).join('')}
      </ul>
    </div>` : ''}

    <div class="footer">
      Nexus DS — Data Science Workbench • Report auto-generated
    </div>
  </div>
</body>
</html>`;

  return html;
}

export function downloadReport(html: string, filename: string = 'nexus-report.html') {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
