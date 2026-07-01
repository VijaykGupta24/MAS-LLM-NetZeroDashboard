/**
 * GovernancePage — Conflict resolution panel, decision timeline, and explainability.
 */

import React, { useState } from 'react';
import { useDigitalTwin } from '../context/DigitalTwinContext';
import ConflictCard from '../components/dashboard/ConflictCard';
import { GovernanceDecision } from '../agents/types';

const GovernancePage: React.FC = () => {
  const { governanceEngine, decisions, lastDecision, buildingState } = useDigitalTwin();
  const [selectedDecision, setSelectedDecision] = useState<GovernanceDecision | null>(null);
  const stats = governanceEngine.getStats();
  const weights = governanceEngine.getWeights();

  const viewDecision = selectedDecision || lastDecision;

  return (
    <div className="space-y-6">
      {/* Governance Stats Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#111827]/90 to-[#0f1729]/80 border border-white/5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-white font-bold text-lg">Carbon-Aware Governance</h2>
            <p className="text-gray-400 text-[12px] mt-1">
              LLM governance layer with conflict resolution, future-state reasoning, and net-zero enforcement
            </p>
          </div>
          <div className="flex gap-3">
            {[
              { label: 'Decisions', value: stats.totalDecisions, color: 'text-white' },
              { label: 'Conflicts', value: stats.totalConflicts, color: 'text-amber-400' },
              { label: 'Proposals', value: stats.totalProposals, color: 'text-cyan-400' },
              { label: 'Approved', value: stats.totalApproved, color: 'text-emerald-400' },
              { label: 'Rejected', value: stats.totalRejected, color: 'text-red-400' },
            ].map(s => (
              <div key={s.label} className="bg-white/5 rounded-xl px-4 py-2 border border-white/5 text-center min-w-[70px]">
                <div className={`text-xl font-bold font-mono ${s.color}`}>{s.value}</div>
                <div className="text-[9px] text-gray-500">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Decision Timeline */}
        <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-5">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <span>📜</span> Decision Timeline
          </h3>
          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {decisions.length === 0 ? (
              <p className="text-[11px] text-gray-500 italic">Start the simulation to see governance decisions...</p>
            ) : (
              decisions.slice().reverse().map(d => {
                const isSelected = viewDecision?.id === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDecision(d)}
                    className={`w-full text-left p-3 rounded-xl border transition-all duration-200 ${
                      isSelected
                        ? 'bg-cyan-500/10 border-cyan-500/20'
                        : 'bg-white/[0.02] border-white/5 hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-gray-500 font-mono">
                        Day {buildingState.simulatedDay} {String(Math.floor(d.simulatedHour)).padStart(2, '0')}:{String(Math.round((d.simulatedHour % 1) * 60)).padStart(2, '0')}
                      </span>
                      <div className="flex gap-1">
                        {d.conflicts.length > 0 && (
                          <span className="text-[9px] px-1 py-0.5 bg-amber-500/20 text-amber-400 rounded font-bold">
                            ⚡{d.conflicts.length}
                          </span>
                        )}
                        <span className={`text-[9px] px-1 py-0.5 rounded font-bold ${
                          d.netZeroStatus.compliant ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          🌱{(d.netZeroStatus.dailyUtilization * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {d.proposals.length} proposals → {d.approvedActions.length} approved
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Center: Decision Detail */}
        <div className="lg:col-span-2 space-y-5">
          {/* Explainability Panel */}
          {viewDecision ? (
            <>
              <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
                <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                  <span>💡</span> Decision Explanation
                </h3>
                <pre className="text-[11px] text-gray-300 leading-relaxed whitespace-pre-wrap font-sans bg-white/[0.02] rounded-xl p-4 border border-white/5 max-h-80 overflow-y-auto">
                  {viewDecision.explanation}
                </pre>
              </div>

              {/* Conflicts */}
              {viewDecision.conflicts.length > 0 && (
                <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
                  <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                    <span>⚡</span> Conflicts & Resolutions ({viewDecision.conflicts.length})
                  </h3>
                  <div className="space-y-3">
                    {viewDecision.conflicts.map(c => (
                      <ConflictCard key={c.id} conflict={c} />
                    ))}
                  </div>
                </div>
              )}

              {/* Simulation Results */}
              {viewDecision.simulationResults && viewDecision.simulationResults.length > 0 && (
                <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
                  <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                    <span>🔮</span> Future-State Simulation
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {viewDecision.simulationResults.map(scenario => (
                      <div
                        key={scenario.id}
                        className={`rounded-xl p-4 border ${
                          scenario.score > 0.6
                            ? 'bg-emerald-500/5 border-emerald-500/10'
                            : 'bg-white/[0.02] border-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-white text-[12px] font-semibold">{scenario.name}</h4>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            scenario.score > 0.7 ? 'bg-emerald-500/20 text-emerald-400' :
                            scenario.score > 0.4 ? 'bg-amber-500/20 text-amber-400' :
                            'bg-red-500/20 text-red-400'
                          }`}>
                            Score: {(scenario.score * 100).toFixed(0)}
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-400 mb-3">{scenario.description}</p>
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          <div className="bg-black/20 rounded p-2">
                            <span className="text-gray-500">Avg Comfort</span>
                            <div className="text-white font-bold font-mono">|PMV| {scenario.metrics.avgComfort.toFixed(2)}</div>
                          </div>
                          <div className="bg-black/20 rounded p-2">
                            <span className="text-gray-500">Energy (4h)</span>
                            <div className="text-white font-bold font-mono">{scenario.metrics.totalEnergy.toFixed(1)} kWh</div>
                          </div>
                          <div className="bg-black/20 rounded p-2">
                            <span className="text-gray-500">Carbon (4h)</span>
                            <div className="text-white font-bold font-mono">{scenario.metrics.totalCarbon.toFixed(1)} kgCO₂</div>
                          </div>
                          <div className="bg-black/20 rounded p-2">
                            <span className="text-gray-500">Net-Zero</span>
                            <div className={`font-bold ${scenario.metrics.netZeroCompliant ? 'text-emerald-400' : 'text-red-400'}`}>
                              {scenario.metrics.netZeroCompliant ? '✓ Compliant' : '✗ Breached'}
                            </div>
                          </div>
                        </div>

                        {/* Prediction Timeline */}
                        <div className="mt-3 pt-3 border-t border-white/5">
                          <div className="flex gap-1">
                            {scenario.predictions.map((p, i) => (
                              <div key={i} className="flex-1 text-center">
                                <div className="text-[9px] text-gray-500">{String(Math.floor(p.hour)).padStart(2, '0')}h</div>
                                <div className={`text-[10px] font-bold font-mono ${
                                  p.temperature > 28 ? 'text-red-400' :
                                  p.temperature > 26 ? 'text-amber-400' : 'text-cyan-400'
                                }`}>{p.temperature}°</div>
                                <div className="text-[8px] text-gray-600">{p.energy.toFixed(1)}kWh</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-12 text-center">
              <span className="text-4xl mb-4 block">🧠</span>
              <h3 className="text-white font-semibold text-lg mb-2">Governance Engine</h3>
              <p className="text-gray-400 text-[12px] max-w-md mx-auto">
                Start the simulation to see real-time conflict resolution, future-state reasoning,
                and net-zero enforcement decisions.
              </p>
            </div>
          )}

          {/* Governance Weights */}
          <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
            <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
              <span>⚖️</span> Governance Weights (Pareto Optimization)
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Thermal Comfort', value: weights.comfort, color: 'from-cyan-500 to-cyan-600' },
                { label: 'Energy Efficiency', value: weights.energy, color: 'from-amber-500 to-amber-600' },
                { label: 'Carbon Compliance', value: weights.carbon, color: 'from-emerald-500 to-emerald-600' },
                { label: 'Maintenance Safety', value: weights.maintenance, color: 'from-purple-500 to-purple-600' },
              ].map(w => (
                <div key={w.label} className="bg-white/[0.02] rounded-xl p-4 border border-white/5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] text-gray-400">{w.label}</span>
                    <span className="text-white font-bold text-sm font-mono">{(w.value * 100).toFixed(0)}%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${w.color} transition-all duration-500`}
                      style={{ width: `${w.value * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GovernancePage;
