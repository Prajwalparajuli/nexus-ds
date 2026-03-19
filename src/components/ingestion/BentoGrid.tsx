import { useState, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useTheme } from '@/store/ThemeContext';
import { ChevronRight } from 'lucide-react';
import { IconSpreadsheet, IconDatabase, IconAPI, IconScraper, IconCloud, IconSample, IconShield } from '@/components/icons/NexusIcons';
import { useSession } from '@/store/SessionContext';
import { generateSampleData, analyzeDataIssues, parseCSVFile } from '@/services/dataService';
import type { DataSourceType } from '@/types/nexus';
import { toast } from 'sonner';

interface BentoCardProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  gradient: string;
  accentColor: string;
  onClick: () => void;
  isHovered: boolean;
  onHover: () => void;
  onLeave: () => void;
  delay?: number;
  comingSoon?: boolean;
}

function BentoCard({ 
  title, 
  description, 
  icon, 
  gradient,
  accentColor,
  onClick, 
  isHovered, 
  onHover, 
  onLeave,
  delay = 0,
  comingSoon = false 
}: BentoCardProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.4, 0, 0.2, 1] }}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onClick={comingSoon ? undefined : onClick}
      className={`relative overflow-hidden rounded-lg glass-card-hover group ${comingSoon ? 'opacity-60 cursor-default' : 'cursor-pointer'}`}
    >
      {/* Colored left accent border */}
      <div 
        className="absolute left-0 top-0 bottom-0 w-[2px] rounded-l-lg transition-all duration-200"
        style={{
          background: isHovered ? accentColor : 'transparent',
          boxShadow: isHovered ? `0 0 12px ${accentColor}40` : 'none',
        }}
      />

      {/* Gradient Background on Hover */}
      <div 
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background: gradient,
          opacity: isHovered ? 1 : 0,
        }}
      />
      
      {/* Content */}
      <div className="relative z-10 p-4 h-full flex flex-col">
        <div 
          className="w-9 h-9 rounded-lg flex items-center justify-center mb-3 transition-all duration-200"
          style={{
            background: isHovered ? `${accentColor}15` : isDark ? 'rgba(30, 41, 59, 0.6)' : 'rgba(241, 245, 249, 0.8)',
            border: `1px solid ${isHovered ? `${accentColor}30` : isDark ? 'rgba(71, 85, 105, 0.3)' : 'rgba(148, 163, 184, 0.3)'}`,
            boxShadow: isHovered ? `0 0 20px ${accentColor}15` : 'none',
          }}
        >
          {icon}
        </div>
        
        <h3 className="text-sm font-semibold text-foreground mb-1">{title}</h3>
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
        
        <div className={`
          mt-auto pt-3 flex items-center text-xs font-medium
          transition-all duration-300
          ${isHovered ? 'text-primary' : 'text-muted-foreground'}
        `}>
          {comingSoon ? (
            <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[10px] font-semibold uppercase tracking-wider">Coming Soon</span>
          ) : (
            <>
              <span>Connect</span>
              <ChevronRight className={`
                w-4 h-4 ml-1 transition-all duration-300
                ${isHovered ? 'translate-x-1.5 text-primary' : ''}
              `} />
            </>
          )}
        </div>
      </div>
      
    </motion.div>
  );
}

interface BentoGridProps {
  onSelectSource: (type: DataSourceType) => void;
}

export function BentoGrid({ onSelectSource }: BentoGridProps) {
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { dispatch } = useSession();

  // Handle file upload (CSV)
  const handleFile = useCallback(async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'csv') {
      toast.error('Unsupported format', { description: 'Currently only .csv files are supported.' });
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      toast.error('File too large', { description: 'Max file size is 100MB for browser processing.' });
      return;
    }

    setIsLoading(true);
    try {
      const data = await parseCSVFile(file);
      const issues = analyzeDataIssues(data);

      dispatch({ type: 'SET_DATA_SOURCE', payload: {
        id: `file-${Date.now()}`,
        type: 'csv',
        name: file.name,
        status: 'connected',
      }});
      dispatch({ type: 'SET_ORIGINAL_DATA', payload: data });
      dispatch({ type: 'SET_DATA', payload: data });
      dispatch({ type: 'SET_ISSUES', payload: issues });
      dispatch({ type: 'SET_CURRENT_STEP', payload: 'cleaning' });

      toast.success(`Loaded ${file.name}`, {
        description: `${data.rowCount.toLocaleString()} rows × ${data.columnCount} columns`,
      });
    } catch (err: any) {
      toast.error('Failed to parse CSV', { description: err.message || 'Check file format.' });
    } finally {
      setIsLoading(false);
    }
  }, [dispatch]);

  // Drag and drop handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const cards = [
    {
      id: 'csv',
      title: 'CSV / Excel',
      description: 'Upload local spreadsheet files. Supports .csv, .xlsx, and .parquet formats.',
      icon: <IconSpreadsheet className="w-4 h-4 text-nexus-teal-400" />,
      gradient: 'radial-gradient(circle at top right, rgba(129, 178, 154, 0.08), transparent 60%)',
      accentColor: '#81b29a',
      type: 'csv' as DataSourceType,
    },
    {
      id: 'database',
      title: 'SQL Database',
      description: 'Connect to PostgreSQL, MySQL, or Snowflake with read-only credentials.',
      icon: <IconDatabase className="w-4 h-4 text-nexus-sage-300" />,
      gradient: 'radial-gradient(circle at top right, rgba(163, 177, 138, 0.08), transparent 60%)',
      accentColor: '#a3b18a',
      type: 'postgresql' as DataSourceType,
      comingSoon: true,
    },
    {
      id: 'api',
      title: 'REST API',
      description: 'Fetch data from JSON endpoints with automatic flattening.',
      icon: <IconAPI className="w-4 h-4 text-nexus-sand-400" />,
      gradient: 'radial-gradient(circle at top right, rgba(212, 165, 116, 0.08), transparent 60%)',
      accentColor: '#d4a574',
      type: 'api' as DataSourceType,
      comingSoon: true,
    },
    {
      id: 'web',
      title: 'Web Scraper',
      description: 'Extract tabular data from websites using intelligent DOM parsing.',
      icon: <IconScraper className="w-4 h-4 text-nexus-forest-400" />,
      gradient: 'radial-gradient(circle at top right, rgba(82, 121, 111, 0.08), transparent 60%)',
      accentColor: '#52796f',
      type: 'web' as DataSourceType,
      comingSoon: true,
    },
    {
      id: 'cloud',
      title: 'Cloud Storage',
      description: 'Import from S3, GCS, or Azure Blob with presigned URLs.',
      icon: <IconCloud className="w-4 h-4 text-nexus-stone-400" />,
      gradient: 'radial-gradient(circle at top right, rgba(139, 145, 120, 0.08), transparent 60%)',
      accentColor: '#8b9178',
      type: 'csv' as DataSourceType,
      comingSoon: true,
    },
    {
      id: 'sample',
      title: 'Sample Dataset',
      description: 'Start with demo data to explore Nexus DS features.',
      icon: <IconSample className="w-4 h-4 text-nexus-terracotta-400" />,
      gradient: 'radial-gradient(circle at top right, rgba(224, 122, 95, 0.08), transparent 60%)',
      accentColor: '#e07a5f',
      type: 'sample' as const,
    },
  ];

  const handleCardClick = (card: typeof cards[0]) => {
    if (card.id === 'csv') {
      // Open file picker for CSV upload
      fileInputRef.current?.click();
    } else if (card.id === 'sample') {
      // Load sample data directly
      const sampleData = generateSampleData('sales');
      const issues = analyzeDataIssues(sampleData);
      
      dispatch({ type: 'SET_DATA_SOURCE', payload: {
        id: 'sample-1',
        type: 'csv',
        name: 'Sample Sales Data',
        status: 'connected',
      }});
      dispatch({ type: 'SET_ORIGINAL_DATA', payload: sampleData });
      dispatch({ type: 'SET_DATA', payload: sampleData });
      dispatch({ type: 'SET_ISSUES', payload: issues });
      dispatch({ type: 'SET_CURRENT_STEP', payload: 'cleaning' });
    } else {
      onSelectSource(card.type as DataSourceType);
    }
  };

  return (
    <div
      className={`w-full max-w-5xl mx-auto overflow-auto custom-scrollbar py-4 px-4 relative ${
        isDragOver ? 'ring-2 ring-primary/50 ring-offset-2 ring-offset-background rounded-xl' : ''
      }`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = ''; // reset so same file can be re-selected
        }}
      />

      {/* Drag overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-xl border-2 border-dashed border-primary">
          <div className="text-center">
            <IconSpreadsheet className="w-10 h-10 text-primary mx-auto mb-3" />
            <p className="text-lg font-semibold text-foreground">Drop your CSV file here</p>
            <p className="text-sm text-muted-foreground mt-1">Supports .csv files up to 100MB</p>
          </div>
        </div>
      )}

      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm rounded-xl">
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm font-medium text-foreground">Parsing CSV...</p>
          </div>
        </div>
      )}
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-6"
      >
        <h2 className="text-2xl font-bold mb-2">
          <span className="text-gradient">Connect Your Data Source</span>
        </h2>
        <p className="text-muted-foreground max-w-xl mx-auto text-sm leading-relaxed">
          Choose a data source to begin your analysis. All connections are read-only for security.
        </p>
      </motion.div>

      {/* Bento Grid — Only functional sources */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mx-auto">
        {cards.filter(c => !('comingSoon' in c && c.comingSoon)).map((card, index) => (
          <BentoCard
            key={card.id}
            title={card.title}
            description={card.description}
            icon={card.icon}
            gradient={card.gradient}
            accentColor={card.accentColor}
            onClick={() => handleCardClick(card)}
            isHovered={hoveredCard === card.id}
            onHover={() => setHoveredCard(card.id)}
            onLeave={() => setHoveredCard(null)}
            delay={index * 0.08}
          />
        ))}
      </div>

      {/* Security Badge */}
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="mt-12 flex items-center justify-center"
      >
        <div className="glass-pill flex items-center gap-3 px-5 py-2.5">
          <IconShield className="w-4 h-4 text-nexus-teal-400" />
          <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-nexus-teal-400 animate-pulse" />
              Read-Only Mode
            </span>
            <span className="text-border">·</span>
            <span>Sandboxed Execution</span>
            <span className="text-border">·</span>
            <span>No Data Persistence</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
