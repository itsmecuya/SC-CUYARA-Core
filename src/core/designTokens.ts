/**
 * Centralized Design Tokens for CUYARA Core — Obsidian Emerald Core Theme
 *
 * Palette direction:
 * - Obsidian deep charcoal canvas (#070B12) & slate surfaces (#0E1523 / #131D2E)
 * - Primary Emerald accent (#10B981 / #34D399) for primary actions & active states
 * - Secondary Cyan accent (#06B6D4 / #22D3EE) for telemetry & informational metrics
 * - Strictly independent from CUYARA Lite's pink/magenta palette
 */

export const OBSIDIAN_EMERALD_TOKENS = {
  themeName: 'Obsidian Emerald Core',
  themeId: 'obsidian-emerald-core',
  productName: 'CUYARA Core',
  packageId: 'com.cuyara.core',
  colors: {
    canvas: '#070B12',
    surface: '#0E1523',
    surfaceElevated: '#131D2E',
    surfaceInteractive: '#182438',
    border: '#1E293B',
    borderStrong: '#334155',
    primary: '#10B981',
    primaryHover: '#34D399',
    primaryMuted: 'rgba(16, 185, 129, 0.14)',
    primaryBorder: 'rgba(16, 185, 129, 0.35)',
    telemetry: '#06B6D4',
    telemetryBright: '#22D3EE',
    telemetryMuted: 'rgba(6, 182, 212, 0.14)',
    telemetryBorder: 'rgba(6, 182, 212, 0.35)',
    textPrimary: '#F1F5F9',
    textSecondary: '#94A3B8',
    textMuted: '#64748B',
    success: '#10B981',
    successText: '#34D399',
    warning: '#F59E0B',
    warningText: '#FBBF24',
    error: '#F43F5E',
    errorText: '#FB7185',
    info: '#06B6D4',
    infoText: '#22D3EE',
  },
  typography: {
    displayFamily: '"Manrope", system-ui, sans-serif',
    sansFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
    monoFamily: '"JetBrains Mono", ui-monospace, monospace',
    scale: {
      hero: 'clamp(1.75rem, 2.6vw, 2.35rem)',
      section: '1.125rem',
      cardTitle: '0.9375rem',
      body: '0.875rem',
      caption: '0.75rem',
    },
  },
  spacing: {
    pageGutter: '1.25rem',
    sectionGap: '1.5rem',
    cardPadding: '1.25rem',
    compactCardPadding: '0.875rem',
    controlGap: '0.75rem',
  },
  radius: {
    sm: '0.5rem',
    md: '0.75rem',
    lg: '1rem',
    xl: '1.25rem',
    full: '9999px',
  },
  elevation: {
    flat: 'none',
    card: '0 1px 2px rgba(2, 6, 23, 0.45)',
    drawer: '0 20px 50px rgba(2, 6, 23, 0.72)',
  },
  iconSizes: {
    xs: 14,
    sm: 16,
    md: 18,
    lg: 22,
  },
  motion: {
    fastMs: 160,
    normalMs: 220,
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
  },
} as const;

export type CoreThemeTone = 'neutral' | 'emerald' | 'cyan' | 'warning' | 'error';

export const CORE_TONE_CLASSES: Record<
  CoreThemeTone,
  {
    surface: string;
    border: string;
    text: string;
    icon: string;
  }
> = {
  neutral: {
    surface: 'bg-[#131D2E]',
    border: 'border-[#1E293B]',
    text: 'text-[#94A3B8]',
    icon: 'text-[#94A3B8]',
  },
  emerald: {
    surface: 'bg-[#10B981]/10',
    border: 'border-[#10B981]/30',
    text: 'text-[#34D399]',
    icon: 'text-[#10B981]',
  },
  cyan: {
    surface: 'bg-[#06B6D4]/10',
    border: 'border-[#06B6D4]/30',
    text: 'text-[#22D3EE]',
    icon: 'text-[#06B6D4]',
  },
  warning: {
    surface: 'bg-[#F59E0B]/10',
    border: 'border-[#F59E0B]/30',
    text: 'text-[#FBBF24]',
    icon: 'text-[#F59E0B]',
  },
  error: {
    surface: 'bg-[#F43F5E]/10',
    border: 'border-[#F43F5E]/30',
    text: 'text-[#FB7185]',
    icon: 'text-[#F43F5E]',
  },
};
