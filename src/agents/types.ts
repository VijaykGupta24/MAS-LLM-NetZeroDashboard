/**
 * Agent Types — Shared type definitions for the Multi-Agent System.
 */

import { BuildingState } from '../engine/DigitalTwinState';

/** A control action that an agent proposes */
export interface ControlAction {
  /** Which parameter to change */
  parameter: string;
  /** Current value */
  currentValue: number | string;
  /** Proposed new value */
  proposedValue: number | string;
  /** Target zone (or 'building' for global actions) */
  target: string;
}

/** An agent's proposal for a building control action */
export interface AgentProposal {
  id: string;
  agentId: string;
  agentName: string;
  agentIcon: string;
  timestamp: number;
  action: ControlAction;
  reason: string;
  confidence: number;           // 0-1
  priority: 'critical' | 'high' | 'medium' | 'low';
  impact: {
    energyDelta: number;        // kWh/hr change (negative = saves energy)
    carbonDelta: number;        // kgCO₂/hr change (negative = saves carbon)
    comfortDelta: number;       // PMV change
    costDelta: number;          // ₹/hr change (negative = saves money)
  };
  constraints: string[];
  status: 'pending' | 'approved' | 'rejected' | 'conflicted' | 'modified';
}

/** A conflict between two or more agent proposals */
export interface AgentConflict {
  id: string;
  timestamp: number;
  type: 'direct' | 'resource' | 'temporal';
  involvedProposals: AgentProposal[];
  description: string;
  resolution?: ConflictResolution;
}

/** How a conflict was resolved */
export interface ConflictResolution {
  method: 'pareto_optimal' | 'priority_override' | 'compromise' | 'veto';
  chosenAction: ControlAction;
  explanation: string;
  tradeoffs: string[];
  counterfactual: string;
}

/** A governance decision (the final output) */
export interface GovernanceDecision {
  id: string;
  timestamp: number;
  simulatedHour: number;
  proposals: AgentProposal[];
  conflicts: AgentConflict[];
  approvedActions: ControlAction[];
  rejectedProposals: AgentProposal[];
  explanation: string;
  netZeroStatus: {
    compliant: boolean;
    dailyUtilization: number;
    headroom: number;
  };
  simulationResults?: SimulationScenario[];
}

/** A simulated future scenario */
export interface SimulationScenario {
  id: string;
  name: string;
  description: string;
  actions: ControlAction[];
  predictions: Array<{
    hour: number;
    temperature: number;
    energy: number;
    carbon: number;
    comfort: number;
  }>;
  score: number;               // 0-1 composite score
  metrics: {
    avgComfort: number;
    totalEnergy: number;       // kWh
    totalCarbon: number;       // kgCO₂
    netZeroCompliant: boolean;
  };
}

/** Base interface for all agents */
export interface Agent {
  id: string;
  name: string;
  icon: string;
  description: string;
  enabled: boolean;
  /** Analyze current state and produce proposals */
  analyze(state: BuildingState): AgentProposal[];
  /** Get agent's current status summary */
  getStatus(state: BuildingState): AgentStatus;
}

export interface AgentStatus {
  agentId: string;
  agentName: string;
  health: 'nominal' | 'warning' | 'alert';
  summary: string;
  metric: { label: string; value: string; unit: string };
  lastAction: string;
  proposalCount: number;
  acceptedCount: number;
  rejectedCount: number;
}

let proposalCounter = 0;
export function generateProposalId(): string {
  return `proposal-${++proposalCounter}-${Date.now()}`;
}
