/**
 * DashboardPage — The Command Center.
 * Shows real-time building overview, agent activity, and key metrics.
 */

import React from 'react';
import { useDigitalTwin } from '../context/DigitalTwinContext';
import LiveGauge from '../components/dashboard/LiveGauge';

const DashboardPage: React.FC = () => {
  const { buildingState, decisions } = useDigitalTwin();
  const { zones, energy, carbon, solar, weather, occupancy, hvac } = buildingState;

  const avgTemp = zones.reduce((s, z) => s + z.temperature, 0) / zones.length;

  return (
    <div className="space-y-6">
      {/* Top Metrics Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <LiveGauge value={avgTemp} max={45} label="Avg Temperature" unit="°C" color="cyan" icon="🌡️" warning={30} danger={35} />
        <LiveGauge value={energy.currentDemand / 1000} max={30} label="Current Demand" unit="kW" color="amber" icon="⚡" warning={15} danger={25} />
        <LiveGauge value={carbon.dailyUtilization * 100} max={100} label="Carbon Budget" unit="%" color="emerald" icon="🌱" warning={70} danger={90} />
        <LiveGauge value={solar.panelOutput / 1000} max={50} label="Solar Output" unit="kW" color="amber" icon="☀️" />
        <LiveGauge value={energy.batteryCharge} max={100} label="Battery" unit="%" color="blue" icon="🔋" warning={80} danger={95} />
        <LiveGauge value={occupancy.totalOccupants} max={80} label="Occupants" unit="" color="purple" icon="👥" />
      </div>

      {/* Main Grid: Twin Overview + Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Zone Status Grid */}
        <div className="lg:col-span-2 rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <span>🏢</span> Zone Status
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {zones.map(zone => (
              <div
                key={zone.id}
                className={`rounded-xl p-4 border transition-all duration-300 ${
                  zone.isOccupied
                    ? 'bg-gradient-to-br from-cyan-500/5 to-blue-500/5 border-cyan-500/20'
                    : 'bg-white/[0.02] border-white/5'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white text-[12px] font-semibold">{zone.name}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                    zone.isOccupied ? 'bg-emerald-500/20 text-emerald-400' : 'bg-gray-500/20 text-gray-500'
                  }`}>
                    {zone.isOccupied ? `${zone.occupancy} ppl` : 'Empty'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className={`text-xl font-bold font-mono ${
                      zone.temperature > 28 ? 'text-red-400' :
                      zone.temperature > 26 ? 'text-amber-400' :
                      zone.temperature > 22 ? 'text-cyan-400' : 'text-blue-400'
                    }`}>{zone.temperature}°</div>
                    <div className="text-[10px] text-gray-500">Temperature</div>
                  </div>
                  <div>
                    <div className={`text-xl font-bold font-mono ${
                      Math.abs(zone.pmv) > 1 ? 'text-red-400' :
                      Math.abs(zone.pmv) > 0.5 ? 'text-amber-400' : 'text-emerald-400'
                    }`}>{zone.pmv.toFixed(1)}</div>
                    <div className="text-[10px] text-gray-500">PMV</div>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                  <span className="text-[10px] text-gray-500">
                    HVAC: {zone.hvacMode === 'cooling' ? '❄️' : zone.hvacMode === 'heating' ? '🔥' : '⏹'}
                    {' '}{zone.hvacPower > 0 ? `${(zone.hvacPower / 1000).toFixed(1)}kW` : 'Off'}
                  </span>
                  <span className="text-[10px] text-gray-500">💡 {zone.lightingLevel}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Activity Feed + Weather */}
        <div className="space-y-6">
          {/* Weather Card */}
          <div className="rounded-2xl bg-gradient-to-br from-blue-900/30 to-indigo-900/20 border border-blue-500/10 p-5">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <span>🌤</span> Weather — Jaipur
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-3xl font-bold text-white font-mono">{weather.temperature}°</div>
                <div className="text-[10px] text-gray-400 capitalize">{weather.condition.replace('_', ' ')}</div>
              </div>
              <div className="space-y-1.5 text-[11px] text-gray-400">
                <div>💧 {weather.humidity}%</div>
                <div>🌬 {weather.windSpeed} m/s</div>
                <div>☀️ {weather.solarIrradiance} W/m²</div>
                <div>☁️ {(weather.cloudCover * 100).toFixed(0)}%</div>
              </div>
            </div>
          </div>

          {/* Energy Summary */}
          <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-5">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <span>⚡</span> Energy Balance
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-[11px] text-gray-400">Grid Import</span>
                <span className="text-[11px] text-red-400 font-mono font-bold">{(energy.gridImport / 1000).toFixed(1)} kW</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[11px] text-gray-400">Solar Gen.</span>
                <span className="text-[11px] text-amber-400 font-mono font-bold">{(energy.solarGeneration / 1000).toFixed(1)} kW</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[11px] text-gray-400">Battery</span>
                <span className={`text-[11px] font-mono font-bold ${energy.batteryPower > 0 ? 'text-emerald-400' : energy.batteryPower < 0 ? 'text-blue-400' : 'text-gray-500'}`}>
                  {energy.batteryPower > 0 ? '↑' : energy.batteryPower < 0 ? '↓' : '—'} {Math.abs(energy.batteryPower / 1000).toFixed(1)} kW
                </span>
              </div>
              <div className="border-t border-white/5 pt-2 flex justify-between items-center">
                <span className="text-[11px] text-gray-400 font-medium">Net Demand</span>
                <span className="text-[11px] text-white font-mono font-bold">{(energy.netDemand / 1000).toFixed(1)} kW</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[11px] text-gray-400">Daily Total</span>
                <span className="text-[11px] text-white font-mono font-bold">{energy.dailyConsumption.toFixed(0)} kWh</span>
              </div>
            </div>
          </div>

          {/* Governance Activity */}
          <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-5">
            <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
              <span>🧠</span> Recent Decisions
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {decisions.length === 0 ? (
                <p className="text-[11px] text-gray-500 italic">Start the simulation to see governance decisions...</p>
              ) : (
                decisions.slice(-8).reverse().map((d) => (
                  <div key={d.id} className="bg-white/[0.02] rounded-lg p-2.5 border border-white/5">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] text-gray-500 font-mono">
                        Day {buildingState.simulatedDay} {String(Math.floor(d.simulatedHour)).padStart(2,'0')}:{String(Math.round((d.simulatedHour % 1) * 60)).padStart(2,'0')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {d.conflicts.length > 0 && (
                          <span className="text-[9px] px-1.5 py-0.5 bg-amber-500/20 text-amber-400 rounded-full font-bold">
                            {d.conflicts.length} conflict{d.conflicts.length > 1 ? 's' : ''}
                          </span>
                        )}
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${
                          d.netZeroStatus.compliant ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                        }`}>
                          CO₂ {(d.netZeroStatus.dailyUtilization * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                    <p className="text-[10px] text-gray-400 line-clamp-2">
                      {d.approvedActions.length} approved, {d.rejectedProposals.length} rejected
                      {d.conflicts.length > 0 ? ` (${d.conflicts.length} conflict${d.conflicts.length > 1 ? 's' : ''} resolved)` : ''}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Carbon Budget Bar */}
      <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-white font-semibold text-sm flex items-center gap-2">
            <span>🌱</span> Daily Carbon Budget
          </h3>
          <span className={`text-[11px] font-bold ${
            carbon.isCompliant ? 'text-emerald-400' : 'text-red-400'
          }`}>
            {carbon.dailyEmissions.toFixed(1)} / {carbon.dailyBudget} kgCO₂
          </span>
        </div>
        <div className="relative h-6 bg-white/5 rounded-full overflow-hidden">
          {/* Budget fill */}
          <div
            className={`absolute left-0 top-0 h-full rounded-full transition-all duration-700 ${
              carbon.dailyUtilization > 0.9 ? 'bg-gradient-to-r from-red-600 to-red-500' :
              carbon.dailyUtilization > 0.7 ? 'bg-gradient-to-r from-amber-600 to-amber-500' :
              'bg-gradient-to-r from-emerald-600 to-emerald-500'
            }`}
            style={{ width: `${Math.min(100, carbon.dailyUtilization * 100)}%` }}
          />
          {/* Solar offset indicator */}
          {carbon.solarOffset > 0 && (
            <div
              className="absolute top-0 h-full bg-yellow-500/30 border-r border-yellow-400"
              style={{
                left: `${Math.min(100, (carbon.dailyEmissions - carbon.solarOffset) / carbon.dailyBudget * 100)}%`,
                width: `${Math.min(20, carbon.solarOffset / carbon.dailyBudget * 100)}%`,
              }}
            />
          )}
          {/* Percentage label */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-white text-[11px] font-bold drop-shadow">
              {(carbon.dailyUtilization * 100).toFixed(0)}%
            </span>
          </div>
        </div>
        <div className="flex justify-between mt-2 text-[10px] text-gray-500">
          <span>Grid: {carbon.currentIntensity} gCO₂/kWh</span>
          <span>Solar offset: {carbon.solarOffset.toFixed(1)} kgCO₂</span>
          <span>Remaining: {carbon.dailyRemaining.toFixed(1)} kgCO₂</span>
        </div>
      </div>

      {/* HVAC System Status */}
      <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
        <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
          <span>🔧</span> HVAC System
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
          {[
            { label: 'Mode', value: hvac.mode, color: 'text-cyan-400' },
            { label: 'Compressor', value: `${hvac.compressorLoad}%`, color: hvac.compressorLoad > 80 ? 'text-red-400' : 'text-white' },
            { label: 'Supply Air', value: `${hvac.supplyAirTemp}°C`, color: 'text-blue-400' },
            { label: 'Return Air', value: `${hvac.returnAirTemp}°C`, color: 'text-amber-400' },
            { label: 'COP', value: hvac.cop.toFixed(1), color: hvac.cop < 3 ? 'text-red-400' : 'text-emerald-400' },
            { label: 'Efficiency', value: `${(hvac.efficiency * 100).toFixed(0)}%`, color: hvac.efficiency < 0.85 ? 'text-amber-400' : 'text-emerald-400' },
            { label: 'Runtime', value: `${hvac.runtimeHours.toFixed(0)}h`, color: 'text-gray-300' },
          ].map(item => (
            <div key={item.label} className="bg-white/[0.02] rounded-lg p-3 text-center">
              <div className={`text-lg font-bold font-mono ${item.color}`}>{item.value}</div>
              <div className="text-[10px] text-gray-500 mt-0.5">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
