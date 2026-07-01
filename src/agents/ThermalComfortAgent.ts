/**
 * Thermal Comfort Agent
 * Monitors PMV per zone using Fanger's model.
 * Proposes HVAC adjustments when comfort drifts outside acceptable range.
 */

import { BuildingState } from '../engine/DigitalTwinState';
import { Agent, AgentProposal, AgentStatus, generateProposalId } from './types';
import { evaluateComfort, findOptimalSetpoint, INDIAN_OFFICE_SUMMER } from '../utils/comfortModel';

export class ThermalComfortAgent implements Agent {
  id = 'thermal-comfort';
  name = 'Thermal Comfort';
  icon = '🌡️';
  description = 'Optimizes indoor thermal comfort using Fanger\'s PMV/PPD model adapted for Indian climate conditions.';
  enabled = true;

  private acceptedCount = 0;
  private rejectedCount = 0;
  private lastAction = 'Initializing...';
  private proposalCount = 0;

  analyze(state: BuildingState): AgentProposal[] {
    const proposals: AgentProposal[] = [];

    for (const zone of state.zones) {
      if (!zone.isOccupied && zone.id !== 'zone-5') continue; // Skip unoccupied zones (except server room)

      const comfort = evaluateComfort({
        airTemp: zone.temperature,
        meanRadiantTemp: zone.temperature + 1,
        airVelocity: INDIAN_OFFICE_SUMMER.airVelocity!,
        relativeHumidity: zone.humidity,
        metabolicRate: INDIAN_OFFICE_SUMMER.metabolicRate!,
        clothingInsulation: INDIAN_OFFICE_SUMMER.clothingInsulation!,
      });

      // If PMV is outside [-0.5, +0.5] in an occupied zone, propose adjustment
      if (Math.abs(comfort.pmv) > 0.5 && zone.isOccupied) {
        const optimalSetpoint = findOptimalSetpoint({
          airVelocity: INDIAN_OFFICE_SUMMER.airVelocity!,
          relativeHumidity: zone.humidity,
          metabolicRate: INDIAN_OFFICE_SUMMER.metabolicRate!,
          clothingInsulation: INDIAN_OFFICE_SUMMER.clothingInsulation!,
        });

        const tempDelta = optimalSetpoint - zone.targetTemperature;
        const energyImpact = tempDelta * -0.8; // kWh/hr per °C (cooling costs)
        const carbonImpact = energyImpact * (state.carbon.currentIntensity / 1000);

        const priority = Math.abs(comfort.pmv) > 1.5 ? 'critical' as const :
                         Math.abs(comfort.pmv) > 1.0 ? 'high' as const :
                         Math.abs(comfort.pmv) > 0.7 ? 'medium' as const : 'low' as const;

        const direction = comfort.pmv > 0 ? 'warm' : 'cool';
        const action = comfort.pmv > 0 ? 'lower' : 'raise';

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
            proposedValue: Math.round(optimalSetpoint * 10) / 10,
            target: zone.id,
          },
          reason: `${zone.name} is too ${direction} (PMV=${comfort.pmv.toFixed(2)}, PPD=${comfort.ppd}%). ` +
                  `${action === 'lower' ? 'Lowering' : 'Raising'} setpoint from ${zone.targetTemperature}°C to ${optimalSetpoint.toFixed(1)}°C ` +
                  `would bring PMV to ~0 (neutral comfort).`,
          confidence: Math.min(1, 0.7 + Math.abs(comfort.pmv) * 0.15),
          priority,
          impact: {
            energyDelta: Math.round(energyImpact * 100) / 100,
            carbonDelta: Math.round(carbonImpact * 100) / 100,
            comfortDelta: -comfort.pmv, // Moves PMV toward 0
            costDelta: Math.round(energyImpact * 8 * 100) / 100,
          },
          constraints: ['Maintain PMV within [-0.5, +0.5]', 'ASHRAE Standard 55 compliance'],
          status: 'pending',
        });
      }

      // High PPD warning even if PMV is borderline
      if (comfort.ppd > 20 && zone.isOccupied && Math.abs(comfort.pmv) <= 0.5) {
        this.lastAction = `Monitoring ${zone.name}: PPD=${comfort.ppd}% (borderline)`;
      }
    }

    if (proposals.length === 0) {
      this.lastAction = 'All occupied zones within comfort range ✓';
    } else {
      this.lastAction = `Proposed ${proposals.length} comfort adjustments`;
    }

    return proposals;
  }

  getStatus(state: BuildingState): AgentStatus {
    const occupiedZones = state.zones.filter(z => z.isOccupied);
    const avgPmv = occupiedZones.length > 0
      ? occupiedZones.reduce((sum, z) => sum + Math.abs(z.pmv), 0) / occupiedZones.length
      : 0;

    const health = avgPmv > 1.0 ? 'alert' as const :
                   avgPmv > 0.5 ? 'warning' as const : 'nominal' as const;

    return {
      agentId: this.id,
      agentName: this.name,
      health,
      summary: `Avg |PMV| = ${avgPmv.toFixed(2)} across ${occupiedZones.length} occupied zones`,
      metric: { label: 'Avg PMV', value: avgPmv.toFixed(2), unit: '' },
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
