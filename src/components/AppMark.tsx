import React, { useId } from 'react';
import { PulseStatusDot, type PulseStatusTone } from './StatusPrimitives';

interface AppMarkProps {
  size?: number;
  glow?: boolean;
  pulseActive?: boolean;
  pulseTone?: PulseStatusTone;
  className?: string;
}

export const AppMark: React.FC<AppMarkProps> = ({
  size = 32,
  glow = false,
  pulseActive = false,
  pulseTone = 'warning',
  className = '',
}) => {
  const gradId = useId();

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#10B981]/50 bg-[#070B12] ${
        glow ? 'shadow-[0_0_28px_rgba(16,185,129,0.28)]' : ''
      } ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 40 40"
        width={Math.round(size * 0.78)}
        height={Math.round(size * 0.78)}
        fill="none"
      >
        <defs>
          <linearGradient id={gradId} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="55%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        {/* Segmented story ring */}
        <circle
          cx="20"
          cy="20"
          r="12"
          stroke={`url(#${gradId})`}
          strokeWidth="3.2"
          strokeDasharray="16 6"
          strokeLinecap="round"
        />
        {/* Eye / Read Story iris */}
        <path
          d="M11.5 20C13.8 15.8 16.7 14 20 14C23.3 14 26.2 15.8 28.5 20C26.2 24.2 23.3 26 20 26C16.7 26 13.8 24.2 11.5 20Z"
          stroke="#F1F5F9"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <circle
          cx="20"
          cy="20"
          r="2.7"
          fill={pulseActive ? '#22D3EE' : '#10B981'}
          className={pulseActive ? 'cuyara-mark-pulse' : undefined}
        />
      </svg>

      {pulseActive && (
        <PulseStatusDot
          active
          tone={pulseTone}
          size="sm"
          className="absolute right-0.5 top-0.5 ring-2 ring-[#070B12] rounded-full"
        />
      )}
    </span>
  );
};
