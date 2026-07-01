/**
 * Carbon Tracking Agent
 * Maintains carbon budget, tracks grid intensity, and proposes load shifting.
 */

import { BuildingState } from '../engine/DigitalTwinState';
import { Agent, AgentProposal, AgentStatus, generateProposalId } from './types';
import { findLowCarbonWindows } from '../utils/carbonModel';

export class CarbonTrackingAgent implements Agent {
  id = 'carbon-tracking';
  name = 'Carbon Tracker';
  icon = '🌱';
  description = 'Monitors real-time carbon emissions against net-zero targets. Proposes load-shifting to low-carbon periods.';
  enabled = true;

  private acceptedCount = 0;
  private rejectedCount = 0;
  private lastAction = 'Initializing...';
  private proposalCount = 0;

  analyze(state: BuildingState): AgentProposal[] {
    const proposals: AgentProposal[] = [];
    const hour = state.simulatedHour;

    // Check if daily carbon budget is at risk
    const hoursRemaining = Math.max(1, 24 - hour);
    const avgHourlyEmissions = hour > 0 ? state.carbon.dailyEmissions / hour : 0;
    const projectedDailyEmissions = state.carbon.dailyEmissions + avgHourlyEmissions * hoursRemaining;
    const budgetUtilization = projectedDailyEmissions / state.carbon.dailyBudget;

    // Strategy 1: Alert when carbon budget at risk (>80% utilized with hours remaining)
    if (budgetUtilization > 0.8 && hoursRemaining > 4) {
      const lowWindows = findLowCarbonWindows(Math.floor(hour), 2, 8);
      const bestWindow = lowWindows[0];

      if (bestWindow && bestWindow.avgIntensity < state.carbon.currentIntensity * 0.7) {
        this.proposalCount++;
        proposals.push({
          id: generateProposalId(),
          agentId: this.id,
          agentName: this.name,
          agentIcon: this.icon,
          timestamp: Date.now(),
          action: {
            parameter: 'load_shift_window',
            currentValue: Math.floor(hour),
            proposedValue: bestWindow.startHour,
            target: 'building',
          },
          reason: `Carbon budget at ${(budgetUtilization * 100).toFixed(0)}% with ${hoursRemaining.toFixed(0)}h remaining. ` +
                  `Grid intensity will drop to ${bestWindow.avgIntensity} gCO₂/kWh at ${bestWindow.startHour}:00 ` +
                  `(currently ${state.carbon.currentIntensity} gCO₂/kWh). Shift deferrable loads.`,
          confidence: 0.85,
          priority: budgetUtilization > 1.0 ? 'critical' : 'high',
          impact: {
            energyDelta: 0,
            carbonDelta: -(avgHourlyEmissions * 0.3 * 2), // Estimated savings from shifting
            comfortDelta: 0,
            costDelta: 0,
          },
          constraints: ['Non-critical loads only', 'Must complete within shifted window'],
          status: 'pending',
        });
      }
    }

    // Strategy 2: Recommend reduced operations during high-carbon hours
    if (state.carbon.currentIntensity > 800 && state.energy.gridImport > 3000) {
      this.proposalCount++;
      proposals.push({
        id: generateProposalId(),
        agentId: this.id,
        agentName: this.name,
        agentIcon: this.icon,
        timestamp: Date.now(),
        action: {
          parameter: 'setpoint_temperature',
          currentValue: 24,
          proposedValue: 26,
          target: 'building',
        },
        reason: `Grid carbon intensity is very high (${state.carbon.currentIntensity} gCO₂/kWh). ` +
                `Reducing cooling load by relaxing setpoints saves ~${(state.energy.hvacDemand * 0.2 * state.carbon.currentIntensity / 1000000).toFixed(2)} kgCO₂/hr. ` +
                `Net-zero compliance requires immediate action.`,
        confidence: 0.75,
        priority: state.carbon.dailyUtilization > 0.9 ? 'critical' : 'high',
        impact: {
          energyDelta: -(state.energy.hvacDemand * 0.2 / 1000),
          carbonDelta: -(state.energy.hvacDemand * 0.2 * state.carbon.currentIntensity / 1000000),
          comfortDelta: 0.5, // Some comfort compromise
          costDelta: -(state.energy.hvacDemand * 0.2 / 1000 * 8),
        },
        constraints: ['Net-zero compliance mandatory', 'Comfort may be slightly affected'],
        status: 'pending',
      });
    }

    // Strategy 3: Prioritize solar self-consumption
    if (state.solar.panelOutput > 0 && state.energy.batteryCharge < 80 && state.solar.panelOutput > state.energy.currentDemand) {
      this.proposalCount++;
      proposals.push({
        id: generateProposalId(),
        agentId: this.id,
        agentName: this.name,
        agentIcon: this.icon,
        timestamp: Date.now(),
        action: {
          parameter: 'battery_charge_priority',
          currentValue: 'normal',
          proposedValue: 'high',
          target: 'building',
        },
        reason: `Solar surplus of ${((state.solar.panelOutput - state.energy.currentDemand) / 1000).toFixed(1)} kW available. ` +
                `Battery at ${state.energy.batteryCharge.toFixed(0)}%. Charge for evening peak carbon hours.`,
        confidence: 0.9,
        priority: 'medium',
        impact: {
          energyDelta: 0,
          carbonDelta: -(state.solar.panelOutput * 0.3 * 800 / 1000000), // Evening offset estimate
          comfortDelta: 0,
          costDelta: 0,
        },
        constraints: ['Only when solar excess exists'],
        status: 'pending',
      });
    }

    if (proposals.length === 0) {
      this.lastAction = `Carbon on track: ${state.carbon.dailyEmissions.toFixed(1)} / ${state.carbon.dailyBudget} kgCO₂ (${(state.carbon.dailyUtilization * 100).toFixed(0)}%) ✓`;
    } else {
      this.lastAction = `${proposals.length} carbon-reduction proposals (budget at ${(budgetUtilization * 100).toFixed(0)}%)`;
    }

    return proposals;
  }

  getStatus(state: BuildingState): AgentStatus {
    const health = state.carbon.dailyUtilization > 0.95 ? 'alert' as const :
                   state.carbon.dailyUtilization > 0.7 ? 'warning' as const : 'nominal' as const;

    return {
      agentId: this.id,
      agentName: this.name,
      health,
      summary: `${state.carbon.dailyEmissions.toFixed(1)} / ${state.carbon.dailyBudget} kgCO₂ today (${(state.carbon.dailyUtilization * 100).toFixed(0)}%)`,
      metric: { label: 'CO₂ Budget', value: `${(state.carbon.dailyUtilization * 100).toFixed(0)}`, unit: '%' },
      lastAction: this.lastAction,
      proposalCount: this.proposalCount,
      acceptedCount: this.acceptedCount,
      rejectedCount: this.rejectedCount,
    };
  }

  recordResult(accepted: boolean): void {
    if (accepted) this.acceptedCount++;
    else this.rejectedCount++;
  }
}
