import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Database, 
  Globe, 
  Code, 
  AlertCircle,
  Server,
  Lock,
  ArrowRight,
  Loader2
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import type { DataSourceType } from '@/types/nexus';
import { generateSampleData, analyzeDataIssues } from '@/services/dataService';
import { toast } from 'sonner';

interface DataSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: DataSourceType | null;
}

export function DataSourceModal({ isOpen, onClose, type }: DataSourceModalProps) {
  const { dispatch } = useSession();
  const [isConnecting, setIsConnecting] = useState(false);
  const [config, setConfig] = useState({
    name: '',
    url: '',
    host: '',
    port: '5432',
    database: '',
    username: '',
    password: '',
    method: 'GET',
  });

  if (!type || type === 'csv') return null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsConnecting(true);

    // Simulate connection
    await new Promise(resolve => setTimeout(resolve, 2000));

    const sampleData = generateSampleData('sales');
    const issues = analyzeDataIssues(sampleData);

    dispatch({ type: 'SET_DATA_SOURCE', payload: {
      id: `${type}-${Date.now()}`,
      type: type as any,
      name: config.database || config.url || type.toUpperCase(),
      status: 'connected',
    }});
    dispatch({ type: 'SET_ORIGINAL_DATA', payload: sampleData });
    dispatch({ type: 'SET_DATA', payload: sampleData });
    dispatch({ type: 'SET_ISSUES', payload: issues });
    dispatch({ type: 'SET_CURRENT_STEP', payload: 'cleaning' });

    toast.success(`${type.toUpperCase()} connected successfully!`);
    
    setIsConnecting(false);
    onClose();
  };

  const titles = {
    postgresql: 'Connect to PostgreSQL',
    mysql: 'Connect to MySQL',
    snowflake: 'Connect to Snowflake',
    api: 'Connect to REST API',
    web: 'Configure Web Scraper',
    excel: 'Import Excel Spreadsheet',
    csv: 'Import CSV File'
  };

  const icons = {
    postgresql: <Database className="w-5 h-5 text-primary" />,
    mysql: <Database className="w-5 h-5 text-blue-400" />,
    snowflake: <Database className="w-5 h-5 text-nexus-teal-400" />,
    api: <Code className="w-5 h-5 text-nexus-sand-400" />,
    web: <Globe className="w-5 h-5 text-primary" />,
    excel: <Database className="w-5 h-5 text-nexus-teal-400" />,
    csv: <Database className="w-5 h-5 text-muted-foreground" />,
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="relative w-full max-w-lg bg-surface-1 border border-border rounded-2xl shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-surface-2/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-surface-1 border border-border flex items-center justify-center">
                  {icons[type as keyof typeof icons] || <Server className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-foreground">{titles[type as keyof typeof titles]}</h3>
                  <p className="text-xs text-muted-foreground">Secure Read-Only Connection</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-3 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleConnect} className="p-6 space-y-4">
              {type === 'api' ? (
                <>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Endpoint URL</label>
                    <input
                      required
                      type="url"
                      placeholder="https://api.example.com/data"
                      className="w-full px-4 py-2.5 bg-slate-950 border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/50"
                      value={config.url}
                      onChange={e => setConfig({...config, url: e.target.value})}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Method</label>
                      <select 
                        className="w-full px-4 py-2.5 bg-slate-950 border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/50"
                        value={config.method}
                        onChange={e => setConfig({...config, method: e.target.value})}
                      >
                        <option>GET</option>
                        <option>POST</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Auth Type</label>
                      <select className="w-full px-4 py-2.5 bg-slate-950 border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/50">
                        <option>None</option>
                        <option>Bearer Token</option>
                        <option>API Key</option>
                      </select>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Connection String / Host</label>
                    <div className="relative">
                      <Server className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <input
                        required
                        type="text"
                        placeholder="localhost"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/50"
                        value={config.host}
                        onChange={e => setConfig({...config, host: e.target.value})}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Port</label>
                      <input
                        type="text"
                        placeholder="5432"
                        className="w-full px-4 py-2.5 bg-slate-950 border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/50"
                        value={config.port}
                        onChange={e => setConfig({...config, port: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Database</label>
                      <input
                        required
                        type="text"
                        placeholder="production_db"
                        className="w-full px-4 py-2.5 bg-slate-950 border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/50"
                        value={config.database}
                        onChange={e => setConfig({...config, database: e.target.value})}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Username</label>
                      <input
                        type="text"
                        placeholder="admin"
                        className="w-full px-4 py-2.5 bg-slate-950 border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                          type="password"
                          placeholder="••••••••"
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/50"
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div className="pt-4 flex flex-col gap-3">
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-primary mt-0.5" />
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    Nexus DS uses a secure, sandboxed bridge to connect. Your credentials are never stored on our servers and connections are strictly read-only.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isConnecting}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-primary to-primary text-white font-medium flex items-center justify-center gap-2 hover:shadow-soft transition-all disabled:opacity-50"
                >
                  {isConnecting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Establishing Connection...
                    </>
                  ) : (
                    <>
                      Test & Connect
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
