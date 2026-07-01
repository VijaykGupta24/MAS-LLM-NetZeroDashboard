/**
 * Energy Optimization Agent
 * Tracks real-time energy consumption vs daily budget.
 * Proposes setpoint relaxation, load shedding, or lighting adjustments.
 */

import { BuildingState } from '../engine/DigitalTwinState';
import { Agent, AgentProposal, AgentStatus, generateProposalId } from './types';

const DAILY_ENERGY_BUDGET = 400; // kWh target for NZEB

export class EnergyOptimizationAgent implements Agent {
  id = 'energy-optimization';
  name = 'Energy Optimizer';
  icon = '⚡';
  description = 'Minimizes energy consumption while maintaining acceptable building operations. Targets net-zero energy balance.';
  enabled = true;

  private acceptedCount = 0;
  private rejectedCount = 0;
  private lastAction = 'Initializing...';
  private proposalCount = 0;

  analyze(state: BuildingState): AgentProposal[] {
    const proposals: AgentProposal[] = [];
    const hour = state.simulatedHour;

    // Calculate projected daily consumption
    const hoursRemaining = Math.max(1, 24 - hour);
    const avgHourlyRate = hour > 0 ? state.energy.dailyConsumption / hour : state.energy.currentDemand / 1000;
    const projectedDaily = state.energy.dailyConsumption + avgHourlyRate * hoursRemaining;
    const budgetUtilization = projectedDaily / DAILY_ENERGY_BUDGET;

    // Strategy 1: Setpoint relaxation during peak hours (12-16) if over budget
    if (budgetUtilization > 0.85 && hour >= 12 && hour <= 16) {
      for (const zone of state.zones) {
        if (zone.hvacMode === 'cooling' && zone.targetTemperature < 26 && zone.isOccupied) {
          const newSetpoint = Math.min(26, zone.targetTemperature + 2);
          const energySaving = (newSetpoint - zone.targetTemperature) * 0.6; // kWh/hr per °C saved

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
              proposedValue: newSetpoint,
              target: zone.id,
            },
            reason: `Daily energy projected at ${projectedDaily.toFixed(0)} kWh (${(budgetUtilization * 100).toFixed(0)}% of budget). ` +
                    `Raising ${zone.name} setpoint by ${newSetpoint - zone.targetTemperature}°C saves ~${energySaving.toFixed(1)} kWh/hr during peak.`,
            confidence: Math.min(1, 0.6 + budgetUtilization * 0.3),
            priority: budgetUtilization > 1.1 ? 'high' : 'medium',
            impact: {
              energyDelta: -energySaving,
              carbonDelta: -(energySaving * state.carbon.currentIntensity / 1000),
              comfortDelta: (newSetpoint - zone.targetTemperature) * 0.3, // Slight comfort degradation
              costDelta: -(energySaving * 8),
            },
            constraints: ['Keep setpoint ≤ 26°C', 'Only during peak hours 12-16'],
            status: 'pending',
          });
        }
      }
    }

    // Strategy 2: Turn off HVAC in unoccupied zones
    for (const zone of state.zones) {
      if (!zone.isOccupied && zone.hvacMode === 'cooling' && zone.id !== 'zone-5') {
        const energySaving = zone.hvacPower / 1000; // kWh/hr

        this.proposalCount++;
        proposals.push({
          id: generateProposalId(),
          agentId: this.id,
          agentName: this.name,
          agentIcon: this.icon,
          timestamp: Date.now(),
          action: {
            parameter: 'hvac_mode',
            currentValue: zone.hvacMode,
            proposedValue: 'off',
            target: zone.id,
          },
          reason: `${zone.name} is unoccupied but HVAC is running at ${zone.hvacPower}W. ` +
                  `Shutting down saves ${energySaving.toFixed(1)} kWh/hr.`,
          confidence: 0.95,
          priority: 'medium',
          impact: {
            energyDelta: -energySaving,
            carbonDelta: -(energySaving * state.carbon.currentIntensity / 1000),
            comfortDelta: 0, // No occupants affected
            costDelta: -(energySaving * 8),
          },
          constraints: ['Zone must be unoccupied', 'Exclude server room'],
          status: 'pending',
        });
      }
    }

    // Strategy 3: Dim lights in unoccupied zones
    for (const zone of state.zones) {
      if (!zone.isOccupied && zone.lightingLevel > 20 && zone.id !== 'zone-5') {
        const lightingPowerSaved = (zone.lightingLevel - 10) / 100 * 0.2; // kWh/hr

        this.proposalCount++;
        proposals.push({
          id: generateProposalId(),
          agentId: this.id,
          agentName: this.name,
          agentIcon: this.icon,
          timestamp: Date.now(),
          action: {
            parameter: 'lighting_level',
            currentValue: zone.lightingLevel,
            proposedValue: 10,
            target: zone.id,
          },
          reason: `${zone.name} lighting at ${zone.lightingLevel}% but unoccupied. Dimming to 10% (safety minimum).`,
          confidence: 0.9,
          priority: 'low',
          impact: {
            energyDelta: -lightingPowerSaved,
            carbonDelta: -(lightingPowerSaved * state.carbon.currentIntensity / 1000),
            comfortDelta: 0,
            costDelta: -(lightingPowerSaved * 8),
          },
          constraints: ['Minimum 10% for safety/security'],
          status: 'pending',
        });
      }
    }

    // Strategy 4: Use battery during peak grid hours
    if (state.carbon.currentIntensity > 700 && state.energy.batteryCharge > 30 && state.energy.gridImport > 2000) {
      this.proposalCount++;
      proposals.push({
        id: generateProposalId(),
        agentId: this.id,
        agentName: this.name,
        agentIcon: this.icon,
        timestamp: Date.now(),
        action: {
          parameter: 'battery_discharge',
          currentValue: state.energy.batteryPower,
          proposedValue: Math.min(5000, state.energy.gridImport * 0.7),
          target: 'building',
        },
        reason: `Grid carbon intensity high (${state.carbon.currentIntensity} gCO₂/kWh). ` +
                `Battery at ${state.energy.batteryCharge.toFixed(0)}% — discharging to offset grid import.`,
        confidence: 0.8,
        priority: 'medium',
        impact: {
          energyDelta: 0, // Same total energy, different source
          carbonDelta: -(state.energy.gridImport * 0.5 * state.carbon.currentIntensity / 1000000),
          comfortDelta: 0,
          costDelta: -(state.energy.gridImport * 0.5 * 4 / 1000), // Grid vs battery cost
        },
        constraints: ['Keep battery above 20% for emergency', 'Only during high carbon hours'],
        status: 'pending',
      });
    }

    if (proposals.length === 0) {
      this.lastAction = `Energy on track: ${state.energy.dailyConsumption.toFixed(0)} kWh / ${DAILY_ENERGY_BUDGET} kWh budget ✓`;
    } else {
      this.lastAction = `Proposed ${proposals.length} optimizations (projected ${projectedDaily.toFixed(0)} kWh)`;
    }

    return proposals;
  }

  getStatus(state: BuildingState): AgentStatus {
    const hour = state.simulatedHour;
    const avgRate = hour > 0 ? state.energy.dailyConsumption / hour : 0;
    const projected = state.energy.dailyConsumption + avgRate * Math.max(1, 24 - hour);
    const util = projected / DAILY_ENERGY_BUDGET;

    const health = util > 1.1 ? 'alert' as const :
                   util > 0.85 ? 'warning' as const : 'nominal' as const;

    return {
      agentId: this.id,
      agentName: this.name,
      health,
      summary: `Projected ${projected.toFixed(0)} kWh today (${(util * 100).toFixed(0)}% of budget)`,
      metric: { label: 'Demand', value: (state.energy.currentDemand / 1000).toFixed(1), unit: 'kW' },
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
