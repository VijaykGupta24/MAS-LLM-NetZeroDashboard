/**
 * Carbon Model — Grid carbon intensity and net-zero budget tracking
 * for Rajasthan DISCOM (Jaipur).
 *
 * Uses time-of-use carbon intensity based on India's grid mix data
 * and Rajasthan's renewable energy penetration.
 */

/**
 * Hourly carbon intensity of Rajasthan grid (gCO₂/kWh).
 * Based on typical Indian grid mix with higher renewable share during daytime.
 * Night: more coal/gas heavy → higher intensity
 * Day: solar generation offsets → lower intensity
 */
const HOURLY_CARBON_INTENSITY: number[] = [
  820, 830, 840, 845, 840, 830, // 00:00-05:00 (coal-heavy baseload)
  780, 700, 620, 540, 480, 450, // 06:00-11:00 (solar ramp-up)
  430, 420, 430, 460, 520, 600, // 12:00-17:00 (solar peak then decline)
  700, 760, 800, 820, 830, 825, // 18:00-23:00 (evening peak, back to coal)
];

export interface CarbonBudget {
  /** Daily carbon budget (kgCO₂) */
  dailyBudget: number;
  /** Monthly carbon budget (kgCO₂) */
  monthlyBudget: number;
  /** Annual carbon budget (kgCO₂) */
  annualBudget: number;
}

export interface CarbonState {
  /** Current hour's grid carbon intensity (gCO₂/kWh) */
  currentIntensity: number;
  /** Cumulative daily carbon emissions (kgCO₂) */
  dailyEmissions: number;
  /** Cumulative monthly carbon emissions (kgCO₂) */
  monthlyEmissions: number;
  /** Daily budget remaining (kgCO₂) */
  dailyRemaining: number;
  /** Daily budget utilization (0-1) */
  dailyUtilization: number;
  /** Monthly budget utilization (0-1) */
  monthlyUtilization: number;
  /** Net-zero compliant (daily utilization < 1.0) */
  isCompliant: boolean;
  /** Carbon intensity forecast for next 6 hours */
  forecast: number[];
}

/** Default carbon budget for a 200m² NZEB office building */
export const DEFAULT_CARBON_BUDGET: CarbonBudget = {
  dailyBudget: 80,        // ~80 kgCO₂/day for net-zero target
  monthlyBudget: 2400,    // ~80 * 30
  annualBudget: 29200,    // ~80 * 365
};

/**
 * Get the grid carbon intensity for a given hour (0-23).
 */
export function getGridCarbonIntensity(hour: number): number {
  return HOURLY_CARBON_INTENSITY[Math.floor(hour) % 24];
}

/**
 * Get carbon intensity forecast for the next N hours.
 */
export function getCarbonForecast(currentHour: number, hours: number = 6): number[] {
  const forecast: number[] = [];
  for (let i = 1; i <= hours; i++) {
    forecast.push(getGridCarbonIntensity(currentHour + i));
  }
  return forecast;
}

/**
 * Calculate carbon emissions from energy consumption.
 * @param energyKwh Energy consumed (kWh)
 * @param hour Hour of day (0-23)
 * @returns Carbon emissions in kgCO₂
 */
export function calculateEmissions(energyKwh: number, hour: number): number {
  const intensity = getGridCarbonIntensity(hour);
  return (energyKwh * intensity) / 1000; // Convert gCO₂ to kgCO₂
}

/**
 * Calculate carbon offset from on-site solar generation.
 * @param solarKwh Solar energy generated (kWh)
 * @param hour Hour of day (0-23)
 * @returns Carbon offset in kgCO₂
 */
export function calculateSolarOffset(solarKwh: number, hour: number): number {
  // Solar displaces grid electricity at that hour's carbon intensity
  const intensity = getGridCarbonIntensity(hour);
  return (solarKwh * intensity) / 1000;
}

/**
 * Check if a proposed energy action would breach the carbon budget.
 */
export function wouldBreachBudget(
  currentDailyEmissions: number,
  proposedEnergyKwh: number,
  hour: number,
  budget: CarbonBudget = DEFAULT_CARBON_BUDGET
): { breaches: boolean; projectedUtilization: number; headroom: number } {
  const additionalEmissions = calculateEmissions(proposedEnergyKwh, hour);
  const projected = currentDailyEmissions + additionalEmissions;
  const utilization = projected / budget.dailyBudget;
  const headroom = budget.dailyBudget - projected;

  return {
    breaches: projected > budget.dailyBudget,
    projectedUtilization: utilization,
    headroom,
  };
}

/**
 * Find the optimal hours for high-energy operations (lowest carbon intensity).
 */
export function findLowCarbonWindows(
  currentHour: number,
  windowSize: number = 2,
  lookAhead: number = 12
): Array<{ startHour: number; avgIntensity: number }> {
  const windows: Array<{ startHour: number; avgIntensity: number }> = [];

  for (let i = 0; i <= lookAhead - windowSize; i++) {
    let totalIntensity = 0;
    for (let j = 0; j < windowSize; j++) {
      totalIntensity += getGridCarbonIntensity(currentHour + i + j);
    }
    windows.push({
      startHour: (currentHour + i) % 24,
      avgIntensity: totalIntensity / windowSize,
    });
  }

  return windows.sort((a, b) => a.avgIntensity - b.avgIntensity);
}

/**
 * Compute the current carbon state given inputs.
 */
export function computeCarbonState(
  hour: number,
  dailyEmissions: number,
  monthlyEmissions: number,
  budget: CarbonBudget = DEFAULT_CARBON_BUDGET
): CarbonState {
  const currentIntensity = getGridCarbonIntensity(hour);
  const dailyRemaining = Math.max(0, budget.dailyBudget - dailyEmissions);
  const dailyUtilization = dailyEmissions / budget.dailyBudget;
  const monthlyUtilization = monthlyEmissions / budget.monthlyBudget;

  return {
    currentIntensity,
    dailyEmissions,
    monthlyEmissions,
    dailyRemaining,
    dailyUtilization,
    monthlyUtilization,
    isCompliant: dailyUtilization <= 1.0,
    forecast: getCarbonForecast(hour, 6),
  };
}
