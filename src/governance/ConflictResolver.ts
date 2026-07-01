/**
 * Conflict Resolver — Detects and resolves conflicts between agent proposals.
 * Implements direct, resource, and temporal conflict detection.
 */

import { AgentProposal, AgentConflict, ConflictResolution } from '../agents/types';

let conflictCounter = 0;

/**
 * Detect conflicts among a set of proposals.
 */
export function detectConflicts(proposals: AgentProposal[]): AgentConflict[] {
  const conflicts: AgentConflict[] = [];

  // Group proposals by target + parameter
  const grouped = new Map<string, AgentProposal[]>();
  for (const p of proposals) {
    const key = `${p.action.target}::${p.action.parameter}`;
    const group = grouped.get(key) || [];
    group.push(p);
    grouped.set(key, group);
  }

  // Direct conflicts: same parameter, different values
  for (const [key, group] of grouped) {
    if (group.length > 1) {
      const values = new Set(group.map(p => String(p.action.proposedValue)));
      if (values.size > 1) {
        conflictCounter++;
        conflicts.push({
          id: `conflict-${conflictCounter}`,
          timestamp: Date.now(),
          type: 'direct',
          involvedProposals: group,
          description: `Direct conflict on ${key.replace('::', ' → ')}: ` +
                       group.map(p => `${p.agentName} wants ${p.action.proposedValue}`).join(' vs '),
        });
      }
    }
  }

  // Resource conflicts: combined energy impact exceeds available headroom
  const totalEnergyIncrease = proposals
    .filter(p => p.impact.energyDelta > 0)
    .reduce((sum, p) => sum + p.impact.energyDelta, 0);
  const totalEnergySaving = Math.abs(
    proposals
      .filter(p => p.impact.energyDelta < 0)
      .reduce((sum, p) => sum + p.impact.energyDelta, 0)
  );

  if (totalEnergyIncrease > totalEnergySaving * 1.5 && totalEnergyIncrease > 2) {
    const increasers = proposals.filter(p => p.impact.energyDelta > 0);
    const savers = proposals.filter(p => p.impact.energyDelta < 0);
    if (increasers.length > 0 && savers.length > 0) {
      conflictCounter++;
      conflicts.push({
        id: `conflict-${conflictCounter}`,
        timestamp: Date.now(),
        type: 'resource',
        involvedProposals: [...increasers, ...savers],
        description: `Resource conflict: proposals would increase energy by ${totalEnergyIncrease.toFixed(1)} kWh/hr ` +
                     `but only save ${totalEnergySaving.toFixed(1)} kWh/hr. Net increase exceeds threshold.`,
      });
    }
  }

  // Temporal conflicts: comfort improvement vs energy saving
  const comfortImprovers = proposals.filter(p => p.impact.comfortDelta < -0.3);
  const comfortDegraders = proposals.filter(p => p.impact.comfortDelta > 0.3);
  if (comfortImprovers.length > 0 && comfortDegraders.length > 0) {
    conflictCounter++;
    conflicts.push({
      id: `conflict-${conflictCounter}`,
      timestamp: Date.now(),
      type: 'temporal',
      involvedProposals: [...comfortImprovers, ...comfortDegraders],
      description: `Temporal conflict: ${comfortImprovers.map(p => p.agentName).join(', ')} want better comfort ` +
                   `while ${comfortDegraders.map(p => p.agentName).join(', ')} want energy savings at comfort cost.`,
    });
  }

  return conflicts;
}

/**
 * Governance weights for Pareto optimization.
 */
export interface GovernanceWeights {
  comfort: number;   // default 0.35
  energy: number;    // default 0.25
  carbon: number;    // default 0.30
  maintenance: number; // default 0.10
}

export const DEFAULT_WEIGHTS: GovernanceWeights = {
  comfort: 0.35,
  energy: 0.25,
  carbon: 0.30,
  maintenance: 0.10,
};

/**
 * Resolve a conflict using weighted Pareto optimization.
 */
export function resolveConflict(
  conflict: AgentConflict,
  weights: GovernanceWeights = DEFAULT_WEIGHTS
): ConflictResolution {
  const proposals = conflict.involvedProposals;

  // Score each proposal
  const scored = proposals.map(p => {
    const comfortScore = -p.impact.comfortDelta; // Lower delta = better (moves toward 0)
    const energyScore = -p.impact.energyDelta;   // Negative delta = saves energy = good
    const carbonScore = -p.impact.carbonDelta;   // Negative delta = saves carbon = good
    const maintenanceScore = p.agentId === 'predictive-maintenance' ? p.confidence : 0.5;

    const totalScore =
      weights.comfort * normalizeScore(comfortScore, -2, 2) +
      weights.energy * normalizeScore(energyScore, -5, 5) +
      weights.carbon * normalizeScore(carbonScore, -2, 2) +
      weights.maintenance * maintenanceScore;

    return { proposal: p, score: totalScore };
  });

  // Sort by score descending
  scored.sort((a, b) => b.score - a.score);
  const winner = scored[0];
  const loser = scored[scored.length - 1];

  // For direct conflicts on numeric parameters, try compromise
  if (conflict.type === 'direct') {
    const numericValues = proposals
      .map(p => Number(p.action.proposedValue))
      .filter(v => !isNaN(v));

    if (numericValues.length === proposals.length && numericValues.length >= 2) {
      // Weighted average based on scores
      const totalScore = scored.reduce((s, x) => s + Math.max(0.1, x.score), 0);
      const weightedValue = scored.reduce(
        (s, x) => s + Number(x.proposal.action.proposedValue) * (Math.max(0.1, x.score) / totalScore),
        0
      );
      const compromiseValue = Math.round(weightedValue * 10) / 10;

      return {
        method: 'compromise',
        chosenAction: {
          ...winner.proposal.action,
          proposedValue: compromiseValue,
        },
        explanation: `Compromised between ${proposals.map(p => `${p.agentName} (${p.action.proposedValue})`).join(' and ')}. ` +
                     `Weighted average: ${compromiseValue} balances comfort (${(weights.comfort * 100).toFixed(0)}%), ` +
                     `energy (${(weights.energy * 100).toFixed(0)}%), and carbon (${(weights.carbon * 100).toFixed(0)}%) priorities.`,
        tradeoffs: [
          `Comfort: ${winner.proposal.agentName}'s ideal was ${winner.proposal.action.proposedValue} (${compromiseValue} is a ${Math.abs(Number(winner.proposal.action.proposedValue) - compromiseValue).toFixed(1)}° compromise)`,
          `Energy: ${loser.proposal.impact.energyDelta > 0 ? 'Higher' : 'Lower'} consumption than ${loser.proposal.agentName} wanted`,
        ],
        counterfactual: `If ${loser.proposal.agentName}'s proposal (${loser.proposal.action.proposedValue}) was chosen instead, ` +
                        `comfort would ${loser.proposal.impact.comfortDelta > 0 ? 'decrease' : 'improve'} by ${Math.abs(loser.proposal.impact.comfortDelta).toFixed(2)} PMV.`,
      };
    }
  }

  // Default: priority override — choose highest-scored proposal
  return {
    method: 'priority_override',
    chosenAction: winner.proposal.action,
    explanation: `${winner.proposal.agentName}'s proposal selected (score: ${winner.score.toFixed(3)}) over ` +
                 `${proposals.filter(p => p.id !== winner.proposal.id).map(p => p.agentName).join(', ')}. ` +
                 `Reason: ${winner.proposal.reason.substring(0, 100)}...`,
    tradeoffs: scored.slice(1).map(s =>
      `Rejected ${s.proposal.agentName}: ${s.proposal.reason.substring(0, 80)}...`
    ),
    counterfactual: `If ${loser.proposal.agentName}'s proposal was chosen, ` +
                    `energy impact would be ${loser.proposal.impact.energyDelta > 0 ? '+' : ''}${loser.proposal.impact.energyDelta.toFixed(2)} kWh/hr.`,
  };
}

/** Normalize a value to 0-1 range */
function normalizeScore(value: number, min: number, max: number): number {
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}
