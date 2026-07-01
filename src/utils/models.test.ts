import { describe, it, expect } from 'vitest';
import {
  calculatePMV,
  calculatePPD,
  evaluateComfort,
  findOptimalSetpoint,
  adaptiveComfortRange
} from './comfortModel';
import {
  getGridCarbonIntensity,
  getCarbonForecast,
  calculateEmissions,
  calculateSolarOffset,
  wouldBreachBudget,
  findLowCarbonWindows
} from './carbonModel';
import {
  stepThermalModel,
  estimateHVACPower,
  DEFAULT_THERMAL_PARAMS
} from './thermalModel';

describe('Comfort Model (Fanger & Adaptive)', () => {
  it('should calculate neutral comfort PMV near 0 for moderate conditions', () => {
    // At 26.5°C in standard Indian office summer, PMV should be near 0
    const pmv = calculatePMV({
      airTemp: 26.5,
      meanRadiantTemp: 26.5,
      airVelocity: 0.15,
      relativeHumidity: 50,
      metabolicRate: 1.2,
      clothingInsulation: 0.5,
    });
    expect(pmv).toBeGreaterThan(-0.5);
    expect(pmv).toBeLessThan(0.5);
  });

  it('should calculate negative PMV for cold conditions', () => {
    const pmv = calculatePMV({
      airTemp: 16.0,
      meanRadiantTemp: 16.0,
      airVelocity: 0.15,
      relativeHumidity: 50,
      metabolicRate: 1.0,
      clothingInsulation: 0.5,
    });
    expect(pmv).toBeLessThan(-1.5);
  });

  it('should calculate positive PMV for hot conditions', () => {
    const pmv = calculatePMV({
      airTemp: 32.0,
      meanRadiantTemp: 32.0,
      airVelocity: 0.15,
      relativeHumidity: 50,
      metabolicRate: 1.2,
      clothingInsulation: 0.5,
    });
    expect(pmv).toBeGreaterThan(1.5);
  });

  it('should calculate PPD from PMV correctly', () => {
    const ppd0 = calculatePPD(0);
    // At PMV=0, PPD should be minimum (5%)
    expect(ppd0).toBeCloseTo(5, 0.5);

    const ppd2 = calculatePPD(2.0);
    expect(ppd2).toBeGreaterThan(50); // High dissatisfaction
  });

  it('should evaluate full comfort metrics', () => {
    const result = evaluateComfort({
      airTemp: 26.5,
      meanRadiantTemp: 26.5,
      airVelocity: 0.15,
      relativeHumidity: 50,
      metabolicRate: 1.2,
      clothingInsulation: 0.5,
    });
    expect(result).toHaveProperty('pmv');
    expect(result).toHaveProperty('ppd');
    expect(result).toHaveProperty('category');
    expect(result).toHaveProperty('sensation');
    expect(result.isComfortable).toBe(true);
  });

  it('should find optimal setpoint using binary search', () => {
    const optimal = findOptimalSetpoint({
      airVelocity: 0.15,
      relativeHumidity: 50,
      metabolicRate: 1.2,
      clothingInsulation: 0.5,
    });
    // Optimal summer setpoint for 0.5 clo is around 26-28°C
    expect(optimal).toBeGreaterThan(25.0);
    expect(optimal).toBeLessThan(29.0);
  });

  it('should calculate adaptive comfort limits per NBC 2016', () => {
    const runningMean = 30; // High outdoor temp in Jaipur summer
    const range = adaptiveComfortRange(runningMean);
    // Neutral temperature = 0.54 * 30 + 12.9 = 16.2 + 12.9 = 29.1°C
    expect(range.neutral).toBeCloseTo(29.1, 0.1);
    expect(range.lower).toBeCloseTo(29.1 - 3.5, 0.1);
    expect(range.upper).toBeCloseTo(29.1 + 3.5, 0.1);
  });
});

describe('Carbon Model', () => {
  it('should fetch correct grid carbon intensity by hour', () => {
    // Hour 0 is coal-heavy night (820)
    expect(getGridCarbonIntensity(0)).toBe(820);
    // Hour 12 is solar peak (430)
    expect(getGridCarbonIntensity(12)).toBe(430);
  });

  it('should forecast future carbon intensity', () => {
    const forecast = getCarbonForecast(10, 3);
    expect(forecast.length).toBe(3);
    // Forecasted hours: 11, 12, 13
    expect(forecast[0]).toBe(getGridCarbonIntensity(11));
    expect(forecast[1]).toBe(getGridCarbonIntensity(12));
    expect(forecast[2]).toBe(getGridCarbonIntensity(13));
  });

  it('should calculate emissions and solar offsets in kgCO2', () => {
    // 10 kWh energy consumption at hour 0 (820 gCO2/kWh) -> 8.2 kgCO2
    const emissions = calculateEmissions(10, 0);
    expect(emissions).toBeCloseTo(8.2, 0.01);

    // 15 kWh solar generated at hour 12 (430 gCO2/kWh) -> 6.45 kgCO2 offset
    const offset = calculateSolarOffset(15, 12);
    expect(offset).toBeCloseTo(6.45, 0.01);
  });

  it('should evaluate budget breach situations', () => {
    const currentEmissions = 75; // Budget is 80
    const check1 = wouldBreachBudget(currentEmissions, 1, 12); // small energy, won't breach
    expect(check1.breaches).toBe(false);
    expect(check1.headroom).toBeGreaterThan(0);

    const check2 = wouldBreachBudget(currentEmissions, 20, 0); // large energy, will breach
    expect(check2.breaches).toBe(true);
    expect(check2.headroom).toBeLessThan(0);
  });

  it('should find low-carbon windows sorted by carbon intensity', () => {
    const windows = findLowCarbonWindows(8, 2, 8);
    expect(windows.length).toBe(7);
    // The first window should have lower avg intensity than the last
    expect(windows[0].avgIntensity).toBeLessThanOrEqual(windows[6].avgIntensity);
  });
});

describe('Thermal Model (RC Network)', () => {
  it('should increase temperature in warm outdoor conditions without HVAC', () => {
    const T_init = 24.0;
    const T_outdoor = 42.0; // very hot outdoor (Jaipur summer)
    
    const T_new = stepThermalModel(DEFAULT_THERMAL_PARAMS, {
      T_zone: T_init,
      T_outdoor,
      Q_hvac: 0,
      solarIrradiance: 500,
      occupants: 5,
      lightingPower: 8,
      equipmentPower: 12,
      dt: 3600, // 1 hour step
    });

    // Without HVAC, in hot sun and outdoor, zone temperature must rise
    expect(T_new).toBeGreaterThan(T_init);
  });

  it('should decrease temperature when HVAC cooling is active', () => {
    const T_init = 27.0;
    const T_outdoor = 35.0;

    const T_new = stepThermalModel(DEFAULT_THERMAL_PARAMS, {
      T_zone: T_init,
      T_outdoor,
      Q_hvac: -15000, // Strong HVAC cooling power
      solarIrradiance: 200,
      occupants: 2,
      lightingPower: 4,
      equipmentPower: 6,
      dt: 3600,
    });

    // Strong HVAC cooling should overpower internal/outdoor loads and lower the temperature
    expect(T_new).toBeLessThan(T_init);
  });

  it('should estimate HVAC power correctly', () => {
    const estimatedPower = estimateHVACPower(
      DEFAULT_THERMAL_PARAMS,
      24.0, // target
      38.0, // outdoor
      600,  // solar
      4,    // occupants
      8,    // lighting
      10    // equipment
    );
    // Since outdoor is 38°C and there is solar/internal load, estimated cooling power
    // (negative heat flow) should be needed
    expect(estimatedPower).toBeLessThan(0);
  });
});
