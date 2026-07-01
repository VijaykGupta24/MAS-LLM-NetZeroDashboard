/**
 * Occupancy Intelligence Agent
 * Tracks zone-level occupancy and proposes pre-cooling/pre-heating
 * and zone-level HVAC shutdowns.
 */

import { BuildingState } from '../engine/DigitalTwinState';
import { Agent, AgentProposal, AgentStatus, generateProposalId } from './types';

export class OccupancyIntelligenceAgent implements Agent {
  id = 'occupancy-intelligence';
  name = 'Occupancy Intelligence';
  icon = '👥';
  description = 'Predicts occupancy patterns and optimizes HVAC scheduling with pre-cooling strategies and zone-level control.';
  enabled = true;

  private acceptedCount = 0;
  private rejectedCount = 0;
  private lastAction = 'Initializing...';
  private proposalCount = 0;

  analyze(state: BuildingState): AgentProposal[] {
    const proposals: AgentProposal[] = [];
    const hour = state.simulatedHour;

    // Strategy 1: Pre-cooling before occupancy (7-9 AM)
    if (hour >= 7 && hour < 9 && state.occupancy.schedule === 'pre_occupancy') {
      for (const zone of state.zones) {
        if (zone.id === 'zone-5') continue; // Skip server room
        if (zone.temperature > 26 && zone.hvacMode === 'off') {
          this.proposalCount++;
          proposals.push({
            id: generateProposalId(),
            agentId: this.id,
            agentName: this.name,
            agentIcon: this.icon,
            timestamp: Date.now(),
            action: {
              parameter: 'hvac_mode',
              currentValue: 'off',
              proposedValue: 'cooling',
              target: zone.id,
            },
            reason: `Pre-cooling ${zone.name} before occupancy at 9 AM. Current temp: ${zone.temperature}°C. ` +
                    `Starting HVAC now allows gradual cooling, reducing peak compressor load and improving ` +
                    `morning comfort. More efficient than aggressive cooling at 9 AM.`,
            confidence: 0.85,
            priority: 'medium',
            impact: {
              energyDelta: 1.2, // Uses some energy now
              carbonDelta: 1.2 * state.carbon.currentIntensity / 1000,
              comfortDelta: -0.5, // Improves comfort for when occupants arrive
              costDelta: 1.2 * 8,
            },
            constraints: ['Only between 7-9 AM', 'Outdoor temp must exceed 26°C'],
            status: 'pending',
          });
        }
      }
    }

    // Strategy 2: Post-occupancy shutdown (after 6 PM)
    if (hour >= 18 && state.occupancy.schedule === 'post_occupancy') {
      for (const zone of state.zones) {
        if (zone.id === 'zone-5') continue;
        if (zone.hvacMode === 'cooling' && zone.occupancy <= 2) {
          const savings = zone.hvacPower / 1000;

          this.proposalCount++;
          proposals.push({
            id: generateProposalId(),
            agentId: this.id,
            agentName: this.name,
            agentIcon: this.icon,
            timestamp: Date.now(),
            action: {
              parameter: 'hvac_mode',
              currentValue: 'cooling',
              proposedValue: 'off',
              target: zone.id,
            },
            reason: `${zone.name} has ≤${zone.occupancy} occupants after hours. ` +
                    `HVAC shutdown saves ${savings.toFixed(1)} kWh/hr. ` +
                    `Remaining occupants can relocate to a single conditioned zone.`,
            confidence: 0.9,
            priority: 'medium',
            impact: {
              energyDelta: -savings,
              carbonDelta: -(savings * state.carbon.currentIntensity / 1000),
              comfortDelta: zone.occupancy > 0 ? 0.3 : 0,
              costDelta: -(savings * 8),
            },
            constraints: ['After 6 PM only', 'Occupancy ≤ 2'],
            status: 'pending',
          });
        }
      }
    }

    // Strategy 3: Lunch break optimization (1-2 PM)
    if (hour >= 13 && hour < 14) {
      for (const zone of state.zones) {
        if (zone.id === 'zone-5') continue;
        if (zone.occupancy < 5 && zone.hvacMode === 'cooling' && zone.targetTemperature < 25) {
          this.proposalCount++;
          proposals.push({
            id: generateProposalId(),
            agentId: this.id,
            agentName: this.name,
            agentIcon: this.icon,
            timestamp: Date.now(),
            action: {
              parameter: 'setpoint_temperature',
              currentValue: zone.targetTemperature,
              proposedValue: 26,
              target: zone.id,
            },
            reason: `Lunch break: ${zone.name} occupancy dropped to ${zone.occupancy}. ` +
                    `Relaxing setpoint to 26°C for 1 hour. Zone will re-cool before 2 PM return.`,
            confidence: 0.8,
            priority: 'low',
            impact: {
              energyDelta: -0.5,
              carbonDelta: -0.3,
              comfortDelta: 0.2,
              costDelta: -4,
            },
            constraints: ['Lunch break only (1-2 PM)', 'Resume at 2 PM'],
            status: 'pending',
          });
        }
      }
    }

    // Strategy 4: Occupancy prediction for next period
    if (state.occupancy.predictedNextChange <= 1 && state.occupancy.schedule === 'unoccupied') {
      this.lastAction = `Occupancy expected in ${(state.occupancy.predictedNextChange * 60).toFixed(0)} min — preparing pre-conditioning`;
    } else if (proposals.length === 0) {
      this.lastAction = `Tracking ${state.occupancy.totalOccupants} occupants across ${state.occupancy.zonesOccupied} zones ✓`;
    } else {
      this.lastAction = `Proposed ${proposals.length} occupancy-based optimizations`;
    }

    return proposals;
  }

  getStatus(state: BuildingState): AgentStatus {
    const health = state.occupancy.schedule === 'occupied' && state.occupancy.totalOccupants === 0
      ? 'warning' as const
      : 'nominal' as const;

    return {
      agentId: this.id,
      agentName: this.name,
      health,
      summary: `${state.occupancy.totalOccupants} occupants in ${state.occupancy.zonesOccupied}/${state.occupancy.totalZones} zones (${state.occupancy.schedule})`,
      metric: { label: 'Occupants', value: `${state.occupancy.totalOccupants}`, unit: '' },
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
