/**
 * Future State Simulator — Lightweight thermal simulation for "what-if" reasoning.
 * Predicts building state 1-4 hours ahead for each proposed action.
 */

import { BuildingState } from '../engine/DigitalTwinState';
import { ControlAction, SimulationScenario } from '../agents/types';
import { predictTrajectory, DEFAULT_THERMAL_PARAMS } from '../utils/thermalModel';
import { calculateEmissions } from '../utils/carbonModel';
import { evaluateComfort, INDIAN_OFFICE_SUMMER } from '../utils/comfortModel';

let scenarioCounter = 0;

/**
 * Simulate a set of control actions over the next N hours.
 */
export function simulateScenario(
  state: BuildingState,
  actions: ControlAction[],
  name: string,
  description: string,
  hoursAhead: number = 4
): SimulationScenario {
  scenarioCounter++;
  const predictions: SimulationScenario['predictions'] = [];

  // Apply actions to derive modified state parameters
  let modifiedSetpoint = state.zones[0]?.targetTemperature ?? 24;
  let hvacMultiplier = 1.0;

  for (const action of actions) {
    if (action.parameter === 'setpoint_temperature' && typeof action.proposedValue === 'number') {
      modifiedSetpoint = action.proposedValue;
    }
    if (action.parameter === 'hvac_mode' && action.proposedValue === 'off') {
      hvacMultiplier = 0;
    }
  }

  // Simulate forward
  const currentHour = state.simulatedHour;
  let cumulativeEnergy = 0;
  let cumulativeCarbon = 0;
  let comfortSum = 0;

  for (let h = 1; h <= hoursAhead; h++) {
    const futureHour = (currentHour + h) % 24;
    
    // Predict outdoor temperature (sinusoidal model)
    const mean = 34.5;
    const amplitude = 5.5;
    const phase = ((futureHour - 15) / 24) * 2 * Math.PI;
    const futureOutdoorTemp = mean - amplitude * Math.cos(phase);

    // Predict solar
    const futureSolar = futureHour >= 6 && futureHour <= 18.5
      ? 980 * Math.max(0, Math.cos(((futureHour - 12.5) / 6.25) * Math.PI / 2))
      : 0;

    // Run thermal prediction
    const trajectory = predictTrajectory(
      DEFAULT_THERMAL_PARAMS,
      {
        T_zone: h === 1 ? state.zones[0]?.temperature ?? 28 : (predictions[h - 2]?.temperature ?? 28),
        T_outdoor: futureOutdoorTemp,
        Q_hvac: hvacMultiplier * -((predictions[h - 2]?.temperature ?? 28) - modifiedSetpoint) * 500,
        solarIrradiance: futureSolar * 0.3,
        occupants: futureHour >= 9 && futureHour < 18 ? 25 : 0,
        lightingPower: futureHour >= 9 && futureHour < 18 ? 10 : 1,
        equipmentPower: futureHour >= 9 && futureHour < 18 ? 15 : 2,
        dt: 3600,
      },
      1
    );

    const predictedTemp = trajectory[0]?.temperature ?? 28;

    // Energy estimate
    const hvacPower = hvacMultiplier * Math.max(0, Math.abs(predictedTemp - modifiedSetpoint) * 800);
    const totalPower = hvacPower + 500 + (futureHour >= 9 && futureHour < 18 ? 2500 : 500);
    const hourlyEnergy = totalPower / 1000; // kWh
    cumulativeEnergy += hourlyEnergy;

    // Carbon estimate
    const hourlyCarbon = calculateEmissions(hourlyEnergy, Math.floor(futureHour));
    cumulativeCarbon += hourlyCarbon;

    // Comfort estimate
    const comfort = evaluateComfort({
      airTemp: predictedTemp,
      meanRadiantTemp: predictedTemp + 1,
      airVelocity: INDIAN_OFFICE_SUMMER.airVelocity!,
      relativeHumidity: 50,
      metabolicRate: INDIAN_OFFICE_SUMMER.metabolicRate!,
      clothingInsulation: INDIAN_OFFICE_SUMMER.clothingInsulation!,
    });
    comfortSum += Math.abs(comfort.pmv);

    predictions.push({
      hour: futureHour,
      temperature: Math.round(predictedTemp * 10) / 10,
      energy: Math.round(hourlyEnergy * 100) / 100,
      carbon: Math.round(hourlyCarbon * 100) / 100,
      comfort: Math.round(comfort.pmv * 100) / 100,
    });
  }

  const avgComfort = comfortSum / hoursAhead;
  const netZeroCompliant = (state.carbon.dailyEmissions + cumulativeCarbon) <= state.carbon.dailyBudget;

  // Composite score (higher is better)
  const comfortScore = Math.max(0, 1 - avgComfort / 2);
  const energyScore = Math.max(0, 1 - cumulativeEnergy / 50);
  const carbonScore = netZeroCompliant ? 1 : 0.3;
  const score = comfortScore * 0.35 + energyScore * 0.25 + carbonScore * 0.40;

  return {
    id: `scenario-${scenarioCounter}`,
    name,
    description,
    actions,
    predictions,
    score: Math.round(score * 1000) / 1000,
    metrics: {
      avgComfort: Math.round(avgComfort * 100) / 100,
      totalEnergy: Math.round(cumulativeEnergy * 100) / 100,
      totalCarbon: Math.round(cumulativeCarbon * 100) / 100,
      netZeroCompliant,
    },
  };
}

/**
 * Simulate multiple scenarios and rank them.
 */
export function compareScenarios(
  state: BuildingState,
  scenarios: Array<{ actions: ControlAction[]; name: string; description: string }>
): SimulationScenario[] {
  const results = scenarios.map(s =>
    simulateScenario(state, s.actions, s.name, s.description)
  );
  return results.sort((a, b) => b.score - a.score);
}

/**
 * Generate a "do nothing" baseline scenario.
 */
export function generateBaselineScenario(state: BuildingState): SimulationScenario {
  return simulateScenario(
    state,
    [], // No actions
    'Baseline (No Change)',
    'Maintain current setpoints and HVAC modes without intervention.'
  );
}
