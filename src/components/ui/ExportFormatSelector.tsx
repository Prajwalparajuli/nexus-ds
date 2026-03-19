import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileSpreadsheet, 
  FileJson, 
  FileCode, 
  FileText,
  Check,
  ChevronDown
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

type ExportFormat = 'csv' | 'json' | 'parquet' | 'python';

interface ExportFormatOption {
  id: ExportFormat;
  name: string;
  description: string;
  icon: React.ReactNode;
  extension: string;
}

const exportFormats: ExportFormatOption[] = [
  {
    id: 'csv',
    name: 'CSV',
    description: 'Comma-separated values',
    icon: <FileSpreadsheet className="w-5 h-5 text-nexus-teal-400" />,
    extension: '.csv',
  },
  {
    id: 'json',
    name: 'JSON',
    description: 'JavaScript Object Notation',
    icon: <FileJson className="w-5 h-5 text-nexus-sand-400" />,
    extension: '.json',
  },
  {
    id: 'parquet',
    name: 'Parquet',
    description: 'Apache Parquet format',
    icon: <FileText className="w-5 h-5 text-blue-400" />,
    extension: '.parquet',
  },
  {
    id: 'python',
    name: 'Python Pipeline',
    description: 'Reproducible script',
    icon: <FileCode className="w-5 h-5 text-primary" />,
    extension: '.py',
  },
];

interface ExportFormatSelectorProps {
  onExport: (format: ExportFormat) => void;
  className?: string;
}

export function ExportFormatSelector({ onExport, className }: ExportFormatSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('csv');

  const handleSelect = (format: ExportFormat) => {
    setSelectedFormat(format);
    setIsOpen(false);
    onExport(format);
    toast.success(`Exporting as ${format.toUpperCase()}...`);
  };

  const selectedOption = exportFormats.find(f => f.id === selectedFormat);

  return (
    <div className={cn("relative", className)}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-2/50 border border-border text-foreground hover:bg-surface-3/50 transition-colors"
      >
        {selectedOption?.icon}
        <span className="text-sm">{selectedOption?.name}</span>
        <ChevronDown className={cn("w-4 h-4 transition-transform", isOpen && "rotate-180")} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)} 
            />
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-full left-0 mt-2 w-64 rounded-xl bg-surface-1 border border-border shadow-2xl z-50 overflow-hidden"
            >
              <div className="p-2">
                <p className="px-3 py-2 text-xs text-muted-foreground uppercase tracking-wider">
                  Export Format
                </p>
                {exportFormats.map((format) => (
                  <button
                    key={format.id}
                    onClick={() => handleSelect(format.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors",
                      selectedFormat === format.id
                        ? "bg-primary/20 text-primary"
                        : "text-foreground hover:bg-surface-2"
                    )}
                  >
                    {format.icon}
                    <div className="flex-1 text-left">
                      <p className="text-sm font-medium">{format.name}</p>
                      <p className="text-xs text-muted-foreground">{format.description}</p>
                    </div>
                    {selectedFormat === format.id && (
                      <Check className="w-4 h-4" />
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
