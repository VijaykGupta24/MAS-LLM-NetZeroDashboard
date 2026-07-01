/**
 * DigitalTwinPage — Interactive building visualization with zone overlays.
 */

import React from 'react';
import { useDigitalTwin } from '../context/DigitalTwinContext';

const DigitalTwinPage: React.FC = () => {
  const { buildingState } = useDigitalTwin();
  const { zones, energy, solar, hvac } = buildingState;

  const avgTemp = zones.reduce((s, z) => s + z.temperature, 0) / zones.length;

  // Get temperature color
  const getTempColor = (temp: number): string => {
    if (temp > 32) return 'from-red-500/30 to-red-600/20 border-red-500/40';
    if (temp > 28) return 'from-orange-500/20 to-amber-500/15 border-amber-500/30';
    if (temp > 24) return 'from-cyan-500/15 to-blue-500/10 border-cyan-500/25';
    return 'from-blue-500/20 to-indigo-500/15 border-blue-500/30';
  };

  const getComfortBadge = (pmv: number): { text: string; color: string } => {
    if (Math.abs(pmv) <= 0.5) return { text: 'Comfortable', color: 'bg-emerald-500/20 text-emerald-400' };
    if (Math.abs(pmv) <= 1.0) return { text: 'Acceptable', color: 'bg-amber-500/20 text-amber-400' };
    return { text: 'Uncomfortable', color: 'bg-red-500/20 text-red-400' };
  };

  return (
    <div className="space-y-6">
      {/* Building Status Header */}
      <div className="rounded-2xl bg-gradient-to-r from-[#111827]/90 to-[#0f1729]/80 border border-white/5 p-6">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/20 flex items-center justify-center text-2xl">
              🏢
            </div>
            <div>
              <h2 className="text-white font-bold text-lg">MNIT Jaipur — NZEB Research Building</h2>
              <p className="text-gray-400 text-[12px]">
                {buildingState.envelope.orientation}-facing | {buildingState.envelope.wallType} walls | {buildingState.envelope.roofType} roof
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 ml-auto">
            {[
              { label: 'Avg Temp', value: `${avgTemp.toFixed(1)}°C`, icon: '🌡️' },
              { label: 'HVAC Load', value: `${hvac.compressorLoad}%`, icon: '❄️' },
              { label: 'Solar', value: `${(solar.panelOutput / 1000).toFixed(1)}kW`, icon: '☀️' },
              { label: 'Net Demand', value: `${(energy.netDemand / 1000).toFixed(1)}kW`, icon: '⚡' },
            ].map(m => (
              <div key={m.label} className="bg-white/5 rounded-xl px-4 py-2 border border-white/5 text-center">
                <div className="text-lg">{m.icon}</div>
                <div className="text-white font-bold text-sm font-mono">{m.value}</div>
                <div className="text-[9px] text-gray-500">{m.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Zone Detail Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {zones.map(zone => {
          const comfortBadge = getComfortBadge(zone.pmv);
          return (
            <div
              key={zone.id}
              className={`rounded-2xl bg-gradient-to-br ${getTempColor(zone.temperature)} border p-6 transition-all duration-500 hover:scale-[1.02]`}
            >
              {/* Zone Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-white font-semibold">{zone.name}</h3>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${comfortBadge.color}`}>
                    {comfortBadge.text}
                  </span>
                </div>
                <div className={`text-4xl font-bold font-mono ${
                  zone.temperature > 30 ? 'text-red-400' :
                  zone.temperature > 26 ? 'text-amber-300' : 'text-cyan-400'
                }`}>
                  {zone.temperature}°
                </div>
              </div>

              {/* Zone Metrics */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-black/20 rounded-lg p-2 text-center">
                  <div className="text-white font-bold text-sm font-mono">{zone.pmv.toFixed(2)}</div>
                  <div className="text-[9px] text-gray-400">PMV</div>
                </div>
                <div className="bg-black/20 rounded-lg p-2 text-center">
                  <div className="text-white font-bold text-sm font-mono">{zone.ppd}%</div>
                  <div className="text-[9px] text-gray-400">PPD</div>
                </div>
                <div className="bg-black/20 rounded-lg p-2 text-center">
                  <div className="text-white font-bold text-sm font-mono">{zone.humidity}%</div>
                  <div className="text-[9px] text-gray-400">Humidity</div>
                </div>
              </div>

              {/* Zone Details */}
              <div className="space-y-2 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-gray-400">Occupancy</span>
                  <span className={`font-medium ${zone.isOccupied ? 'text-emerald-400' : 'text-gray-500'}`}>
                    {zone.isOccupied ? `${zone.occupancy} people` : 'Unoccupied'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">HVAC Mode</span>
                  <span className="text-white font-medium capitalize">
                    {zone.hvacMode === 'cooling' ? '❄️ Cooling' : zone.hvacMode === 'heating' ? '🔥 Heating' : '⏹ Off'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Setpoint</span>
                  <span className="text-cyan-400 font-medium font-mono">{zone.targetTemperature}°C</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">HVAC Power</span>
                  <span className="text-white font-medium font-mono">{(zone.hvacPower / 1000).toFixed(1)} kW</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Lighting</span>
                  <span className="text-yellow-400 font-medium">{zone.lightingLevel}%</span>
                </div>
              </div>

              {/* Temperature vs Setpoint bar */}
              <div className="mt-4 pt-3 border-t border-white/10">
                <div className="flex items-center justify-between text-[10px] text-gray-500 mb-1">
                  <span>18°C</span>
                  <span>Setpoint: {zone.targetTemperature}°C</span>
                  <span>40°C</span>
                </div>
                <div className="relative h-2 bg-white/10 rounded-full">
                  <div
                    className="absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-500 to-red-500 transition-all duration-700"
                    style={{ width: `${((zone.temperature - 18) / 22) * 100}%` }}
                  />
                  <div
                    className="absolute top-0 w-0.5 h-full bg-white"
                    style={{ left: `${((zone.targetTemperature - 18) / 22) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Building Envelope Info */}
      <div className="rounded-2xl bg-[#111827]/80 border border-white/5 p-6">
        <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
          <span>🧱</span> Building Envelope
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Orientation', value: buildingState.envelope.orientation, icon: '🧭' },
            { label: 'Wall', value: buildingState.envelope.wallType, icon: '🧱' },
            { label: 'Roof', value: buildingState.envelope.roofType, icon: '🏠' },
            { label: 'Glazing', value: buildingState.envelope.glassType, icon: '🪟' },
            { label: 'Shading', value: buildingState.envelope.shadingType, icon: '🏗️' },
            { label: 'WWR', value: `${buildingState.envelope.wwr}%`, icon: '📐' },
          ].map(item => (
            <div key={item.label} className="bg-white/[0.02] rounded-xl p-3 border border-white/5 text-center">
              <div className="text-xl mb-1">{item.icon}</div>
              <div className="text-white font-medium text-[11px] mb-0.5">{item.value}</div>
              <div className="text-[9px] text-gray-500">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DigitalTwinPage;
