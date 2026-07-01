/**
 * SimulationPage — "What-If" sandbox for manual scenario testing.
 */

import React, { useState } from 'react';
import { useDigitalTwin } from '../context/DigitalTwinContext';
import { simulateScenario, generateBaselineScenario } from '../governance/FutureStateSimulator';
import { SimulationScenario, ControlAction } from '../agents/types';

const SimulationPage: React.FC = () => {
  const { buildingState } = useDigitalTwin();
  const [scenarios, setScenarios] = useState<SimulationScenario[]>([]);
  const [customSetpoint, setCustomSetpoint] = useState(24);
  const [customHvacOff, setCustomHvacOff] = useState(false);
  const [hoursAhead, setHoursAhead] = useState(4);

  const runSimulation = () => {
    const actions: ControlAction[] = [];

    if (customSetpoint !== buildingState.zones[0]?.targetTemperature) {
      actions.push({
        parameter: 'setpoint_temperature',
        currentValue: buildingState.zones[0]?.targetTemperature ?? 24,
        proposedValue: customSetpoint,
        target: 'zone-1',
      });
    }

    if (customHvacOff) {
      actions.push({
        parameter: 'hvac_mode',
        currentValue: 'cooling',
        proposedValue: 'off',
        target: 'zone-4',
      });
    }

    const baseline = generateBaselineScenario(buildingState);
    const custom = simulateScenario(
      buildingState,
      actions,
      `Custom: Setpoint ${customSetpoint}°C${customHvacOff ? ' + HVAC off' : ''}`,
      `User-defined scenario with setpoint at ${customSetpoint}°C${customHvacOff ? ' and Common Area HVAC disabled' : ''}.`,
      hoursAhead
    );

    // Also run a few preset scenarios
    const aggressive = simulateScenario(
      buildingState,
      [{ parameter: 'setpoint_temperature', currentValue: 24, proposedValue: 22, target: 'zone-1' }],
      'Aggressive Cooling (22°C)',
      'Maximum comfort at the expense of energy efficiency.',
      hoursAhead
    );

    const conservative = simulateScenario(
      buildingState,
      [{ parameter: 'setpoint_temperature', currentValue: 24, proposedValue: 27, target: 'zone-1' }],
      'Energy Saver (27°C)',
      'Maximum energy savings with relaxed comfort.',
      hoursAhead
    );

    setScenarios([custom, baseline, aggressive, conservative].sort((a, b) => b.score - a.score));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#111827]/90 to-[#0f1729]/80 border border-white/5 p-6">
        <h2 className="text-white font-bold text-lg">Simulation Sandbox</h2>
        <p className="text-gray-400 text-[12px] mt-1">
          Test "what-if" scenarios before committing control actions. Compare predicted temperature, energy, and carbon outcomes.
        </p>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Scenario Builder */}
        <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <span>🎛️</span> Scenario Builder
          </h3>
          <div className="space-y-5">
            {/* Setpoint slider */}
            <div>
              <div className="flex justify-between text-[11px] mb-2">
                <span className="text-gray-400">HVAC Setpoint</span>
                <span className="text-cyan-400 font-bold font-mono">{customSetpoint}°C</span>
              </div>
              <input
                type="range"
                min={18}
                max={30}
                step={0.5}
                value={customSetpoint}
                onChange={e => setCustomSetpoint(Number(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #06b6d4 0%, #06b6d4 ${((customSetpoint - 18) / 12) * 100}%, #1f2937 ${((customSetpoint - 18) / 12) * 100}%, #1f2937 100%)`,
                }}
              />
              <div className="flex justify-between text-[10px] text-gray-600 mt-1">
                <span>18°C (Max cool)</span>
                <span>30°C (Min cool)</span>
              </div>
            </div>

            {/* Hours ahead */}
            <div>
              <div className="flex justify-between text-[11px] mb-2">
                <span className="text-gray-400">Prediction Horizon</span>
                <span className="text-purple-400 font-bold font-mono">{hoursAhead}h</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                value={hoursAhead}
                onChange={e => setHoursAhead(Number(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #a855f7 0%, #a855f7 ${((hoursAhead - 1) / 7) * 100}%, #1f2937 ${((hoursAhead - 1) / 7) * 100}%, #1f2937 100%)`,
                }}
              />
            </div>

            {/* HVAC toggle */}
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[11px] text-gray-400">Disable Common Area HVAC</span>
              <button
                onClick={() => setCustomHvacOff(!customHvacOff)}
                className={`relative w-10 h-5 rounded-full transition-colors duration-200 ${
                  customHvacOff ? 'bg-red-500' : 'bg-gray-600'
                }`}
              >
                <div
                  className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-md transition-transform duration-200 ${
                    customHvacOff ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </label>

            {/* Run button */}
            <button
              onClick={runSimulation}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-semibold text-sm hover:from-cyan-500 hover:to-blue-500 transition-all shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40"
            >
              🔮 Run Simulation
            </button>
          </div>
        </div>

        {/* Current State Summary */}
        <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <span>📌</span> Current Building State
          </h3>
          <div className="space-y-3">
            {buildingState.zones.map(zone => (
              <div key={zone.id} className="flex items-center justify-between bg-white/[0.02] rounded-lg p-3 border border-white/5">
                <div>
                  <div className="text-white text-[12px] font-medium">{zone.name}</div>
                  <div className="text-[10px] text-gray-500">
                    Setpoint: {zone.targetTemperature}°C | HVAC: {zone.hvacMode}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`text-lg font-bold font-mono ${
                    zone.temperature > 28 ? 'text-red-400' : zone.temperature > 26 ? 'text-amber-400' : 'text-cyan-400'
                  }`}>{zone.temperature}°</div>
                  <div className="text-[10px] text-gray-500">PMV {zone.pmv.toFixed(2)}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-white/5 grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-amber-400 font-bold text-sm font-mono">{buildingState.weather.temperature}°C</div>
              <div className="text-[9px] text-gray-500">Outdoor</div>
            </div>
            <div>
              <div className="text-emerald-400 font-bold text-sm font-mono">{(buildingState.carbon.dailyUtilization * 100).toFixed(0)}%</div>
              <div className="text-[9px] text-gray-500">CO₂ Budget</div>
            </div>
            <div>
              <div className="text-cyan-400 font-bold text-sm font-mono">{(buildingState.energy.solarGeneration / 1000).toFixed(1)} kW</div>
              <div className="text-[9px] text-gray-500">Solar</div>
            </div>
          </div>
        </div>
      </div>

      {/* Results */}
      {scenarios.length > 0 && (
        <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <span>📊</span> Scenario Comparison (Ranked by Composite Score)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scenarios.map((s, idx) => (
              <div
                key={s.id}
                className={`rounded-xl p-5 border transition-all duration-300 ${
                  idx === 0
                    ? 'bg-gradient-to-br from-emerald-500/10 to-cyan-500/5 border-emerald-500/20 ring-1 ring-emerald-500/10'
                    : 'bg-white/[0.02] border-white/5'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    {idx === 0 && <span className="text-emerald-400 text-sm">🏆</span>}
                    <h4 className="text-white text-[13px] font-semibold">{s.name}</h4>
                  </div>
                  <span className={`text-sm font-bold font-mono ${
                    s.score > 0.7 ? 'text-emerald-400' :
                    s.score > 0.4 ? 'text-amber-400' : 'text-red-400'
                  }`}>
                    {(s.score * 100).toFixed(0)}
                  </span>
                </div>

                <p className="text-[10px] text-gray-400 mb-4">{s.description}</p>

                <div className="grid grid-cols-2 gap-2 mb-4">
                  <div className="bg-black/20 rounded-lg p-3 text-center">
                    <div className="text-[10px] text-gray-500 mb-1">Comfort (|PMV|)</div>
                    <div className={`text-lg font-bold font-mono ${
                      s.metrics.avgComfort < 0.5 ? 'text-emerald-400' :
                      s.metrics.avgComfort < 1 ? 'text-amber-400' : 'text-red-400'
                    }`}>{s.metrics.avgComfort.toFixed(2)}</div>
                  </div>
                  <div className="bg-black/20 rounded-lg p-3 text-center">
                    <div className="text-[10px] text-gray-500 mb-1">Energy ({hoursAhead}h)</div>
                    <div className="text-lg font-bold font-mono text-amber-400">{s.metrics.totalEnergy.toFixed(1)} <span className="text-[10px]">kWh</span></div>
                  </div>
                  <div className="bg-black/20 rounded-lg p-3 text-center">
                    <div className="text-[10px] text-gray-500 mb-1">Carbon ({hoursAhead}h)</div>
                    <div className="text-lg font-bold font-mono text-emerald-400">{s.metrics.totalCarbon.toFixed(1)} <span className="text-[10px]">kgCO₂</span></div>
                  </div>
                  <div className="bg-black/20 rounded-lg p-3 text-center">
                    <div className="text-[10px] text-gray-500 mb-1">Net-Zero</div>
                    <div className={`text-lg font-bold ${s.metrics.netZeroCompliant ? 'text-emerald-400' : 'text-red-400'}`}>
                      {s.metrics.netZeroCompliant ? '✓' : '✗'}
                    </div>
                  </div>
                </div>

                {/* Prediction Timeline */}
                <div className="border-t border-white/5 pt-3">
                  <div className="text-[10px] text-gray-500 mb-2">Hourly Predictions</div>
                  <div className="grid grid-cols-4 gap-1 sm:grid-cols-8">
                    {s.predictions.map((p, i) => (
                      <div key={i} className="text-center bg-black/10 rounded p-1.5">
                        <div className="text-[9px] text-gray-600">{String(Math.floor(p.hour)).padStart(2, '0')}h</div>
                        <div className={`text-[11px] font-bold font-mono ${
                          p.temperature > 28 ? 'text-red-400' :
                          p.temperature > 26 ? 'text-amber-300' : 'text-cyan-400'
                        }`}>{p.temperature}°</div>
                        <div className="text-[8px] text-gray-600">{p.comfort > 0 ? '+' : ''}{p.comfort.toFixed(1)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default SimulationPage;
