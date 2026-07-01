/**
 * AgentsPage — Shows all AI agents with their status, controls, and activity.
 */

import React from 'react';
import { useDigitalTwin } from '../context/DigitalTwinContext';
import AgentCard from '../components/dashboard/AgentCard';

const AgentsPage: React.FC = () => {
  const { agents, buildingState, toggleAgent, decisions } = useDigitalTwin();

  // Collect all proposals from recent decisions
  const recentProposals = decisions
    .slice(-10)
    .flatMap(d => d.proposals)
    .reverse();

  return (
    <div className="space-y-6">
      {/* Agent Overview Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#111827]/90 to-[#0f1729]/80 border border-white/5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-white font-bold text-lg">Multi-Agent System</h2>
            <p className="text-gray-400 text-[12px] mt-1">
              {agents.filter(a => a.enabled).length} of {agents.length} agents active • 
              {' '}{recentProposals.length} proposals in last 10 ticks
            </p>
          </div>
          <div className="flex items-center gap-3">
            {agents.map(a => {
              const status = a.getStatus(buildingState);
              return (
                <div
                  key={a.id}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-medium ${
                    !a.enabled ? 'bg-gray-800/50 border-gray-700 text-gray-500' :
                    status.health === 'alert' ? 'bg-red-500/10 border-red-500/20 text-red-400' :
                    status.health === 'warning' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                    'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  }`}
                  title={status.summary}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    !a.enabled ? 'bg-gray-600' :
                    status.health === 'alert' ? 'bg-red-400 animate-pulse' :
                    status.health === 'warning' ? 'bg-amber-400' :
                    'bg-emerald-400'
                  }`} />
                  {a.icon}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Agent Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {agents.map(agent => (
          <AgentCard
            key={agent.id}
            status={agent.getStatus(buildingState)}
            enabled={agent.enabled}
            onToggle={() => toggleAgent(agent.id)}
          />
        ))}
      </div>

      {/* Agent Descriptions */}
      <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
        <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
          <span>📖</span> Agent Capabilities
        </h3>
        <div className="space-y-3">
          {agents.map(agent => (
            <div key={agent.id} className="flex items-start gap-4 bg-white/[0.02] rounded-xl p-4 border border-white/5">
              <span className="text-2xl mt-0.5 flex-shrink-0">{agent.icon}</span>
              <div>
                <h4 className="text-white font-medium text-sm">{agent.name}</h4>
                <p className="text-gray-400 text-[12px] mt-1 leading-relaxed">{agent.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Proposals */}
      <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
        <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
          <span>📋</span> Recent Proposals
        </h3>
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {recentProposals.length === 0 ? (
            <p className="text-[11px] text-gray-500 italic">Start the simulation to see agent proposals...</p>
          ) : (
            recentProposals.slice(0, 20).map((p, i) => (
              <div key={`${p.id}-${i}`} className="bg-white/[0.02] rounded-xl p-3 border border-white/5">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{p.agentIcon}</span>
                    <span className="text-white text-[12px] font-medium">{p.agentName}</span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                      p.priority === 'critical' ? 'bg-red-500/20 text-red-400' :
                      p.priority === 'high' ? 'bg-amber-500/20 text-amber-400' :
                      p.priority === 'medium' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {p.priority}
                    </span>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    p.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                    p.status === 'rejected' ? 'bg-red-500/20 text-red-400' :
                    p.status === 'modified' ? 'bg-blue-500/20 text-blue-400' :
                    p.status === 'conflicted' ? 'bg-amber-500/20 text-amber-400' :
                    'bg-gray-500/20 text-gray-400'
                  }`}>
                    {p.status}
                  </span>
                </div>
                <p className="text-[11px] text-gray-400 line-clamp-2">{p.reason}</p>
                <div className="flex items-center gap-4 mt-2 text-[10px] text-gray-500">
                  <span>⚡ {p.impact.energyDelta > 0 ? '+' : ''}{p.impact.energyDelta.toFixed(1)} kWh</span>
                  <span>🌱 {p.impact.carbonDelta > 0 ? '+' : ''}{p.impact.carbonDelta.toFixed(2)} kgCO₂</span>
                  <span>🌡️ Δ PMV {p.impact.comfortDelta > 0 ? '+' : ''}{p.impact.comfortDelta.toFixed(2)}</span>
                  <span className="ml-auto">Conf: {(p.confidence * 100).toFixed(0)}%</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default AgentsPage;
