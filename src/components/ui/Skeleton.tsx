import { cn } from '@/lib/utils';
import type { CSSProperties } from 'react';

interface SkeletonProps {
  className?: string;
  variant?: 'default' | 'card' | 'text' | 'circle' | 'chart';
  style?: CSSProperties;
  'data-sidebar'?: string;
}

export function Skeleton({ className, variant = 'default', style, ...props }: SkeletonProps) {
  const variants = {
    default: 'h-4 w-full rounded',
    card: 'h-32 w-full rounded-xl',
    text: 'h-4 w-3/4 rounded',
    circle: 'h-10 w-10 rounded-full',
    chart: 'h-64 w-full rounded-xl',
  };

  return (
    <div
      className={cn(
        "animate-pulse bg-surface-2/50",
        variants[variant],
        className
      )}
      style={style}
      {...props}
    />
  );
}

export function DataGridSkeleton() {
  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 flex-1" variant="default" />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: 10 }).map((_, rowIndex) => (
        <div key={rowIndex} className="flex gap-2">
          {Array.from({ length: 6 }).map((_, colIndex) => (
            <Skeleton key={colIndex} className="h-8 flex-1" variant="default" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="p-4 space-y-4">
      <Skeleton variant="text" className="w-1/3" />
      <Skeleton variant="chart" />
      <div className="flex gap-2">
        <Skeleton variant="text" className="w-1/4" />
        <Skeleton variant="text" className="w-1/4" />
        <Skeleton variant="text" className="w-1/4" />
      </div>
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center gap-3">
        <Skeleton variant="circle" />
        <div className="flex-1 space-y-2">
          <Skeleton variant="text" className="w-2/3" />
          <Skeleton variant="text" className="w-1/2" />
        </div>
      </div>
      <Skeleton variant="card" />
    </div>
  );
}

export function BentoGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} variant="card" className="h-48" />
      ))}
    </div>
  );
}
