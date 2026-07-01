/**
 * Predictive Maintenance Agent
 * Monitors HVAC efficiency degradation and proposes maintenance schedules.
 */

import { BuildingState } from '../engine/DigitalTwinState';
import { Agent, AgentProposal, AgentStatus, generateProposalId } from './types';

const MAINTENANCE_INTERVAL_HOURS = 500; // Maintenance recommended every 500 runtime hours
const EFFICIENCY_WARNING = 0.85;
const EFFICIENCY_CRITICAL = 0.75;

export class PredictiveMaintenanceAgent implements Agent {
  id = 'predictive-maintenance';
  name = 'Predictive Maintenance';
  icon = '🔧';
  description = 'Monitors HVAC system health, detects efficiency degradation, and recommends maintenance to prevent failures.';
  enabled = true;

  private acceptedCount = 0;
  private rejectedCount = 0;
  private lastAction = 'Initializing...';
  private proposalCount = 0;

  analyze(state: BuildingState): AgentProposal[] {
    const proposals: AgentProposal[] = [];
    const { hvac } = state;

    // Check runtime hours since last maintenance
    const hoursSinceMaintenance = hvac.runtimeHours - hvac.lastMaintenanceHours;
    const maintenanceOverdue = hoursSinceMaintenance > MAINTENANCE_INTERVAL_HOURS;

    // Strategy 1: Efficiency degradation alert
    if (hvac.efficiency < EFFICIENCY_WARNING) {
      const efficiencyLoss = (1 - hvac.efficiency) * 100;
      const energyWaste = state.energy.hvacDemand * (1 - hvac.efficiency) / 1000; // kWh/hr wasted

      this.proposalCount++;
      proposals.push({
        id: generateProposalId(),
        agentId: this.id,
        agentName: this.name,
        agentIcon: this.icon,
        timestamp: Date.now(),
        action: {
          parameter: 'maintenance_schedule',
          currentValue: 'none',
          proposedValue: hvac.efficiency < EFFICIENCY_CRITICAL ? 'urgent' : 'scheduled',
          target: 'building',
        },
        reason: `HVAC efficiency at ${(hvac.efficiency * 100).toFixed(1)}% (${efficiencyLoss.toFixed(1)}% degradation). ` +
                `Wasting ~${energyWaste.toFixed(1)} kWh/hr. ` +
                `${hoursSinceMaintenance.toFixed(0)} runtime hours since last maintenance ` +
                `(recommended interval: ${MAINTENANCE_INTERVAL_HOURS}h).`,
        confidence: 0.9,
        priority: hvac.efficiency < EFFICIENCY_CRITICAL ? 'critical' : 'high',
        impact: {
          energyDelta: -energyWaste * 0.8, // Maintenance restores ~80% of lost efficiency
          carbonDelta: -(energyWaste * 0.8 * state.carbon.currentIntensity / 1000),
          comfortDelta: 0,
          costDelta: -(energyWaste * 0.8 * 8) + 500 / 24, // Energy savings minus amortized maintenance cost
        },
        constraints: ['Schedule during unoccupied hours', 'Requires technician availability'],
        status: 'pending',
      });
    }

    // Strategy 2: Proactive maintenance scheduling
    if (maintenanceOverdue && hvac.efficiency >= EFFICIENCY_WARNING) {
      this.proposalCount++;
      proposals.push({
        id: generateProposalId(),
        agentId: this.id,
        agentName: this.name,
        agentIcon: this.icon,
        timestamp: Date.now(),
        action: {
          parameter: 'maintenance_schedule',
          currentValue: 'none',
          proposedValue: 'preventive',
          target: 'building',
        },
        reason: `Preventive maintenance due. ${hoursSinceMaintenance.toFixed(0)} runtime hours since last service ` +
                `(interval: ${MAINTENANCE_INTERVAL_HOURS}h). Current efficiency: ${(hvac.efficiency * 100).toFixed(1)}%. ` +
                `Proactive maintenance prevents costly breakdowns.`,
        confidence: 0.7,
        priority: 'low',
        impact: {
          energyDelta: -0.5,
          carbonDelta: -0.3,
          comfortDelta: 0,
          costDelta: 0,
        },
        constraints: ['Schedule during weekends or off-hours'],
        status: 'pending',
      });
    }

    // Strategy 3: Abnormal COP detection
    if (hvac.cop < 2.5 && state.energy.hvacDemand > 1000) {
      this.proposalCount++;
      proposals.push({
        id: generateProposalId(),
        agentId: this.id,
        agentName: this.name,
        agentIcon: this.icon,
        timestamp: Date.now(),
        action: {
          parameter: 'hvac_inspection',
          currentValue: hvac.cop,
          proposedValue: 3.5,
          target: 'building',
        },
        reason: `HVAC COP at ${hvac.cop.toFixed(1)} (expected ≥ 3.0 for 5-star AC). ` +
                `Low COP indicates refrigerant leak, dirty coils, or compressor issues. ` +
                `Immediate inspection recommended.`,
        confidence: 0.85,
        priority: 'high',
        impact: {
          energyDelta: -(state.energy.hvacDemand * 0.3 / 1000),
          carbonDelta: -(state.energy.hvacDemand * 0.3 * state.carbon.currentIntensity / 1000000),
          comfortDelta: 0,
          costDelta: -(state.energy.hvacDemand * 0.3 / 1000 * 8),
        },
        constraints: ['Requires trained HVAC technician'],
        status: 'pending',
      });
    }

    if (proposals.length === 0) {
      this.lastAction = `HVAC health OK: efficiency ${(hvac.efficiency * 100).toFixed(1)}%, COP ${hvac.cop.toFixed(1)} ✓`;
    } else {
      this.lastAction = `${proposals.length} maintenance recommendations`;
    }

    return proposals;
  }

  getStatus(state: BuildingState): AgentStatus {
    const { hvac } = state;
    const hoursSince = hvac.runtimeHours - hvac.lastMaintenanceHours;

    const health = hvac.efficiency < EFFICIENCY_CRITICAL ? 'alert' as const :
                   hvac.efficiency < EFFICIENCY_WARNING || hoursSince > MAINTENANCE_INTERVAL_HOURS
                     ? 'warning' as const : 'nominal' as const;

    return {
      agentId: this.id,
      agentName: this.name,
      health,
      summary: `Efficiency: ${(hvac.efficiency * 100).toFixed(1)}% | COP: ${hvac.cop.toFixed(1)} | ${hoursSince.toFixed(0)}h since maintenance`,
      metric: { label: 'Efficiency', value: `${(hvac.efficiency * 100).toFixed(0)}`, unit: '%' },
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
