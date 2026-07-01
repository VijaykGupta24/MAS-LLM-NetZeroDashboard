/**
 * Governance Engine — The central "LLM Governance Layer"
 *
 * This is the CORE NOVELTY of the platform:
 * 1. Receives all agent proposals each tick
 * 2. Detects conflicts between proposals
 * 3. Simulates future states for conflicting proposals
 * 4. Validates against net-zero constraints
 * 5. Produces a final governance decision with full explainability
 */

import { BuildingState } from '../engine/DigitalTwinState';
import {
  Agent,
  AgentProposal,
  GovernanceDecision,
  ControlAction,
} from '../agents/types';
import { detectConflicts, resolveConflict, GovernanceWeights, DEFAULT_WEIGHTS } from './ConflictResolver';
import { simulateScenario, generateBaselineScenario } from './FutureStateSimulator';
import { validateAllProposals, getNetZeroStatus } from './NetZeroEnforcer';
import { generateExplanation } from './ExplainabilityEngine';

let decisionCounter = 0;

export class GovernanceEngine {
  private weights: GovernanceWeights;
  private decisionHistory: GovernanceDecision[] = [];

  constructor(weights: GovernanceWeights = DEFAULT_WEIGHTS) {
    this.weights = weights;
  }

  /**
   * Main governance cycle: collect proposals → detect conflicts → resolve → validate → decide.
   */
  govern(state: BuildingState, agents: Agent[]): GovernanceDecision {
    decisionCounter++;

    // Step 1: Collect proposals from all enabled agents
    const allProposals: AgentProposal[] = [];
    for (const agent of agents) {
      if (!agent.enabled) continue;
      const proposals = agent.analyze(state);
      allProposals.push(...proposals);
    }

    // Step 2: Detect conflicts
    const conflicts = detectConflicts(allProposals);

    // Step 3: Resolve conflicts
    for (const conflict of conflicts) {
      const resolution = resolveConflict(conflict, this.weights);
      conflict.resolution = resolution;

      // Mark involved proposals
      for (const p of conflict.involvedProposals) {
        if (resolution.chosenAction.proposedValue === p.action.proposedValue &&
            resolution.chosenAction.target === p.action.target) {
          p.status = 'approved';
        } else if (resolution.method === 'compromise') {
          p.status = 'modified';
        } else {
          p.status = 'rejected';
        }
      }
    }

    // Step 4: Validate all non-conflicted proposals against net-zero
    const unconflicted = allProposals.filter(p => p.status === 'pending');
    const verdicts = validateAllProposals(unconflicted, state);

    for (const verdict of verdicts) {
      verdict.proposal.status = verdict.approved ? 'approved' : 'rejected';
    }

    // Step 5: Compile approved actions
    const approvedActions: ControlAction[] = [];
    const rejectedProposals: AgentProposal[] = [];

    // Add conflict resolutions
    for (const conflict of conflicts) {
      if (conflict.resolution) {
        approvedActions.push(conflict.resolution.chosenAction);
      }
    }

    // Add non-conflicted approved proposals
    for (const p of allProposals) {
      if (p.status === 'approved' && !conflicts.some(c =>
        c.involvedProposals.some(cp => cp.id === p.id)
      )) {
        approvedActions.push(p.action);
      } else if (p.status === 'rejected') {
        rejectedProposals.push(p);
      }
    }

    // Step 6: Run future-state simulation for approved actions (if any)
    const simulationResults = approvedActions.length > 0
      ? [
          simulateScenario(state, approvedActions, 'Approved Plan', 'Governance-approved action plan'),
          generateBaselineScenario(state),
        ]
      : undefined;

    // Step 7: Get net-zero compliance status
    const netZeroStatus = getNetZeroStatus(state);

    // Step 8: Build decision object
    const decision: GovernanceDecision = {
      id: `decision-${decisionCounter}`,
      timestamp: Date.now(),
      simulatedHour: state.simulatedHour,
      proposals: allProposals,
      conflicts,
      approvedActions,
      rejectedProposals,
      explanation: '', // Generated below
      netZeroStatus: {
        compliant: netZeroStatus.compliant,
        dailyUtilization: netZeroStatus.dailyUtilization,
        headroom: netZeroStatus.headroom,
      },
      simulationResults,
    };

    // Step 9: Generate explanation
    decision.explanation = generateExplanation(decision);

    // Store in history
    this.decisionHistory.push(decision);
    if (this.decisionHistory.length > 100) {
      this.decisionHistory.shift(); // Keep last 100 decisions
    }

    return decision;
  }

  /** Get the full decision history. */
  getHistory(): GovernanceDecision[] {
    return [...this.decisionHistory];
  }

  /** Get the last N decisions. */
  getLastDecisions(n: number): GovernanceDecision[] {
    return this.decisionHistory.slice(-n);
  }

  /** Update governance weights. */
  setWeights(weights: GovernanceWeights): void {
    this.weights = weights;
  }

  /** Get current governance weights. */
  getWeights(): GovernanceWeights {
    return { ...this.weights };
  }

  /** Get governance statistics. */
  getStats(): {
    totalDecisions: number;
    totalConflicts: number;
    totalProposals: number;
    totalApproved: number;
    totalRejected: number;
    conflictRate: number;
    approvalRate: number;
  } {
    let totalConflicts = 0;
    let totalProposals = 0;
    let totalApproved = 0;
    let totalRejected = 0;

    for (const d of this.decisionHistory) {
      totalConflicts += d.conflicts.length;
      totalProposals += d.proposals.length;
      totalApproved += d.approvedActions.length;
      totalRejected += d.rejectedProposals.length;
    }

    return {
      totalDecisions: this.decisionHistory.length,
      totalConflicts,
      totalProposals,
      totalApproved,
      totalRejected,
      conflictRate: totalProposals > 0 ? totalConflicts / this.decisionHistory.length : 0,
      approvalRate: totalProposals > 0 ? totalApproved / totalProposals : 1,
    };
  }

  /** Clear decision history. */
  clearHistory(): void {
    this.decisionHistory = [];
  }
}
