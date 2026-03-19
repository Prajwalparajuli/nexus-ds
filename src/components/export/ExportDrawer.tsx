import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Download, 
  FileCode, 
  FileText, 
  FileSpreadsheet,
  Package,
  Check,
  Copy,
  ChevronRight,
  Terminal,
  BarChart2,
  FileJson,
  Globe
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { generateExportBundle } from '@/services/dataService';
import { cn } from '@/lib/utils';
import JSZip from 'jszip';

interface ExportDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FilePreviewProps {
  icon: React.ReactNode;
  name: string;
  size: string;
  description: string;
  content?: string;
  onDownload?: () => void;
}

function FilePreview({ icon, name, size, description, content, onDownload }: FilePreviewProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (content) {
      navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-surface-1/50 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 flex items-center gap-4 hover:bg-surface-2/50 transition-colors"
      >
        <div className="w-12 h-12 rounded-xl bg-surface-2 flex items-center justify-center flex-shrink-0">
          {icon}
        </div>
        <div className="flex-1 text-left">
          <div className="flex items-center gap-2">
            <h4 className="font-medium text-foreground">{name}</h4>
            <span className="text-xs text-muted-foreground">{size}</span>
          </div>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <div className="flex items-center gap-1">
          {onDownload && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDownload();
              }}
              className="p-2 rounded-lg text-primary hover:bg-primary/10 transition-colors"
              title={`Download ${name}`}
            >
              <Download className="w-4 h-4" />
            </button>
          )}
          <ChevronRight className={cn(
            "w-5 h-5 text-muted-foreground transition-transform",
            expanded && "rotate-90"
          )} />
        </div>
      </button>

      <AnimatePresence>
        {expanded && content && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="border-t border-border"
          >
            <div className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground uppercase tracking-wider">Preview</span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 text-xs text-primary hover:text-primary transition-colors"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 rounded-lg bg-secondary dark:bg-slate-950 font-mono text-xs text-muted-foreground overflow-x-auto max-h-48 overflow-y-auto custom-scrollbar">
                {content.slice(0, 1000)}{content.length > 1000 && '...'}
              </pre>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Use showSaveFilePicker (File System Access API) for reliable named downloads
async function saveFileWithPicker(content: string | Uint8Array, suggestedName: string, mimeType: string, extensions: string[]) {
  // Modern File System Access API — opens native Save As dialog
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await (window as unknown as { showSaveFilePicker: (opts: unknown) => Promise<FileSystemFileHandle> }).showSaveFilePicker({
        suggestedName,
        types: [{
          description: suggestedName,
          accept: { [mimeType]: extensions }
        }]
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return true;
    } catch (err) {
      // User cancelled the dialog
      if (err instanceof Error && err.name === 'AbortError') return false;
      console.error('[Nexus Export] showSaveFilePicker failed:', err);
    }
  }
  
  // Fallback: blob URL approach
  const blob = content instanceof Uint8Array 
    ? new Blob([content], { type: mimeType })
    : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
  return true;
}

export function ExportDrawer({ isOpen, onClose }: ExportDrawerProps) {
  const { state } = useSession();
  const [isExporting, setIsExporting] = useState(false);
  const [exportComplete, setExportComplete] = useState(false);

  const bundle = state.currentData 
    ? generateExportBundle(state.currentData, state.lineage)
    : null;

  // Download individual file
  const handleDownloadFile = async (filename: string, content: string, mimeType: string, ext: string) => {
    await saveFileWithPicker(content, filename, mimeType, [ext]);
  };

  // Download all as zip
  const handleExportZip = async () => {
    setIsExporting(true);
    
    if (!bundle) {
      setIsExporting(false);
      return;
    }

    try {
      const zip = new JSZip();
      zip.file('cleaned_data.csv', bundle.cleanedData);
      zip.file('pipeline.py', bundle.pipelineScript);
      zip.file('requirements.txt', bundle.requirements);
      zip.file('eda_report.py', bundle.edaReport);
      zip.file('visualizations.py', bundle.visualizations);
      zip.file('column_stats.json', bundle.columnStats);
      zip.file('eda_report.html', bundle.htmlReport);

      const zipData = await zip.generateAsync({ type: 'uint8array' });
      await saveFileWithPicker(zipData, 'nexus_export.zip', 'application/zip', ['.zip']);
    } catch (err) {
      console.error('[Nexus Export] ZIP failed:', err);
    }
    
    setIsExporting(false);
    setExportComplete(true);
    
    setTimeout(() => {
      setExportComplete(false);
    }, 2000);
  };

  if (!bundle) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Drawer */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed bottom-0 left-0 right-0 h-[85vh] bg-background border-t border-border z-50 rounded-t-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="h-16 border-b border-border flex items-center justify-between px-6 bg-surface-1/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
                  <Package className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Export Project Bundle</h2>
                  <p className="text-sm text-muted-foreground">
                    {state.lineage.length} transformations • {state.currentData?.rowCount.toLocaleString()} rows
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-2 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="h-[calc(85vh-4rem)] overflow-auto custom-scrollbar p-6">
              <div className="max-w-4xl mx-auto">
                {/* Files Grid — each with individual download button */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                  {/* ★ HTML Report — most immediately useful */}
                  <div className="md:col-span-2">
                    <FilePreview
                      icon={<Globe className="w-6 h-6 text-emerald-400" />}
                      name="eda_report.html"
                      size={`${(bundle.htmlReport.length / 1024).toFixed(1)} KB`}
                      description="Interactive EDA dashboard — open in any browser, no Python needed"
                      content={bundle.htmlReport}
                      onDownload={() => handleDownloadFile('nexus_eda_report.html', bundle.htmlReport, 'text/html', '.html')}
                    />
                  </div>

                  <FilePreview
                    icon={<FileSpreadsheet className="w-6 h-6 text-nexus-teal-400" />}
                    name="cleaned_data.csv"
                    size={`${(bundle.cleanedData.length / 1024).toFixed(1)} KB`}
                    description="Final cleaned dataset with all transformations applied"
                    content={bundle.cleanedData}
                    onDownload={() => handleDownloadFile('nexus_cleaned_data.csv', bundle.cleanedData, 'text/csv', '.csv')}
                  />

                  <FilePreview
                    icon={<FileCode className="w-6 h-6 text-primary" />}
                    name="pipeline.py"
                    size={`${(bundle.pipelineScript.length / 1024).toFixed(1)} KB`}
                    description="Reproducible Python script with all cleaning steps"
                    content={bundle.pipelineScript}
                    onDownload={() => handleDownloadFile('nexus_pipeline.py', bundle.pipelineScript, 'text/x-python', '.py')}
                  />

                  <FilePreview
                    icon={<FileText className="w-6 h-6 text-nexus-sand-400" />}
                    name="requirements.txt"
                    size={`${(bundle.requirements.length / 1024).toFixed(1)} KB`}
                    description="Python dependencies for running the pipeline"
                    content={bundle.requirements}
                    onDownload={() => handleDownloadFile('nexus_requirements.txt', bundle.requirements, 'text/plain', '.txt')}
                  />

                  <FilePreview
                    icon={<FileCode className="w-6 h-6 text-purple-400" />}
                    name="eda_report.py"
                    size={`${(bundle.edaReport.length / 1024).toFixed(1)} KB`}
                    description="ydata-profiling script — generates full HTML EDA report"
                    content={bundle.edaReport}
                    onDownload={() => handleDownloadFile('nexus_eda_report.py', bundle.edaReport, 'text/x-python', '.py')}
                  />

                  <FilePreview
                    icon={<BarChart2 className="w-6 h-6 text-green-400" />}
                    name="visualizations.py"
                    size={`${(bundle.visualizations.length / 1024).toFixed(1)} KB`}
                    description="Matplotlib/Seaborn charts — distributions, box plots, correlations"
                    content={bundle.visualizations}
                    onDownload={() => handleDownloadFile('nexus_visualizations.py', bundle.visualizations, 'text/x-python', '.py')}
                  />

                  <FilePreview
                    icon={<FileJson className="w-6 h-6 text-cyan-400" />}
                    name="column_stats.json"
                    size={`${(bundle.columnStats.length / 1024).toFixed(1)} KB`}
                    description="Full column statistics dump (percentiles, skewness, kurtosis, etc.)"
                    content={bundle.columnStats}
                    onDownload={() => handleDownloadFile('nexus_column_stats.json', bundle.columnStats, 'application/json', '.json')}
                  />
                </div>

                {/* Session Summary */}
                <div className="rounded-xl border border-border bg-surface-1/50 p-6 mb-8">
                  <h3 className="text-lg font-medium text-foreground mb-4">Session Summary</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 rounded-lg bg-secondary dark:bg-slate-950/50">
                      <p className="text-2xl font-bold text-primary">
                        {state.lineage.filter(l => l.cleaningStep).length}
                      </p>
                      <p className="text-sm text-muted-foreground">Cleaning Steps</p>
                    </div>
                    <div className="p-4 rounded-lg bg-secondary dark:bg-slate-950/50">
                      <p className="text-2xl font-bold text-nexus-teal-400">
                        {state.issues.length}
                      </p>
                      <p className="text-sm text-muted-foreground">Issues Detected</p>
                    </div>
                    <div className="p-4 rounded-lg bg-secondary dark:bg-slate-950/50">
                      <p className="text-2xl font-bold text-nexus-sand-400">
                        {state.charts.length}
                      </p>
                      <p className="text-sm text-muted-foreground">Charts Generated</p>
                    </div>
                    <div className="p-4 rounded-lg bg-secondary dark:bg-slate-950/50">
                      <p className="text-2xl font-bold text-purple-400">
                        {state.features.length}
                      </p>
                      <p className="text-sm text-muted-foreground">Features Created</p>
                    </div>
                  </div>
                </div>

                {/* Export Buttons */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <Terminal className="w-4 h-4" />
                    <span>Click ↓ on each file to download individually, or download all as zip</span>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleExportZip}
                      disabled={isExporting || exportComplete}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-medium transition-all",
                        exportComplete
                          ? "bg-nexus-teal-400 text-white"
                          : "bg-primary hover:bg-primary text-white",
                        isExporting && "opacity-70 cursor-not-allowed"
                      )}
                    >
                      {isExporting ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Creating Bundle...
                        </>
                      ) : exportComplete ? (
                        <>
                          <Check className="w-5 h-5" />
                          Saved!
                        </>
                      ) : (
                        <>
                          <Package className="w-5 h-5" />
                          Save .zip Bundle
                        </>
                      )}
                    </button>

                    <button
                      onClick={async () => {
                        await handleDownloadFile('nexus_cleaned_data.csv', bundle.cleanedData, 'text/csv', '.csv');
                      }}
                      className="flex items-center gap-2 px-6 py-3 rounded-xl font-medium border border-border bg-surface-1 hover:bg-surface-2 text-foreground transition-all"
                    >
                      <FileSpreadsheet className="w-5 h-5 text-nexus-teal-400" />
                      Save CSV Only
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
