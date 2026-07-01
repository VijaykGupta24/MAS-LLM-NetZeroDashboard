/**
 * AgentCard — Visual card showing an agent's status, metric, and last action.
 */

import React from 'react';
import { AgentStatus } from '../../agents/types';

interface AgentCardProps {
  status: AgentStatus;
  enabled: boolean;
  onToggle: () => void;
}

const AgentCard: React.FC<AgentCardProps> = ({ status, enabled, onToggle }) => {
  const healthColors = {
    nominal: { bg: 'from-emerald-500/10 to-emerald-500/5', border: 'border-emerald-500/20', dot: 'bg-emerald-400', text: 'text-emerald-400' },
    warning: { bg: 'from-amber-500/10 to-amber-500/5', border: 'border-amber-500/20', dot: 'bg-amber-400', text: 'text-amber-400' },
    alert: { bg: 'from-red-500/10 to-red-500/5', border: 'border-red-500/20', dot: 'bg-red-400 animate-pulse', text: 'text-red-400' },
  };

  const colors = healthColors[status.health];

  return (
    <div className={`rounded-2xl bg-gradient-to-br ${colors.bg} border ${colors.border} p-5 transition-all duration-300 hover:scale-[1.02] hover:shadow-lg`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`w-2.5 h-2.5 rounded-full ${colors.dot}`} />
          <h3 className="text-white font-semibold text-sm">{status.agentName}</h3>
        </div>
        <button
          onClick={onToggle}
          className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${
            enabled ? 'bg-cyan-500' : 'bg-gray-600'
          }`}
        >
          <div
            className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-md transition-transform duration-200 ${
              enabled ? 'translate-x-5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>

      {/* Metric */}
      <div className="mb-3">
        <div className="text-3xl font-bold text-white font-mono tracking-tight">
          {status.metric.value}
          <span className="text-sm text-gray-500 ml-1">{status.metric.unit}</span>
        </div>
        <div className="text-[11px] text-gray-500 font-medium">{status.metric.label}</div>
      </div>

      {/* Summary */}
      <p className="text-[11px] text-gray-400 mb-3 line-clamp-2">{status.summary}</p>

      {/* Stats */}
      <div className="flex items-center gap-4 text-[10px] text-gray-500 border-t border-white/5 pt-3">
        <span>📋 {status.proposalCount} proposed</span>
        <span className="text-emerald-500">✓ {status.acceptedCount}</span>
        <span className="text-red-400">✗ {status.rejectedCount}</span>
      </div>

      {/* Last Action */}
      <div className="mt-2 text-[10px] text-gray-500 truncate" title={status.lastAction}>
        ↳ {status.lastAction}
      </div>
    </div>
  );
};

export default AgentCard;
