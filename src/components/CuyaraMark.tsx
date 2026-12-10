import React, { useId } from 'react';
import { PulseStatusDot, type PulseStatusTone } from './StatusPrimitives';

interface CuyaraMarkProps {
  size?: number;
  glow?: boolean;
  pulseActive?: boolean;
  pulseTone?: PulseStatusTone;
  variant?: 'emblem' | 'vector';
  className?: string;
}

export const CuyaraMark: React.FC<CuyaraMarkProps> = ({
  size = 32,
  glow = false,
  pulseActive = false,
  pulseTone = 'success',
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
        {/* Obsidian sculpted C monogram with emerald-cyan bevel */}
        <path
          d="M27.6 13.4A11.4 11.4 0 0 0 20 10.2C13.7 10.2 8.6 15.3 8.6 21.6C8.6 27.9 13.7 33 20 33C23.5 33 26.6 31.4 28.7 28.9"
          stroke={`url(#${gradId})`}
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        {/* Telemetry pulse spire */}
        <path
          d="M15.5 14H18.4L20 8.5L21.8 17.5L23.5 14H26"
          stroke="#22D3EE"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Orbital emerald ring accent */}
        <path
          d="M8.5 27.5C13.8 29.8 25.5 25.8 31.5 17.2"
          stroke="#34D399"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle
          cx="29.5"
          cy="21.5"
          r="2.4"
          fill={pulseActive ? '#22D3EE' : '#F1F5F9'}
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
