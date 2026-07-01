/**
 * Digital Twin Context — Global React context for the entire platform.
 * Manages the simulation loop, agents, governance, and state distribution.
 */

import React, { createContext, useContext, useRef, useCallback, useEffect, useState } from 'react';
import { BuildingState, createInitialState } from '../engine/DigitalTwinState';
import { StateHistory } from '../engine/StateHistory';
import { advanceState } from '../engine/SensorSimulator';
import { Agent, GovernanceDecision } from '../agents/types';
import { ThermalComfortAgent } from '../agents/ThermalComfortAgent';
import { EnergyOptimizationAgent } from '../agents/EnergyOptimizationAgent';
import { CarbonTrackingAgent } from '../agents/CarbonTrackingAgent';
import { PredictiveMaintenanceAgent } from '../agents/PredictiveMaintenanceAgent';
import { OccupancyIntelligenceAgent } from '../agents/OccupancyIntelligenceAgent';
import { GovernanceEngine } from '../governance/GovernanceEngine';

export type SimulationSpeed = 'paused' | '1x' | '10x' | '50x';

interface DigitalTwinContextValue {
  // State
  buildingState: BuildingState;
  stateHistory: StateHistory;
  
  // Agents
  agents: Agent[];
  toggleAgent: (agentId: string) => void;
  
  // Governance
  governanceEngine: GovernanceEngine;
  lastDecision: GovernanceDecision | null;
  decisions: GovernanceDecision[];
  
  // Simulation controls
  simulationSpeed: SimulationSpeed;
  setSimulationSpeed: (speed: SimulationSpeed) => void;
  isRunning: boolean;
  tickCount: number;
  
  // Manual actions
  stepOnce: () => void;
  resetSimulation: () => void;
}

const DigitalTwinContext = createContext<DigitalTwinContextValue | null>(null);

export function useDigitalTwin(): DigitalTwinContextValue {
  const ctx = useContext(DigitalTwinContext);
  if (!ctx) throw new Error('useDigitalTwin must be used within DigitalTwinProvider');
  return ctx;
}

export function DigitalTwinProvider({ children }: { children: React.ReactNode }) {
  // Core state
  const [buildingState, setBuildingState] = useState<BuildingState>(createInitialState);
  const [simulationSpeed, setSimulationSpeed] = useState<SimulationSpeed>('paused');
  const [tickCount, setTickCount] = useState(0);
  const [lastDecision, setLastDecision] = useState<GovernanceDecision | null>(null);
  const [decisions, setDecisions] = useState<GovernanceDecision[]>([]);

  // Refs for mutable objects (don't trigger re-renders on their own)
  const stateHistoryRef = useRef(new StateHistory());
  const governanceRef = useRef(new GovernanceEngine());
  const buildingStateRef = useRef(buildingState);

  // Agents
  const [agents] = useState<Agent[]>([
    new ThermalComfortAgent(),
    new EnergyOptimizationAgent(),
    new CarbonTrackingAgent(),
    new PredictiveMaintenanceAgent(),
    new OccupancyIntelligenceAgent(),
  ]);

  // Keep ref in sync
  useEffect(() => {
    buildingStateRef.current = buildingState;
  }, [buildingState]);

  const toggleAgent = useCallback((agentId: string) => {
    const agent = agents.find(a => a.id === agentId);
    if (agent) {
      agent.enabled = !agent.enabled;
    }
  }, [agents]);

  // Single simulation step
  const stepOnce = useCallback(() => {
    const currentState = buildingStateRef.current;
    
    // 1. Advance building physics
    const newState = advanceState(currentState, 1); // 1 simulated hour
    
    // 2. Store in history
    stateHistoryRef.current.push(newState);
    
    // 3. Run governance
    const decision = governanceRef.current.govern(newState, agents);
    
    // 4. Update state
    setBuildingState(newState);
    setLastDecision(decision);
    setDecisions(prev => [...prev.slice(-49), decision]); // Keep last 50
    setTickCount(prev => prev + 1);
  }, [agents]);

  // Simulation loop
  useEffect(() => {
    if (simulationSpeed === 'paused') return;

    const intervalMs = simulationSpeed === '1x' ? 2000 :
                       simulationSpeed === '10x' ? 500 :
                       100; // 50x

    const interval = setInterval(() => {
      stepOnce();
    }, intervalMs);

    return () => clearInterval(interval);
  }, [simulationSpeed, stepOnce]);

  const resetSimulation = useCallback(() => {
    setBuildingState(createInitialState());
    stateHistoryRef.current.clear();
    governanceRef.current.clearHistory();
    setLastDecision(null);
    setDecisions([]);
    setTickCount(0);
    setSimulationSpeed('paused');
  }, []);

  const value: DigitalTwinContextValue = {
    buildingState,
    stateHistory: stateHistoryRef.current,
    agents,
    toggleAgent,
    governanceEngine: governanceRef.current,
    lastDecision,
    decisions,
    simulationSpeed,
    setSimulationSpeed,
    isRunning: simulationSpeed !== 'paused',
    tickCount,
    stepOnce,
    resetSimulation,
  };

  return (
    <DigitalTwinContext.Provider value={value}>
      {children}
    </DigitalTwinContext.Provider>
  );
}
