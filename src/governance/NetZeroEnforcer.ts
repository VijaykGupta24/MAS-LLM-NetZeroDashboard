/**
 * Net-Zero Enforcer — Validates actions against carbon budget.
 * Can VETO proposals that would breach net-zero targets.
 */

import { AgentProposal } from '../agents/types';
import { BuildingState } from '../engine/DigitalTwinState';
import { wouldBreachBudget, DEFAULT_CARBON_BUDGET } from '../utils/carbonModel';

export interface NetZeroVerdict {
  approved: boolean;
  proposal: AgentProposal;
  reason: string;
  projectedUtilization: number;
  headroom: number;
  severity: 'ok' | 'caution' | 'warning' | 'veto';
}

/**
 * Validate a single proposal against the net-zero carbon budget.
 */
export function validateProposal(
  proposal: AgentProposal,
  state: BuildingState
): NetZeroVerdict {
  const hour = Math.floor(state.simulatedHour);

  // Estimate energy impact of this proposal
  const energyDelta = proposal.impact.energyDelta; // kWh/hr

  if (energyDelta <= 0) {
    // Proposal saves energy → always approved from carbon perspective
    return {
      approved: true,
      proposal,
      reason: `Approved: proposal saves ${Math.abs(energyDelta).toFixed(2)} kWh/hr (reduces carbon).`,
      projectedUtilization: state.carbon.dailyUtilization,
      headroom: state.carbon.dailyRemaining,
      severity: 'ok',
    };
  }

  // Check if the additional energy would breach the budget
  const breach = wouldBreachBudget(
    state.carbon.dailyEmissions,
    energyDelta, // Additional hourly energy
    hour,
    DEFAULT_CARBON_BUDGET
  );

  if (breach.breaches) {
    return {
      approved: false,
      proposal,
      reason: `VETOED: Adding ${energyDelta.toFixed(2)} kWh would push daily carbon to ` +
              `${(breach.projectedUtilization * 100).toFixed(0)}% of budget. ` +
              `Carbon headroom: ${breach.headroom.toFixed(1)} kgCO₂. Net-zero compliance requires rejection.`,
      projectedUtilization: breach.projectedUtilization,
      headroom: breach.headroom,
      severity: 'veto',
    };
  }

  if (breach.projectedUtilization > 0.9) {
    return {
      approved: true,
      proposal,
      reason: `Approved with WARNING: budget at ${(breach.projectedUtilization * 100).toFixed(0)}%. ` +
              `Only ${breach.headroom.toFixed(1)} kgCO₂ headroom remaining. Consider deferring non-critical loads.`,
      projectedUtilization: breach.projectedUtilization,
      headroom: breach.headroom,
      severity: 'warning',
    };
  }

  if (breach.projectedUtilization > 0.7) {
    return {
      approved: true,
      proposal,
      reason: `Approved with caution: budget at ${(breach.projectedUtilization * 100).toFixed(0)}%.`,
      projectedUtilization: breach.projectedUtilization,
      headroom: breach.headroom,
      severity: 'caution',
    };
  }

  return {
    approved: true,
    proposal,
    reason: `Approved: within carbon budget (${(breach.projectedUtilization * 100).toFixed(0)}% utilized).`,
    projectedUtilization: breach.projectedUtilization,
    headroom: breach.headroom,
    severity: 'ok',
  };
}

/**
 * Validate all proposals and return verdicts.
 */
export function validateAllProposals(
  proposals: AgentProposal[],
  state: BuildingState
): NetZeroVerdict[] {
  return proposals.map(p => validateProposal(p, state));
}

/**
 * Get current net-zero compliance status.
 */
export function getNetZeroStatus(state: BuildingState): {
  compliant: boolean;
  dailyUtilization: number;
  headroom: number;
  riskLevel: 'safe' | 'caution' | 'at_risk' | 'breached';
  message: string;
} {
  const utilization = state.carbon.dailyUtilization;
  const headroom = state.carbon.dailyRemaining;

  let riskLevel: 'safe' | 'caution' | 'at_risk' | 'breached';
  let message: string;

  if (utilization > 1.0) {
    riskLevel = 'breached';
    message = `⛔ Daily carbon budget EXCEEDED by ${((utilization - 1) * 100).toFixed(0)}%. Immediate load reduction required.`;
  } else if (utilization > 0.9) {
    riskLevel = 'at_risk';
    message = `⚠️ Carbon budget critically low: ${headroom.toFixed(1)} kgCO₂ remaining. Restricting new energy-increasing actions.`;
  } else if (utilization > 0.7) {
    riskLevel = 'caution';
    message = `🟡 Carbon budget at ${(utilization * 100).toFixed(0)}%. Monitor closely during remaining hours.`;
  } else {
    riskLevel = 'safe';
    message = `✅ Carbon budget healthy: ${(utilization * 100).toFixed(0)}% utilized, ${headroom.toFixed(1)} kgCO₂ headroom.`;
  }

  return {
    compliant: utilization <= 1.0,
    dailyUtilization: utilization,
    headroom,
    riskLevel,
    message,
  };
}
