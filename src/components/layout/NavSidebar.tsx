/**
 * NavSidebar — Main navigation sidebar with route links and status indicators.
 */

import React from 'react';
import { useDigitalTwin } from '../../context/DigitalTwinContext';

interface NavItem {
  id: string;
  label: string;
  icon: string;
  path: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊', path: '/' },
  { id: 'twin', label: 'Digital Twin', icon: '🪞', path: '/twin' },
  { id: 'agents', label: 'AI Agents', icon: '🤖', path: '/agents' },
  { id: 'governance', label: 'Governance', icon: '🧠', path: '/governance' },
  { id: 'simulation', label: 'Simulation', icon: '🔮', path: '/simulation' },
  { id: 'analyzer', label: 'EE Analyzer', icon: '🏗️', path: '/analyzer' },
];

interface NavSidebarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  collapsed: boolean;
  onToggle: () => void;
}

const NavSidebar: React.FC<NavSidebarProps> = ({ currentPath, onNavigate, collapsed, onToggle }) => {
  const { buildingState, isRunning, lastDecision } = useDigitalTwin();

  const hasConflicts = lastDecision && lastDecision.conflicts.length > 0;
  const carbonRisk = buildingState.carbon.dailyUtilization > 0.9;

  return (
    <nav
      className={`fixed left-0 top-0 h-full z-40 flex flex-col transition-all duration-300 ease-in-out
        ${collapsed ? 'w-[72px]' : 'w-[240px]'}
        bg-gradient-to-b from-[#0f1729] to-[#1a1f3a] border-r border-white/5`}
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-white/10 flex-shrink-0">
        <button
          onClick={onToggle}
          className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40 transition-shadow flex-shrink-0"
        >
          DT
        </button>
        {!collapsed && (
          <div className="overflow-hidden">
            <h1 className="text-white font-bold text-sm tracking-wide truncate">NZEB Digital Twin</h1>
            <p className="text-[10px] text-cyan-400/80 font-medium">MNIT Jaipur</p>
          </div>
        )}
      </div>

      {/* Status Indicators */}
      <div className={`px-3 py-3 border-b border-white/5 flex-shrink-0 ${collapsed ? 'px-2' : ''}`}>
        <div className={`flex items-center gap-2 ${collapsed ? 'justify-center' : ''}`}>
          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'}`} />
          {!collapsed && (
            <span className="text-[11px] text-gray-400 font-medium">
              {isRunning ? 'Simulation Running' : 'Paused'}
            </span>
          )}
        </div>
        {!collapsed && (
          <>
            {hasConflicts && (
              <div className="flex items-center gap-2 mt-1.5">
                <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse flex-shrink-0" />
                <span className="text-[11px] text-amber-400 font-medium">Conflict Detected</span>
              </div>
            )}
            {carbonRisk && (
              <div className="flex items-center gap-2 mt-1.5">
                <div className="w-2 h-2 rounded-full bg-red-400 animate-pulse flex-shrink-0" />
                <span className="text-[11px] text-red-400 font-medium">Carbon Budget Alert</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Navigation Items */}
      <div className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(item => {
          const isActive = currentPath === item.path;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.path)}
              className={`w-full flex items-center gap-3 rounded-xl transition-all duration-200 group
                ${collapsed ? 'justify-center px-0 py-3' : 'px-3 py-2.5'}
                ${isActive
                  ? 'bg-gradient-to-r from-cyan-500/15 to-blue-500/10 text-cyan-400 shadow-lg shadow-cyan-500/5'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              title={collapsed ? item.label : undefined}
            >
              <span className={`text-lg flex-shrink-0 ${isActive ? 'scale-110' : 'group-hover:scale-110'} transition-transform`}>
                {item.icon}
              </span>
              {!collapsed && (
                <span className={`text-[13px] font-medium truncate ${isActive ? 'text-cyan-300' : ''}`}>
                  {item.label}
                </span>
              )}
              {isActive && !collapsed && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-cyan-400" />
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom — Simulation Time */}
      <div className={`border-t border-white/5 p-3 flex-shrink-0 ${collapsed ? 'px-2' : ''}`}>
        {!collapsed ? (
          <div className="bg-white/5 rounded-lg p-3">
            <div className="text-[10px] text-gray-500 uppercase tracking-wider font-medium mb-1">Simulation Time</div>
            <div className="text-white font-mono text-sm font-bold">
              Day {buildingState.simulatedDay} — {String(Math.floor(buildingState.simulatedHour)).padStart(2, '0')}:{String(Math.round((buildingState.simulatedHour % 1) * 60)).padStart(2, '0')}
            </div>
            <div className="text-[10px] text-gray-500 mt-1">
              {buildingState.weather.temperature}°C {buildingState.weather.condition.replace('_', ' ')}
            </div>
          </div>
        ) : (
          <div className="text-center">
            <div className="text-white font-mono text-[11px] font-bold">
              {String(Math.floor(buildingState.simulatedHour)).padStart(2, '0')}:{String(Math.round((buildingState.simulatedHour % 1) * 60)).padStart(2, '0')}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};

export default NavSidebar;
