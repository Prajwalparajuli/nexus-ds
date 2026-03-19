/**
 * Nexus DS — Custom SVG Icon Set
 * Unique, geometric icons that give the app its own identity.
 * Each icon is a React component accepting className for sizing/color.
 */

import { type SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { className?: string };

// ─── Logo Mark ─────────────────────────────────────────────
// Stacked chevron layers forming abstract "N" — layered data stacks
export function NexusLogo({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Bottom layer — widest */}
      <path
        d="M3 18l9-4 9 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Middle layer */}
      <path
        d="M3 14l9-4 9 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
      {/* Upper layer */}
      <path
        d="M3 10l9-4 9 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.45"
      />
      {/* Top accent layer — thinnest */}
      <path
        d="M6 7l6-3 6 3"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.25"
      />
    </svg>
  );
}

// ─── Nav Icons ─────────────────────────────────────────────

// Data Ingestion — funnel with data streams flowing in
export function IconIngest({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Three input streams */}
      <path d="M4 4h4M10 4h4M16 4h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      {/* Lines flowing into funnel */}
      <path d="M4 4v3l4 4M20 4v3l-4 4M12 4v7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Funnel body */}
      <path d="M8 11h8l-2 4H10l-2-4z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Output stream */}
      <path d="M12 15v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="12" cy="20" r="1" fill="currentColor" opacity="0.5" />
    </svg>
  );
}

// Cleaning Lab — beaker/flask with sparkling clean indicator
export function IconClean({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Flask neck */}
      <path d="M9 3h6M10 3v5l-4 8a2 2 0 002 2h8a2 2 0 002-2l-4-8V3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Liquid level */}
      <path d="M8 14h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
      {/* Sparkle dots (clean) */}
      <circle cx="19" cy="5" r="0.8" fill="currentColor" opacity="0.7" />
      <circle cx="21" cy="3" r="0.5" fill="currentColor" opacity="0.4" />
      <circle cx="20" cy="7" r="0.5" fill="currentColor" opacity="0.4" />
    </svg>
  );
}

// EDA & Insights — abstract chart with magnifying glass hint
export function IconEDA({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Chart bars at different heights */}
      <path d="M4 20V14M8 20V10M12 20V6M16 20V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {/* Trend curve */}
      <path d="M4 14c2-3 4-5 8-8 2 1 3 4 4 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.4" />
      {/* Insight dot */}
      <circle cx="20" cy="6" r="2.5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="20" cy="6" r="0.8" fill="currentColor" opacity="0.6" />
    </svg>
  );
}

// Feature Forge — anvil/hammer abstract: crossed tools
export function IconForge({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Hammer shape */}
      <path d="M14 4l6 6-2 2-6-6 2-2z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 10l-8 8 2 2 8-8" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Spark effects */}
      <path d="M17 3l1-1M20 6l1-1M18 8l1 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
      {/* Anvil base */}
      <path d="M3 21h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

// ─── BentoGrid Source Icons ──────────────────────────────

// CSV / Excel — stylized spreadsheet grid
export function IconSpreadsheet({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Page outline */}
      <rect x="4" y="2" width="16" height="20" rx="2" stroke="currentColor" strokeWidth="1.5" />
      {/* Grid lines */}
      <path d="M4 8h16M4 14h16M10 8v14M16 8v14" stroke="currentColor" strokeWidth="1" opacity="0.4" />
      {/* Header row fill */}
      <rect x="4" y="2" width="16" height="6" rx="2" fill="currentColor" opacity="0.12" />
      {/* Active cell indicator */}
      <rect x="10" y="8" width="6" height="6" fill="currentColor" opacity="0.08" />
    </svg>
  );
}

// SQL Database — cylinder with query brackets
export function IconDatabase({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Cylinder top */}
      <ellipse cx="12" cy="6" rx="7" ry="3" stroke="currentColor" strokeWidth="1.5" />
      {/* Cylinder body */}
      <path d="M5 6v12c0 1.66 3.13 3 7 3s7-1.34 7-3V6" stroke="currentColor" strokeWidth="1.5" />
      {/* Middle ring */}
      <path d="M5 12c0 1.66 3.13 3 7 3s7-1.34 7-3" stroke="currentColor" strokeWidth="1" opacity="0.3" />
      {/* Data dot */}
      <circle cx="12" cy="15" r="1" fill="currentColor" opacity="0.4" />
    </svg>
  );
}

// REST API — bracket angle with lightning bolt
export function IconAPI({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Opening bracket */}
      <path d="M8 4L4 12l4 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Closing bracket */}
      <path d="M16 4l4 8-4 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Slash in center */}
      <path d="M14 6l-4 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

// Web Scraper — web/network with spider
export function IconScraper({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Web concentric rings */}
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1" opacity="0.4" />
      {/* Cross lines */}
      <path d="M12 3v18M3 12h18" stroke="currentColor" strokeWidth="1" opacity="0.3" />
      {/* Curved web lines */}
      <path d="M5 5c3 2 5 5 7 7M19 5c-3 2-5 5-7 7" stroke="currentColor" strokeWidth="1" opacity="0.25" />
      {/* Center node */}
      <circle cx="12" cy="12" r="2" fill="currentColor" opacity="0.5" />
    </svg>
  );
}

// Cloud Storage — cloud with up arrow
export function IconCloud({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Cloud shape */}
      <path d="M6 18h12a4 4 0 000-8 6 6 0 00-12 1 3 3 0 000 7z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Upload arrow */}
      <path d="M12 12v5M9.5 14l2.5-2.5L14.5 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
    </svg>
  );
}

// Sample Dataset — test tube with sparkle
export function IconSample({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Dice/cube for sample/random */}
      <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeWidth="1.5" />
      {/* Dots like a die showing "sample" */}
      <circle cx="9" cy="9" r="1.2" fill="currentColor" opacity="0.6" />
      <circle cx="15" cy="9" r="1.2" fill="currentColor" opacity="0.6" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" opacity="0.6" />
      <circle cx="9" cy="15" r="1.2" fill="currentColor" opacity="0.6" />
      <circle cx="15" cy="15" r="1.2" fill="currentColor" opacity="0.6" />
    </svg>
  );
}

// ─── General UI Icons ────────────────────────────────────

// Export / Download — document with outbound arrow
export function IconExport({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      {/* Document */}
      <rect x="5" y="3" width="14" height="18" rx="2" stroke="currentColor" strokeWidth="1.5" />
      {/* Arrow out */}
      <path d="M12 9v6M9 12l3 3 3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Lines on doc */}
      <path d="M8 6h4" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.3" />
    </svg>
  );
}

// Shield / Read-Only — shield with lock
export function IconShield({ className, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      <path d="M12 3l8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6l8-3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Lock */}
      <rect x="10" y="11" width="4" height="4" rx="0.5" stroke="currentColor" strokeWidth="1" />
      <path d="M10 11V9a2 2 0 014 0v2" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}
