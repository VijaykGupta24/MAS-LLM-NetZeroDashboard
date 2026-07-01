/**
 * LiveGauge — Animated circular gauge for real-time metrics.
 */

import React from 'react';

interface LiveGaugeProps {
  value: number;
  max: number;
  label: string;
  unit: string;
  color: string;        // Tailwind color class prefix e.g. 'cyan', 'emerald', 'red'
  size?: number;         // px
  warning?: number;      // threshold for warning color
  danger?: number;       // threshold for danger color
  icon?: string;
}

const LiveGauge: React.FC<LiveGaugeProps> = ({
  value,
  max,
  label,
  unit,
  color,
  size = 140,
  warning,
  danger,
  icon,
}) => {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  // Determine color based on thresholds
  let activeColor = color;
  if (danger && value >= danger) activeColor = 'red';
  else if (warning && value >= warning) activeColor = 'amber';

  const colorMap: Record<string, { stroke: string; text: string; glow: string; bg: string }> = {
    cyan: { stroke: '#06b6d4', text: 'text-cyan-400', glow: 'rgba(6,182,212,0.3)', bg: 'from-cyan-500/10' },
    emerald: { stroke: '#10b981', text: 'text-emerald-400', glow: 'rgba(16,185,129,0.3)', bg: 'from-emerald-500/10' },
    amber: { stroke: '#f59e0b', text: 'text-amber-400', glow: 'rgba(245,158,11,0.3)', bg: 'from-amber-500/10' },
    red: { stroke: '#ef4444', text: 'text-red-400', glow: 'rgba(239,68,68,0.3)', bg: 'from-red-500/10' },
    blue: { stroke: '#3b82f6', text: 'text-blue-400', glow: 'rgba(59,130,246,0.3)', bg: 'from-blue-500/10' },
    purple: { stroke: '#a855f7', text: 'text-purple-400', glow: 'rgba(168,85,247,0.3)', bg: 'from-purple-500/10' },
    pink: { stroke: '#ec4899', text: 'text-pink-400', glow: 'rgba(236,72,153,0.3)', bg: 'from-pink-500/10' },
  };

  const colors = colorMap[activeColor] || colorMap.cyan;

  return (
    <div className={`flex flex-col items-center p-4 rounded-2xl bg-gradient-to-b ${colors.bg} to-transparent`}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="6"
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colors.stroke}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{
            transition: 'stroke-dashoffset 0.8s ease-in-out, stroke 0.5s ease',
            filter: `drop-shadow(0 0 6px ${colors.glow})`,
          }}
        />
      </svg>
      {/* Center text overlay */}
      <div className="flex flex-col items-center" style={{ marginTop: -(size * 0.65) }}>
        {icon && <span className="text-xl mb-1">{icon}</span>}
        <span className={`text-2xl font-bold ${colors.text} font-mono tracking-tight`}>
          {typeof value === 'number' ? (value < 100 ? value.toFixed(1) : Math.round(value)) : value}
        </span>
        <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">{unit}</span>
      </div>
      <div className="mt-1">
        <span className="text-[11px] text-gray-400 font-medium">{label}</span>
      </div>
    </div>
  );
};

export default LiveGauge;
