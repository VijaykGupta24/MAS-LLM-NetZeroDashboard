/**
 * Explainability Engine — Generates human-readable explanations
 * for every governance decision, including counterfactuals.
 */

import { GovernanceDecision, AgentConflict } from '../agents/types';

/**
 * Generate a comprehensive explanation for a governance decision.
 */
export function generateExplanation(decision: GovernanceDecision): string {
  const parts: string[] = [];

  // Opening summary
  const hour = decision.simulatedHour;
  const hourStr = `${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`;
  parts.push(`At ${hourStr}, ${decision.proposals.length} agent proposal(s) were evaluated.`);

  // Describe each proposal briefly
  if (decision.proposals.length > 0) {
    parts.push('');
    parts.push('📋 Proposals received:');
    for (const p of decision.proposals) {
      const status = p.status === 'approved' ? '✅' :
                     p.status === 'rejected' ? '❌' :
                     p.status === 'modified' ? '🔄' : '⏳';
      parts.push(`  ${status} ${p.agentIcon} ${p.agentName}: ${p.reason.substring(0, 120)}${p.reason.length > 120 ? '...' : ''}`);
    }
  }

  // Describe conflicts
  if (decision.conflicts.length > 0) {
    parts.push('');
    parts.push(`⚡ ${decision.conflicts.length} conflict(s) detected:`);
    for (const c of decision.conflicts) {
      parts.push(`  • ${c.type.toUpperCase()}: ${c.description}`);
      if (c.resolution) {
        parts.push(`    → Resolution (${c.resolution.method}): ${c.resolution.explanation}`);
        if (c.resolution.counterfactual) {
          parts.push(`    → Counterfactual: ${c.resolution.counterfactual}`);
        }
      }
    }
  }

  // Approved actions
  if (decision.approvedActions.length > 0) {
    parts.push('');
    parts.push('✅ Approved actions:');
    for (const a of decision.approvedActions) {
      parts.push(`  • ${a.target} → ${a.parameter}: ${a.currentValue} → ${a.proposedValue}`);
    }
  }

  // Rejected proposals
  if (decision.rejectedProposals.length > 0) {
    parts.push('');
    parts.push('❌ Rejected proposals:');
    for (const p of decision.rejectedProposals) {
      parts.push(`  • ${p.agentIcon} ${p.agentName}: ${p.reason.substring(0, 80)}...`);
    }
  }

  // Net-zero status
  parts.push('');
  const nz = decision.netZeroStatus;
  const nzIcon = nz.compliant ? '🌱' : '⛔';
  parts.push(`${nzIcon} Net-Zero Status: ${nz.compliant ? 'COMPLIANT' : 'NON-COMPLIANT'} ` +
             `(${(nz.dailyUtilization * 100).toFixed(0)}% budget used, ${nz.headroom.toFixed(1)} kgCO₂ remaining)`);

  return parts.join('\n');
}

/**
 * Generate a short summary for the decision feed.
 */
export function generateShortSummary(decision: GovernanceDecision): string {
  const conflictStr = decision.conflicts.length > 0
    ? `${decision.conflicts.length} conflict(s) resolved. `
    : '';
  const actionStr = decision.approvedActions.length > 0
    ? `${decision.approvedActions.length} action(s) approved.`
    : 'No actions needed.';
  const nzStr = decision.netZeroStatus.compliant ? '' : ' ⚠️ Net-zero at risk!';

  return `${conflictStr}${actionStr}${nzStr}`;
}

/**
 * Generate a conflict explanation card.
 */
export function generateConflictExplanation(conflict: AgentConflict): {
  title: string;
  agents: string[];
  description: string;
  resolution: string;
  tradeoffs: string[];
  counterfactual: string;
} {
  return {
    title: `${conflict.type.charAt(0).toUpperCase() + conflict.type.slice(1)} Conflict`,
    agents: conflict.involvedProposals.map(p => `${p.agentIcon} ${p.agentName}`),
    description: conflict.description,
    resolution: conflict.resolution?.explanation ?? 'Pending resolution...',
    tradeoffs: conflict.resolution?.tradeoffs ?? [],
    counterfactual: conflict.resolution?.counterfactual ?? '',
  };
}

/**
 * Generate a decision trail entry for audit log.
 */
export function generateAuditEntry(decision: GovernanceDecision): {
  timestamp: number;
  hour: string;
  summary: string;
  proposalCount: number;
  conflictCount: number;
  approvedCount: number;
  rejectedCount: number;
  netZeroCompliant: boolean;
  carbonUtilization: number;
} {
  const hour = decision.simulatedHour;
  return {
    timestamp: decision.timestamp,
    hour: `${Math.floor(hour)}:${String(Math.round((hour % 1) * 60)).padStart(2, '0')}`,
    summary: generateShortSummary(decision),
    proposalCount: decision.proposals.length,
    conflictCount: decision.conflicts.length,
    approvedCount: decision.approvedActions.length,
    rejectedCount: decision.rejectedProposals.length,
    netZeroCompliant: decision.netZeroStatus.compliant,
    carbonUtilization: decision.netZeroStatus.dailyUtilization,
  };
}
