/**
 * Sensor Simulator — Generates realistic sensor data streams
 * for the Digital Twin, modeling Jaipur's composite climate.
 *
 * Features:
 * - Diurnal temperature patterns (hot days, warm nights)
 * - Office occupancy schedules (9am-6pm with lunch dip)
 * - Solar irradiance curves for latitude 26.9°N
 * - HVAC energy correlation with outdoor temp
 * - Random noise + occasional anomalies
 */

import {
  BuildingState,
  ZoneState,
} from './DigitalTwinState';
import { stepThermalModel, DEFAULT_THERMAL_PARAMS, ThermalInputs } from '../utils/thermalModel';
import { evaluateComfort, INDIAN_OFFICE_SUMMER } from '../utils/comfortModel';
import { getGridCarbonIntensity, calculateEmissions } from '../utils/carbonModel';

// Jaipur climate parameters (composite zone, June — worst case for cooling)
const BASE_MAX = 40;
const BASE_MIN = 29;

/**
 * Generate outdoor temperature for a given hour of day.
 * Uses sinusoidal approximation with peak at 15:00 and minimum at 05:00.
 */
export function getOutdoorTemperature(hour: number, noise: boolean = true): number {
  const mean = (BASE_MAX + BASE_MIN) / 2;
  const amplitude = (BASE_MAX - BASE_MIN) / 2;
  // Peak at 15:00 (3 PM), minimum at 05:00 (5 AM)
  const phase = ((hour - 15) / 24) * 2 * Math.PI;
  const temp = mean - amplitude * Math.cos(phase);
  const noiseVal = noise ? (Math.random() - 0.5) * 2 : 0;
  return Math.round((temp + noiseVal) * 10) / 10;
}

/**
 * Generate outdoor humidity for a given hour.
 * Higher at night, lower during hot afternoons.
 */
export function getOutdoorHumidity(hour: number): number {
  const baseHumidity = 50;
  const variation = 20;
  const phase = ((hour - 5) / 24) * 2 * Math.PI;
  const humidity = baseHumidity + variation * Math.cos(phase);
  const noise = (Math.random() - 0.5) * 5;
  return Math.round(Math.max(20, Math.min(90, humidity + noise)));
}

/**
 * Generate solar irradiance for Jaipur (26.9°N).
 * Peak ~1000 W/m² at solar noon, zero at night.
 */
export function getSolarIrradiance(hour: number, cloudCover: number = 0.1): number {
  if (hour < 6 || hour > 18.5) return 0;
  // Solar curve: peaks at 12:30 (local solar noon for Jaipur)
  const solarNoon = 12.5;
  const dayLength = 12.5; // hours
  const halfDay = dayLength / 2;
  const hourAngle = (hour - solarNoon) / halfDay;
  if (Math.abs(hourAngle) > 1) return 0;

  const peakIrradiance = 980; // W/m² at Jaipur in June
  const clearSky = peakIrradiance * Math.cos(hourAngle * Math.PI / 2);
  const withClouds = clearSky * (1 - cloudCover * 0.75);
  const noise = (Math.random() - 0.5) * 30;
  return Math.max(0, Math.round(withClouds + noise));
}

/**
 * Generate occupancy pattern for a typical Indian office.
 * 9am-1pm, 2pm-6pm (lunch break 1-2pm).
 */
export function getOccupancy(hour: number, maxOccupants: number): number {
  if (hour < 8.5 || hour > 18.5) return 0;
  if (hour < 9) return Math.round(maxOccupants * 0.2);  // Early arrivals
  if (hour < 10) return Math.round(maxOccupants * 0.7);  // Arriving
  if (hour < 13) return maxOccupants;                     // Full occupancy
  if (hour < 14) return Math.round(maxOccupants * 0.3);  // Lunch break
  if (hour < 17) return maxOccupants;                     // Afternoon
  if (hour < 18) return Math.round(maxOccupants * 0.6);  // Leaving
  return Math.round(maxOccupants * 0.1);                  // Late workers
}

/**
 * Get the occupancy schedule label.
 */
export function getOccupancySchedule(hour: number): 'pre_occupancy' | 'occupied' | 'post_occupancy' | 'unoccupied' {
  if (hour >= 7 && hour < 9) return 'pre_occupancy';
  if (hour >= 9 && hour < 18) return 'occupied';
  if (hour >= 18 && hour < 20) return 'post_occupancy';
  return 'unoccupied';
}

/**
 * Generate cloud cover variation.
 */
export function getCloudCover(hour: number): number {
  // Slight afternoon buildup (pre-monsoon convective clouds)
  const base = 0.1;
  const afternoon = hour > 14 && hour < 18 ? 0.15 : 0;
  const noise = Math.random() * 0.1;
  return Math.min(1, base + afternoon + noise);
}

/**
 * Compute solar panel output given irradiance and panel parameters.
 */
function computeSolarOutput(
  irradiance: number,
  arrayCapacityKw: number,
  panelEfficiency: number,
  ambientTemp: number
): { output: number; panelTemp: number; effectiveEfficiency: number } {
  // Panel temperature rises with irradiance (NOCT model)
  const noct = 45; // Nominal Operating Cell Temperature
  const panelTemp = ambientTemp + (noct - 20) * (irradiance / 800);

  // Efficiency degrades at ~0.4%/°C above 25°C
  const tempCoeff = -0.004;
  const effectiveEfficiency = panelEfficiency * (1 + tempCoeff * (panelTemp - 25));

  // Output power
  const output = arrayCapacityKw * 1000 * (irradiance / 1000) * (effectiveEfficiency / panelEfficiency);
  return {
    output: Math.max(0, Math.round(output)),
    panelTemp: Math.round(panelTemp * 10) / 10,
    effectiveEfficiency: Math.round(effectiveEfficiency * 1000) / 1000,
  };
}

/**
 * Main function: Advance the building state by one simulation tick.
 */
export function advanceState(
  prevState: BuildingState,
  dtHours: number = 1
): BuildingState {
  const hour = (prevState.simulatedHour + dtHours) % 24;
  const day = prevState.simulatedDay + (prevState.simulatedHour + dtHours >= 24 ? 1 : 0);
  const isNewDay = prevState.simulatedHour + dtHours >= 24;

  // --- Weather ---
  const cloudCover = getCloudCover(hour);
  const outdoorTemp = getOutdoorTemperature(hour);
  const outdoorHumidity = getOutdoorHumidity(hour);
  const solarIrradiance = getSolarIrradiance(hour, cloudCover);

  const weather = {
    temperature: outdoorTemp,
    humidity: outdoorHumidity,
    windSpeed: Math.round((2 + Math.random() * 3) * 10) / 10,
    windDirection: Math.round(180 + Math.random() * 90),
    solarIrradiance,
    cloudCover,
    condition: cloudCover > 0.7 ? 'cloudy' as const :
               cloudCover > 0.3 ? 'partly_cloudy' as const : 'clear' as const,
  };

  // --- Occupancy ---
  const zoneMaxOccupants = [25, 12, 15, 20, 2]; // per zone
  const schedule = getOccupancySchedule(hour);

  // --- Zones ---
  const zones: ZoneState[] = prevState.zones.map((zone, i) => {
    const zoneOccupancy = getOccupancy(hour, zoneMaxOccupants[i]);
    const isOccupied = zoneOccupancy > 0;

    // HVAC mode logic
    let hvacMode = zone.hvacMode;
    let targetTemp = zone.targetTemperature;

    // Server room always cooling
    if (zone.id === 'zone-5') {
      hvacMode = 'cooling';
      targetTemp = 20;
    } else if (schedule === 'pre_occupancy') {
      hvacMode = 'cooling'; // Pre-cool
    } else if (schedule === 'occupied') {
      hvacMode = 'cooling';
    } else if (schedule === 'unoccupied') {
      hvacMode = 'off';
      targetTemp = 30; // Let temp float
    }

    // Thermal model step
    const thermalInputs: ThermalInputs = {
      T_zone: zone.temperature,
      T_outdoor: outdoorTemp,
      Q_hvac: hvacMode === 'cooling' ? -((zone.temperature - targetTemp) * 500) : 0,
      solarIrradiance: solarIrradiance * 0.3, // Window fraction
      occupants: zoneOccupancy,
      lightingPower: isOccupied ? 10 : 1, // W/m²
      equipmentPower: isOccupied ? 15 : 2, // W/m²
      dt: dtHours * 3600,
    };

    let newTemp = stepThermalModel(DEFAULT_THERMAL_PARAMS, thermalInputs);
    // Clamp temperature to reasonable range
    newTemp = Math.max(16, Math.min(45, newTemp));
    newTemp = Math.round(newTemp * 10) / 10;

    // Comfort evaluation
    const comfortResult = evaluateComfort({
      airTemp: newTemp,
      meanRadiantTemp: newTemp + 1,
      ...INDIAN_OFFICE_SUMMER,
      airVelocity: INDIAN_OFFICE_SUMMER.airVelocity!,
      relativeHumidity: INDIAN_OFFICE_SUMMER.relativeHumidity!,
      metabolicRate: INDIAN_OFFICE_SUMMER.metabolicRate!,
      clothingInsulation: INDIAN_OFFICE_SUMMER.clothingInsulation!,
    });

    // HVAC power calculation
    const hvacPower = hvacMode === 'cooling'
      ? Math.max(0, Math.round(Math.abs(newTemp - targetTemp) * 800 + zoneOccupancy * 50))
      : 0;

    const lightingLevel = isOccupied ? 85 : (zone.id === 'zone-5' ? 100 : 5);

    return {
      ...zone,
      temperature: newTemp,
      humidity: Math.round(outdoorHumidity * 0.7 + 30 * 0.3 + (Math.random() - 0.5) * 5),
      occupancy: zoneOccupancy,
      targetTemperature: targetTemp,
      pmv: Math.round(comfortResult.pmv * 100) / 100,
      ppd: Math.round(comfortResult.ppd),
      lightingLevel,
      hvacMode,
      hvacPower,
      isOccupied,
    };
  });

  // --- Energy ---
  const totalHvacDemand = zones.reduce((sum, z) => sum + z.hvacPower, 0);
  const totalOccupants = zones.reduce((sum, z) => sum + z.occupancy, 0);
  const lightingDemand = zones.reduce((sum, z) => sum + (z.lightingLevel / 100) * 200, 0);
  const equipmentDemand = totalOccupants > 0 ? 1500 + totalOccupants * 80 : 500;

  const { output: solarOutput, panelTemp, effectiveEfficiency } = computeSolarOutput(
    solarIrradiance,
    prevState.solar.arrayCapacity,
    prevState.solar.panelEfficiency,
    outdoorTemp
  );

  const totalDemand = totalHvacDemand + lightingDemand + equipmentDemand;
  const netDemand = Math.max(0, totalDemand - solarOutput);
  const dailyConsumption = isNewDay ? 0 : prevState.energy.dailyConsumption + (totalDemand / 1000) * dtHours;
  const solarDailyGen = isNewDay ? 0 : prevState.solar.dailyGeneration + (solarOutput / 1000) * dtHours;

  // Battery logic: charge during solar excess, discharge during deficit
  let batteryCharge = prevState.energy.batteryCharge;
  let batteryPower = 0;
  const batteryCapacity = 50; // kWh
  if (solarOutput > totalDemand) {
    // Excess solar → charge battery
    const excess = (solarOutput - totalDemand) / 1000 * dtHours; // kWh
    const chargeRoom = batteryCapacity * (1 - batteryCharge / 100);
    const charged = Math.min(excess, chargeRoom);
    batteryCharge = Math.min(100, batteryCharge + (charged / batteryCapacity) * 100);
    batteryPower = -(charged / dtHours) * 1000; // W (negative = charging)
  } else if (netDemand > 0 && batteryCharge > 10) {
    // Deficit → discharge battery (up to 50% of deficit)
    const deficit = netDemand / 1000 * dtHours * 0.5; // kWh
    const available = batteryCapacity * (batteryCharge - 10) / 100;
    const discharged = Math.min(deficit, available);
    batteryCharge = Math.max(10, batteryCharge - (discharged / batteryCapacity) * 100);
    batteryPower = (discharged / dtHours) * 1000; // W (positive = discharging)
  }

  const gridImport = Math.max(0, netDemand - batteryPower);

  const energy = {
    currentDemand: Math.round(totalDemand),
    hvacDemand: Math.round(totalHvacDemand),
    lightingDemand: Math.round(lightingDemand),
    equipmentDemand: Math.round(equipmentDemand),
    solarGeneration: Math.round(solarOutput),
    netDemand: Math.round(netDemand),
    dailyConsumption: Math.round(dailyConsumption * 100) / 100,
    monthlyConsumption: Math.round((prevState.energy.monthlyConsumption + (totalDemand / 1000) * dtHours) * 100) / 100,
    gridImport: Math.round(gridImport),
    batteryCharge: Math.round(batteryCharge * 10) / 10,
    batteryPower: Math.round(batteryPower),
  };

  // --- Carbon ---
  const hourlyGridEnergy = (gridImport / 1000) * dtHours; // kWh from grid
  const hourlyEmissions = calculateEmissions(hourlyGridEnergy, Math.floor(hour));
  const solarOffsetEnergy = (solarOutput / 1000) * dtHours;
  const solarOffset = calculateEmissions(solarOffsetEnergy, Math.floor(hour));

  const dailyEmissions = isNewDay ? hourlyEmissions : prevState.carbon.dailyEmissions + hourlyEmissions;
  const dailySolarOffset = isNewDay ? solarOffset : prevState.carbon.solarOffset + solarOffset;

  const carbon = {
    currentIntensity: getGridCarbonIntensity(Math.floor(hour)),
    dailyEmissions: Math.round(dailyEmissions * 100) / 100,
    monthlyEmissions: Math.round((prevState.carbon.monthlyEmissions + hourlyEmissions) * 100) / 100,
    dailyBudget: prevState.carbon.dailyBudget,
    dailyRemaining: Math.max(0, Math.round((prevState.carbon.dailyBudget - dailyEmissions) * 100) / 100),
    dailyUtilization: Math.round((dailyEmissions / prevState.carbon.dailyBudget) * 1000) / 1000,
    isCompliant: dailyEmissions <= prevState.carbon.dailyBudget,
    solarOffset: Math.round(dailySolarOffset * 100) / 100,
  };

  // --- Solar ---
  const solar = {
    ...prevState.solar,
    irradiance: solarIrradiance,
    panelOutput: solarOutput,
    dailyGeneration: Math.round(solarDailyGen * 100) / 100,
    panelTemp,
    panelEfficiency: effectiveEfficiency,
  };

  // --- HVAC ---
  const hvac = {
    ...prevState.hvac,
    compressorLoad: totalDemand > 0 ? Math.min(100, Math.round((totalHvacDemand / (totalDemand + 1)) * 100)) : 0,
    totalPower: totalHvacDemand,
    returnAirTemp: Math.round((zones.reduce((s, z) => s + z.temperature, 0) / zones.length) * 10) / 10,
    runtimeHours: prevState.hvac.runtimeHours + (totalHvacDemand > 0 ? dtHours : 0),
    efficiency: Math.max(0.7, prevState.hvac.efficiency - 0.0001 * dtHours), // Slow degradation
  };

  // --- Occupancy ---
  const occupancy: BuildingState['occupancy'] = {
    totalOccupants: totalOccupants,
    zonesOccupied: zones.filter(z => z.isOccupied).length,
    totalZones: zones.length,
    schedule,
    predictedNextChange: schedule === 'unoccupied' ? Math.max(0, 9 - hour) :
                          schedule === 'pre_occupancy' ? Math.max(0, 9 - hour) :
                          schedule === 'occupied' ? Math.max(0, 18 - hour) : 2,
  };

  return {
    timestamp: Date.now(),
    simulatedHour: Math.round(hour * 100) / 100,
    simulatedDay: day,
    zones,
    hvac,
    energy,
    carbon,
    solar,
    occupancy,
    weather,
    envelope: prevState.envelope,
  };
}
