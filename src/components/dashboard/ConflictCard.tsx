/**
 * ConflictCard — Visual representation of a detected conflict and its resolution.
 */

import React, { useState } from 'react';
import { AgentConflict } from '../../agents/types';

interface ConflictCardProps {
  conflict: AgentConflict;
}

const ConflictCard: React.FC<ConflictCardProps> = ({ conflict }) => {
  const [expanded, setExpanded] = useState(false);

  const typeColors = {
    direct: { bg: 'from-red-500/10', border: 'border-red-500/20', badge: 'bg-red-500/20 text-red-400' },
    resource: { bg: 'from-amber-500/10', border: 'border-amber-500/20', badge: 'bg-amber-500/20 text-amber-400' },
    temporal: { bg: 'from-purple-500/10', border: 'border-purple-500/20', badge: 'bg-purple-500/20 text-purple-400' },
  };

  const colors = typeColors[conflict.type];

  return (
    <div
      className={`rounded-xl bg-gradient-to-r ${colors.bg} to-transparent border ${colors.border} overflow-hidden transition-all duration-300`}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full text-left p-4 flex items-center justify-between hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <span className="text-lg">⚡</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${colors.badge}`}>
                {conflict.type}
              </span>
              <span className="text-[10px] text-gray-500">
                {conflict.involvedProposals.map(p => p.agentIcon).join(' vs ')}
              </span>
            </div>
            <p className="text-[12px] text-gray-300 truncate">{conflict.description}</p>
          </div>
        </div>
        <span className={`text-gray-500 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>
          ▾
        </span>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-white/5">
          {/* Involved Agents */}
          <div className="pt-3">
            <div className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Involved Agents</div>
            <div className="space-y-2">
              {conflict.involvedProposals.map(p => (
                <div key={p.id} className="flex items-center gap-2 bg-white/5 rounded-lg p-2.5">
                  <span className="text-sm">{p.agentIcon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] text-white font-medium">{p.agentName}</div>
                    <div className="text-[10px] text-gray-400 truncate">
                      Wants: {p.action.parameter} → {String(p.action.proposedValue)}
                    </div>
                  </div>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium
                    ${p.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                      p.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                      p.status === 'modified' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-gray-500/20 text-gray-400'}`}
                  >
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Resolution */}
          {conflict.resolution && (
            <div>
              <div className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-2">Resolution</div>
              <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-emerald-400 text-sm">✓</span>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    {conflict.resolution.method.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-[11px] text-gray-300 leading-relaxed">{conflict.resolution.explanation}</p>

                {conflict.resolution.tradeoffs.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {conflict.resolution.tradeoffs.map((t, i) => (
                      <div key={i} className="text-[10px] text-gray-500 flex items-start gap-1.5">
                        <span className="text-amber-500 mt-0.5">⚖</span>
                        <span>{t}</span>
                      </div>
                    ))}
                  </div>
                )}

                {conflict.resolution.counterfactual && (
                  <div className="mt-2 bg-white/5 rounded p-2">
                    <div className="text-[10px] text-gray-500 font-medium mb-0.5">💭 Counterfactual</div>
                    <p className="text-[10px] text-gray-400 italic">{conflict.resolution.counterfactual}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ConflictCard;
