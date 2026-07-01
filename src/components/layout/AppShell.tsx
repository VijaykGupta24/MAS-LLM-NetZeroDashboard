/**
 * AppShell — Main layout wrapper with navigation sidebar, header, and content area.
 */

import React, { useState } from 'react';
import NavSidebar from './NavSidebar';
import { useDigitalTwin, SimulationSpeed } from '../../context/DigitalTwinContext';

interface AppShellProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

const SPEED_OPTIONS: { value: SimulationSpeed; label: string; color: string }[] = [
  { value: 'paused', label: '⏸ Paused', color: 'bg-gray-600' },
  { value: '1x', label: '▶ 1×', color: 'bg-emerald-600' },
  { value: '10x', label: '⏩ 10×', color: 'bg-amber-600' },
  { value: '50x', label: '⏭ 50×', color: 'bg-red-600' },
];

const AppShell: React.FC<AppShellProps> = ({ currentPath, onNavigate, children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { simulationSpeed, setSimulationSpeed, buildingState, tickCount, stepOnce, resetSimulation } = useDigitalTwin();

  const pageTitle = currentPath === '/' ? 'Command Center' :
                    currentPath === '/twin' ? 'Digital Twin' :
                    currentPath === '/agents' ? 'AI Agents' :
                    currentPath === '/governance' ? 'Governance & Conflicts' :
                    currentPath === '/simulation' ? 'Simulation Sandbox' :
                    'EE Analyzer';

  return (
    <div className="min-h-screen bg-[#0a0e1a]">
      <NavSidebar
        currentPath={currentPath}
        onNavigate={onNavigate}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Content */}
      <div
        className={`transition-all duration-300 ${sidebarCollapsed ? 'ml-[72px]' : 'ml-[240px]'}`}
      >
        {/* Header */}
        <header className="h-14 bg-[#0f1729]/80 backdrop-blur-xl border-b border-white/5 flex items-center justify-between px-6 sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <h2 className="text-white font-semibold text-lg tracking-tight">{pageTitle}</h2>
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-gray-500">
              <span>Tick #{tickCount}</span>
              <span className="text-gray-700">|</span>
              <span>{buildingState.occupancy.totalOccupants} occupants</span>
              <span className="text-gray-700">|</span>
              <span className={buildingState.carbon.isCompliant ? 'text-emerald-500' : 'text-red-400'}>
                CO₂ {(buildingState.carbon.dailyUtilization * 100).toFixed(0)}%
              </span>
            </div>
          </div>

          {/* Simulation Controls */}
          <div className="flex items-center gap-2">
            {/* Speed selector */}
            <div className="flex rounded-lg overflow-hidden border border-white/10">
              {SPEED_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setSimulationSpeed(opt.value)}
                  className={`px-3 py-1.5 text-[11px] font-medium transition-all
                    ${simulationSpeed === opt.value
                      ? `${opt.color} text-white shadow-inner`
                      : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                    }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Step button */}
            <button
              onClick={stepOnce}
              className="px-3 py-1.5 text-[11px] font-medium bg-white/5 border border-white/10 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-all"
              title="Advance 1 hour"
            >
              Step ⏭
            </button>

            {/* Reset */}
            <button
              onClick={resetSimulation}
              className="px-3 py-1.5 text-[11px] font-medium bg-white/5 border border-white/10 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-all"
              title="Reset simulation"
            >
              ↺ Reset
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="p-6 min-h-[calc(100vh-3.5rem)]">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppShell;
