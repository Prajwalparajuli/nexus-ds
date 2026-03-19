import { useState, useMemo } from 'react';
import { saveAs } from 'file-saver';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type SortingState,
  type ColumnDef,
} from '@tanstack/react-table';
import { 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Search,
  Filter,
  Download,
  Eye,
  EyeOff,
  Info
} from 'lucide-react';
import { useSession } from '@/store/SessionContext';
import { cn } from '@/lib/utils';
import type { DataRow, DataColumn } from '@/types/nexus';

interface ColumnHeaderProps {
  column: DataColumn;
  isSorted: boolean;
  sortDirection: 'asc' | 'desc' | false;
  onSort: (event: unknown) => void;
  onProfile: () => void;
}

function ColumnHeader({ column, isSorted, sortDirection, onSort }: ColumnHeaderProps) {
  const handleClick = () => {
    onSort(undefined);
  };
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'number':
        return <span className="text-xs text-primary font-mono">#</span>;
      case 'string':
        return <span className="text-xs text-nexus-teal-400 font-mono">ABC</span>;
      case 'datetime':
        return <span className="text-xs text-nexus-sand-400 font-mono">DT</span>;
      case 'boolean':
        return <span className="text-xs text-purple-400 font-mono">TF</span>;
      case 'category':
        return <span className="text-xs text-nexus-terracotta-400 font-mono">CAT</span>;
      default:
        return <span className="text-xs text-muted-foreground font-mono">?</span>;
    }
  };

  return (
    <div 
      className="flex items-center gap-2 px-4 py-3 cursor-pointer hover:bg-surface-2/50 transition-colors group"
      onClick={handleClick}
    >
      <div className="flex items-center gap-2 flex-1 min-w-0">
        {getTypeIcon(column.type)}
        <span className="font-medium text-foreground truncate">{column.name}</span>
      </div>
      
      <div className="flex items-center gap-1">
        {column.nullCount > 0 && (
          <span className="text-xs text-nexus-sand-400 bg-nexus-sand-400/10 px-1.5 py-0.5 rounded">
            {column.nullCount}
          </span>
        )}
        
        <div className={cn(
          "w-5 h-5 flex items-center justify-center rounded transition-colors",
          isSorted ? "text-primary" : "text-muted-foreground group-hover:text-foreground"
        )}>
          {isSorted ? (
            sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />
          ) : (
            <ArrowUpDown className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100" />
          )}
        </div>
      </div>
    </div>
  );
}

export function DataCanvas() {
  const { state } = useSession();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set());
  // Column profile panel state - for future enhancement
  const [, setProfileColumn] = useState<DataColumn | null>(null);
  const [, setIsProfileOpen] = useState(false);

  const data = useMemo(() => {
    if (!state.currentData) return [];
    return state.currentData.rows.slice(0, 100); // Limit to 100 rows for performance
  }, [state.currentData]);

  const handleProfileClick = (column: DataColumn) => {
    setProfileColumn(column);
    setIsProfileOpen(true);
  };

  const columns = useMemo<ColumnDef<DataRow>[]>(() => {
    if (!state.currentData) return [];
    
    return state.currentData.columns
      .filter(col => !hiddenColumns.has(col.name))
      .map(col => ({
        accessorKey: col.name,
        header: ({ column: tableCol }) => (
          <div className="flex items-center group">
            <div className="flex-1">
              <ColumnHeader
                column={col}
                isSorted={tableCol.getIsSorted() !== false}
                sortDirection={tableCol.getIsSorted() as 'asc' | 'desc' | false}
                onSort={tableCol.getToggleSortingHandler() || (() => {})}
                onProfile={() => handleProfileClick(col)}
              />
            </div>
            <button
              onClick={() => handleProfileClick(col)}
              className="opacity-0 group-hover:opacity-100 p-2 text-muted-foreground hover:text-primary transition-all"
              title="View column profile"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        ),
        cell: ({ getValue }) => {
          const value = getValue();
          const isNull = value === null || value === undefined;
          const isModified = false; // TODO: Track modified cells
          
          return (
            <div 
              className={cn(
                "px-4 py-2 text-sm truncate",
                isNull && "text-muted-foreground italic",
                isModified && "bg-nexus-teal-400/20 text-nexus-teal-400",
                !isNull && !isModified && "text-foreground"
              )}
            >
              {isNull ? 'NULL' : String(value)}
            </div>
          );
        },
      }));
  }, [state.currentData, hiddenColumns]);

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      globalFilter,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  if (!state.currentData) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-950/30">
        <div className="text-center">
          <div className="w-16 h-16 rounded-xl bg-surface-2/50 flex items-center justify-center mx-auto mb-4">
            <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
          <p className="text-muted-foreground">Loading data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-slate-950/30">
      {/* Toolbar */}
      <div className="h-12 border-b border-border flex items-center justify-between px-4 bg-surface-1/30">
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search data..."
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              className="w-64 pl-9 pr-4 py-1.5 rounded-lg bg-surface-2/50 border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
            />
          </div>

          {/* Column Visibility */}
          <div className="relative group">
            <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-2/50 border border-border text-sm text-foreground hover:bg-surface-3/50 transition-colors">
              <Eye className="w-4 h-4" />
              <span>Columns</span>
              <span className="text-xs text-muted-foreground">
                {state.currentData.columnCount - hiddenColumns.size}/{state.currentData.columnCount}
              </span>
            </button>
            
            {/* Dropdown */}
            <div className="absolute top-full left-0 mt-2 w-48 py-2 rounded-lg bg-surface-2 border border-border shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
              {state.currentData.columns.map(col => (
                <button
                  key={col.name}
                  onClick={() => {
                    const newHidden = new Set(hiddenColumns);
                    if (newHidden.has(col.name)) {
                      newHidden.delete(col.name);
                    } else {
                      newHidden.add(col.name);
                    }
                    setHiddenColumns(newHidden);
                  }}
                  className="w-full px-4 py-2 flex items-center gap-2 text-sm text-foreground hover:bg-surface-3/50 transition-colors"
                >
                  {hiddenColumns.has(col.name) ? (
                    <EyeOff className="w-4 h-4 text-muted-foreground" />
                  ) : (
                    <Eye className="w-4 h-4 text-primary" />
                  )}
                  <span className="truncate">{col.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-2/50 border border-border text-sm text-foreground hover:bg-surface-3/50 transition-colors">
            <Filter className="w-4 h-4" />
            <span>Filter</span>
          </button>
          <button 
            onClick={() => {
              if (!state.currentData) return;
              const headers = state.currentData.columns.map(c => c.name).join(',');
              const csvContent = table.getRowModel().rows.map(row => 
                state.currentData!.columns.map(col => row.original[col.name] ?? '').join(',')
              ).join('\n');
              const blob = new Blob([`${headers}\n${csvContent}`], { type: 'text/csv;charset=utf-8' });
              saveAs(blob, `nexus_data_${Date.now()}.csv`);
            }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-2/50 border border-border text-sm text-foreground hover:bg-surface-3/50 transition-colors">
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Data Grid */}
      <div className="flex-1 overflow-auto custom-scrollbar">
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10">
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id} className="bg-surface-1/90 backdrop-blur">
                <th className="w-12 px-2 py-3 text-center text-xs font-medium text-muted-foreground border-b border-border">
                  #
                </th>
                {headerGroup.headers.map(header => (
                  <th 
                    key={header.id}
                    className="text-left border-b border-border"
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row, index) => (
              <tr 
                key={row.id}
                className="hover:bg-surface-2/30 transition-colors border-b border-border/50"
              >
                <td className="w-12 px-2 py-2 text-center text-xs text-muted-foreground font-mono">
                  {index + 1}
                </td>
                {row.getVisibleCells().map(cell => (
                  <td key={cell.id} className="border-b border-border/50">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {/* Empty State */}
        {table.getRowModel().rows.length === 0 && (
          <div className="py-20 text-center">
            <p className="text-muted-foreground">No rows match your filter</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="h-10 border-t border-border flex items-center justify-between px-4 bg-surface-1/30 text-xs text-muted-foreground">
        <div>
          Showing {table.getRowModel().rows.length} of {state.currentData.rowCount.toLocaleString()} rows
        </div>
        <div className="flex items-center gap-4">
          <span>{state.currentData.columnCount - hiddenColumns.size} columns visible</span>
          <span className="text-nexus-teal-400">Read-Only Mode</span>
        </div>
      </div>
    </div>
  );
}
