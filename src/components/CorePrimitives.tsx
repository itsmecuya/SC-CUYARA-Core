import React from 'react';
import { AlertTriangle, CheckCircle2, Info, RefreshCw, ShieldAlert } from 'lucide-react';
import { CORE_TONE_CLASSES, type CoreThemeTone } from '../core/designTokens';

export interface CoreCardProps {
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  compact?: boolean;
  as?: 'section' | 'div' | 'article';
}

export function CoreCard({
  children,
  className = '',
  elevated = false,
  compact = false,
  as: Tag = 'section',
}: CoreCardProps) {
  return (
    <Tag
      className={`rounded-xl border border-[#1E293B] ${
        elevated ? 'bg-[#131D2E]' : 'bg-[#0E1523]'
      } ${compact ? 'p-4' : 'p-5'} ${className}`}
    >
      {children}
    </Tag>
  );
}

export interface CoreSectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}

export function CoreSectionHeader({
  title,
  subtitle,
  action,
  className = '',
}: CoreSectionHeaderProps) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold tracking-tight text-[#F1F5F9] sm:text-lg">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-1 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
            {subtitle}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export interface CoreStatTileProps {
  label: string;
  value: string | number;
  detail?: string;
  tone?: CoreThemeTone;
  mono?: boolean;
}

export function CoreStatTile({
  label,
  value,
  detail,
  tone = 'neutral',
  mono = true,
}: CoreStatTileProps) {
  const toneCls = CORE_TONE_CLASSES[tone];
  return (
    <div className="rounded-lg border border-[#1E293B] bg-[#070B12]/70 px-3.5 py-3">
      <p className="text-xs font-medium text-[#94A3B8]">{label}</p>
      <p
        className={`mt-1 text-base font-semibold sm:text-lg ${
          mono ? 'font-mono tabular-nums' : 'font-display tabular-nums'
        } ${tone === 'neutral' ? 'text-[#F1F5F9]' : toneCls.text}`}
      >
        {value}
      </p>
      {detail ? (
        <p className="mt-1 text-[11px] leading-snug text-[#64748B]">{detail}</p>
      ) : null}
    </div>
  );
}

export interface CoreStatusTagProps {
  label: string;
  tone?: CoreThemeTone;
  icon?: React.ReactNode;
}

export function CoreStatusTag({
  label,
  tone = 'neutral',
  icon,
}: CoreStatusTagProps) {
  const cls = CORE_TONE_CLASSES[tone];
  const defaultIcon =
    tone === 'emerald' ? (
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
    ) : tone === 'warning' ? (
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
    ) : tone === 'error' ? (
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
    ) : (
      <Info className="h-3.5 w-3.5 shrink-0" />
    );

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${cls.surface} ${cls.border} ${cls.text}`}
    >
      {icon ?? defaultIcon}
      <span>{label}</span>
    </span>
  );
}

export interface CoreActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'telemetry' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  loading?: boolean;
  icon?: React.ReactNode;
}

export function CoreActionButton({
  variant = 'secondary',
  size = 'md',
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  type = 'button',
  ...rest
}: CoreActionButtonProps) {
  const variantClasses =
    variant === 'primary'
      ? 'border-[#10B981]/50 bg-[#10B981] text-[#052E16] font-semibold hover:bg-[#34D399]'
      : variant === 'telemetry'
        ? 'border-[#06B6D4]/45 bg-[#06B6D4]/15 text-[#22D3EE] font-medium hover:bg-[#06B6D4]/25'
        : variant === 'danger'
          ? 'border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#FB7185] font-medium hover:bg-[#F43F5E]/25'
          : variant === 'ghost'
            ? 'border-transparent bg-transparent text-[#94A3B8] hover:bg-[#131D2E] hover:text-[#F1F5F9]'
            : 'border-[#1E293B] bg-[#131D2E] text-[#F1F5F9] font-medium hover:border-[#334155] hover:bg-[#182438]';

  const sizeClasses =
    size === 'sm' ? 'px-3 py-1.5 text-xs gap-1.5' : 'px-4 py-2 text-xs sm:text-sm gap-2';

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`cuyara-btn-interactive inline-flex items-center justify-center rounded-lg border whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]/60 disabled:opacity-50 ${variantClasses} ${sizeClasses} ${className}`}
      {...rest}
    >
      {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin shrink-0" /> : icon}
      <span>{children}</span>
    </button>
  );
}

export interface CoreErrorBannerProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'error' | 'warning';
}

export function CoreErrorBanner({
  title,
  message,
  actionLabel,
  onAction,
  tone = 'error',
}: CoreErrorBannerProps) {
  const cls = CORE_TONE_CLASSES[tone];
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-4 ${cls.surface} ${cls.border}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        {tone === 'warning' ? (
          <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${cls.icon}`} />
        ) : (
          <ShieldAlert className={`mt-0.5 h-4 w-4 shrink-0 ${cls.icon}`} />
        )}
        <div className="min-w-0">
          <p className={`text-xs font-semibold sm:text-sm ${cls.text}`}>{title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#CBD5E1] break-words">{message}</p>
        </div>
      </div>
      {actionLabel && onAction ? (
        <CoreActionButton
          variant={tone === 'warning' ? 'secondary' : 'danger'}
          size="sm"
          onClick={onAction}
        >
          {actionLabel}
        </CoreActionButton>
      ) : null}
    </div>
  );
}

export interface CoreEmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function CoreEmptyState({ title, description, action }: CoreEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#1E293B] bg-[#070B12]/50 px-6 py-8 text-center">
      <p className="text-sm font-semibold text-[#F1F5F9]">{title}</p>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#94A3B8]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
