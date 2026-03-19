import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronRight, AlertTriangle, Shield, Eye, Code, Copy, Check } from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { classifyDomain, type DomainInsight } from '@/services/domainClassifier';
import { scanPrivacy, type PrivacyFinding } from '@/services/privacyScanner';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

// ─── Risk Badge ────────────────────────────────────────────

function RiskBadge({ severity }: { severity: string }) {
  const colors: Record<string, string> = {
    low: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    medium: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
    critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  };
  return (
    <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full border font-semibold uppercase tracking-wide', colors[severity] || colors.low)}>
      {severity}
    </span>
  );
}

// ─── Code Block ────────────────────────────────────────────

function CodeBlock({ code, language = 'python' }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group mt-2">
      <pre className="text-[11px] bg-[var(--bg-tertiary)] rounded-lg p-3 overflow-x-auto border border-[var(--border-subtle)] font-mono text-[var(--text-secondary)] leading-relaxed">
        <code>{code}</code>
      </pre>
      <button
        onClick={handleCopy}
        className="absolute top-2 right-2 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
      >
        {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-[var(--text-muted)]" />}
      </button>
      <span className="absolute bottom-1 right-2 text-[9px] text-[var(--text-muted)] opacity-50">{language}</span>
    </div>
  );
}

// ─── Insight Card ──────────────────────────────────────────

function InsightCard({ insight }: { insight: DomainInsight }) {
  const [expanded, setExpanded] = useState(false);
  const icons: Record<string, string> = {
    info: '💡',
    suggestion: '🔧',
    warning: '⚠️',
    critical: '🚨',
  };
  const bg: Record<string, string> = {
    info: 'border-blue-500/20 bg-blue-500/5',
    suggestion: 'border-cyan-500/20 bg-cyan-500/5',
    warning: 'border-amber-500/20 bg-amber-500/5',
    critical: 'border-red-500/20 bg-red-500/5',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('rounded-lg border p-3 cursor-pointer transition-colors hover:bg-[var(--bg-secondary)]', bg[insight.severity])}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-start gap-2">
        <span className="text-sm mt-0.5 shrink-0">{icons[insight.severity]}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold text-[var(--text-primary)] truncate">{insight.title}</h4>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] text-[var(--text-muted)] shrink-0">{insight.category}</span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">{insight.description}</p>
          {insight.code && expanded && <CodeBlock code={insight.code} />}
          {insight.code && (
            <button className="flex items-center gap-1 text-[10px] text-[var(--text-muted)] mt-2 hover:text-[var(--text-secondary)]">
              <Code className="w-3 h-3" />
              {expanded ? 'Hide code' : 'View suggested code'}
              {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// ─── Privacy Finding Row ──────────────────────────────────

function FindingRow({ finding }: { finding: PrivacyFinding }) {
  return (
    <div className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-[var(--bg-secondary)] transition-colors border border-transparent hover:border-[var(--border-subtle)]">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <code className="text-[11px] font-mono text-[var(--text-primary)] bg-[var(--bg-tertiary)] px-1.5 py-0.5 rounded">{finding.column}</code>
          <RiskBadge severity={finding.severity} />
          <span className="text-[9px] text-[var(--text-muted)] px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)]">{finding.regulation}</span>
        </div>
        <p className="text-[10px] text-[var(--text-secondary)] mt-1">{finding.recommendation}</p>
      </div>
    </div>
  );
}

// ─── Main Panel ────────────────────────────────────────────

interface DomainIntelligencePanelProps {
  className?: string;
}

export function DomainIntelligencePanel({ className }: DomainIntelligencePanelProps) {
  const { state } = useSession();
  const [activeTab, setActiveTab] = useState<'overview' | 'privacy' | 'columns'>('overview');

  const analysis = useMemo(() => {
    if (!state.currentData) return null;
    const domain = classifyDomain(state.currentData);
    const privacy = scanPrivacy(state.currentData);
    return { domain, privacy };
  }, [state.currentData]);

  if (!state.currentData || !analysis) {
    return null;
  }

  const { domain, privacy } = analysis;

  const tabs = [
    { id: 'overview' as const, label: 'Domain Insights', count: domain.insights.length },
    { id: 'privacy' as const, label: 'Privacy Scanner', count: privacy.findings.length },
    { id: 'columns' as const, label: 'Semantic Map', count: domain.semanticColumns.filter(s => s.semanticType !== 'unknown').length },
  ];

  return (
    <div className={cn('flex flex-col bg-[var(--bg-primary)] rounded-xl border border-[var(--border-subtle)] overflow-hidden', className)}>
      {/* Domain Header */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg">{domain.icon}</span>
            <div>
              <h3 className="text-xs font-bold text-[var(--text-primary)]">{domain.label}</h3>
              <p className="text-[10px] text-[var(--text-muted)]">
                {Math.round(domain.confidence * 100)}% confidence · {domain.description}
              </p>
            </div>
          </div>
          {privacy.findings.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <RiskBadge severity={privacy.overallRisk} />
            </div>
          )}
        </div>

        {/* Privacy warning banner */}
        {privacy.overallRisk !== 'low' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className={cn(
              'mt-2 px-3 py-2 rounded-lg flex items-start gap-2 text-[11px]',
              privacy.overallRisk === 'critical' ? 'bg-red-500/10 border border-red-500/20 text-red-300' :
              privacy.overallRisk === 'high' ? 'bg-orange-500/10 border border-orange-500/20 text-orange-300' :
              'bg-amber-500/10 border border-amber-500/20 text-amber-300'
            )}
          >
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <div>
              <span className="font-semibold">{privacy.summary}</span>
              {privacy.regulations.length > 0 && (
                <span className="block mt-0.5 text-[10px] opacity-75">
                  Applicable: {privacy.regulations.join(', ')}
                </span>
              )}
            </div>
          </motion.div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)]">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex-1 px-3 py-2 text-[11px] font-medium transition-colors relative',
              activeTab === tab.id
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            )}
          >
            <span>{tab.label}</span>
            {tab.count > 0 && (
              <span className="ml-1 text-[9px] px-1 py-0.5 rounded-full bg-[var(--bg-tertiary)]">{tab.count}</span>
            )}
            {activeTab === tab.id && (
              <motion.div
                layoutId="domain-tab"
                className="absolute bottom-0 left-2 right-2 h-0.5 bg-[var(--primary)] rounded-full"
              />
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-3">
        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div key="overview" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
              {domain.insights.length === 0 ? (
                <div className="text-center py-8 text-[var(--text-muted)]">
                  <Eye className="w-6 h-6 mx-auto mb-2 opacity-50" />
                  <p className="text-xs">No domain-specific insights for this dataset.</p>
                  <p className="text-[10px] mt-1">Domain insights appear for healthcare, financial, IoT, and e-commerce data.</p>
                </div>
              ) : (
                domain.insights.map(insight => <InsightCard key={insight.id} insight={insight} />)
              )}

              {domain.warnings.length > 0 && (
                <>
                  <div className="text-[10px] text-[var(--text-muted)] font-semibold uppercase tracking-wider mt-4 mb-2 px-1">
                    Data Warnings ({domain.warnings.length})
                  </div>
                  {domain.warnings.map(w => (
                    <div key={w.id} className="flex items-start gap-2 py-2 px-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-subtle)]">
                      <AlertTriangle className="w-3 h-3 text-amber-400 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[11px] text-[var(--text-primary)]">{w.message}</p>
                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{w.recommendation}</p>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </motion.div>
          )}

          {activeTab === 'privacy' && (
            <motion.div key="privacy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {/* Risk Score */}
              <div className="flex items-center gap-3 mb-3 p-3 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border-subtle)]">
                <div className="relative w-12 h-12">
                  <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke="var(--border-subtle)"
                      strokeWidth="3"
                    />
                    <path
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      fill="none"
                      stroke={privacy.riskScore >= 70 ? '#ef4444' : privacy.riskScore >= 40 ? '#f97316' : privacy.riskScore >= 20 ? '#eab308' : '#22c55e'}
                      strokeWidth="3"
                      strokeDasharray={`${privacy.riskScore}, 100`}
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-[var(--text-primary)]">
                    {privacy.riskScore}
                  </span>
                </div>
                <div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">Privacy Risk Score</div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {privacy.findings.length} sensitive column(s) found
                  </div>
                </div>
              </div>

              {privacy.findings.length === 0 ? (
                <div className="text-center py-6 text-[var(--text-muted)]">
                  <Shield className="w-6 h-6 mx-auto mb-2 opacity-50 text-emerald-400" />
                  <p className="text-xs text-emerald-400">No sensitive data detected</p>
                  <p className="text-[10px] mt-1">Dataset appears safe for sharing.</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {privacy.findings.map(f => <FindingRow key={f.id} finding={f} />)}
                </div>
              )}

              {/* Anonymization steps */}
              {privacy.anonymizationSteps.length > 0 && (
                <div className="mt-4">
                  <div className="text-[10px] text-[var(--text-muted)] font-semibold uppercase tracking-wider mb-2 px-1">
                    Auto-Generated Anonymization Script
                  </div>
                  <CodeBlock
                    code={`import hashlib\nimport pandas as pd\n\ndef anonymize(df):\n    """Auto-generated by Nexus DS Privacy Scanner"""\n    df = df.copy()\n${privacy.anonymizationSteps.map(s => `    \n    # ${s.description}\n    ${s.code}`).join('\n')}\n    \n    return df`}
                  />
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'columns' && (
            <motion.div key="columns" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="space-y-0.5">
                {domain.semanticColumns.map(sem => (
                  <div
                    key={sem.column}
                    className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-[var(--bg-secondary)] transition-colors"
                  >
                    <code className="text-[11px] font-mono text-[var(--text-primary)] w-28 truncate shrink-0">{sem.column}</code>
                    <div className="flex-1 flex items-center gap-1.5">
                      <span className={cn(
                        'text-[10px] px-1.5 py-0.5 rounded font-medium',
                        sem.semanticType === 'unknown'
                          ? 'bg-[var(--bg-tertiary)] text-[var(--text-muted)]'
                          : 'bg-[var(--primary)]/15 text-[var(--primary)]',
                      )}>
                        {sem.semanticType.replace(/_/g, ' ')}
                      </span>
                      {sem.isPII && <span className="text-[9px] px-1 py-0.5 rounded bg-red-500/15 text-red-400 font-medium">PII</span>}
                      {sem.isPHI && <span className="text-[9px] px-1 py-0.5 rounded bg-orange-500/15 text-orange-400 font-medium">PHI</span>}
                    </div>
                    <div className="w-16 h-1.5 rounded-full bg-[var(--bg-tertiary)] overflow-hidden shrink-0">
                      <div
                        className="h-full rounded-full bg-[var(--primary)]"
                        style={{ width: `${Math.round(sem.confidence * 100)}%` }}
                      />
                    </div>
                    <span className="text-[9px] text-[var(--text-muted)] w-8 text-right shrink-0">{Math.round(sem.confidence * 100)}%</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
