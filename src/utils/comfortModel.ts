/**
 * Fanger's PMV/PPD Comfort Model
 * Implementation based on ISO 7730:2005 and ASHRAE Standard 55.
 * Adapted for Indian climate conditions per NBC 2016 guidelines.
 */

export interface ComfortInputs {
  /** Air temperature (°C) */
  airTemp: number;
  /** Mean radiant temperature (°C) — often ≈ air temp indoors */
  meanRadiantTemp: number;
  /** Relative air velocity (m/s) */
  airVelocity: number;
  /** Relative humidity (%) */
  relativeHumidity: number;
  /** Metabolic rate (met) — 1.0 seated, 1.2 office work */
  metabolicRate: number;
  /** Clothing insulation (clo) — 0.5 summer India, 1.0 winter */
  clothingInsulation: number;
}

export interface ComfortResult {
  /** Predicted Mean Vote (-3 to +3) */
  pmv: number;
  /** Predicted Percentage Dissatisfied (0-100%) */
  ppd: number;
  /** Comfort category per ISO 7730 */
  category: 'A' | 'B' | 'C' | 'Uncomfortable';
  /** Human-readable sensation */
  sensation: string;
  /** Is within acceptable comfort range? */
  isComfortable: boolean;
}

/** Default comfort inputs for a typical Indian office (summer) */
export const INDIAN_OFFICE_SUMMER: Partial<ComfortInputs> = {
  airVelocity: 0.15,
  relativeHumidity: 50,
  metabolicRate: 1.2,      // Seated office work
  clothingInsulation: 0.5, // Light Indian office attire (summer)
};

/** Default comfort inputs for a typical Indian office (winter) */
export const INDIAN_OFFICE_WINTER: Partial<ComfortInputs> = {
  airVelocity: 0.1,
  relativeHumidity: 40,
  metabolicRate: 1.2,
  clothingInsulation: 1.0,
};

/**
 * Calculate Predicted Mean Vote (PMV) using the Fanger model.
 * Simplified but accurate implementation.
 */
export function calculatePMV(inputs: ComfortInputs): number {
  const {
    airTemp: ta,
    meanRadiantTemp: tr,
    airVelocity: v,
    relativeHumidity: rh,
    metabolicRate: M,
    clothingInsulation: Icl,
  } = inputs;

  // Convert metabolic rate from met to W/m²
  const MW = M * 58.15;
  // External work (assumed 0 for office)
  const W = 0;

  // Clothing surface area factor
  const fcl = Icl <= 0.078
    ? 1.0 + 1.29 * Icl
    : 1.05 + 0.645 * Icl;

  // Clothing insulation in m²·K/W
  const IclSI = Icl * 0.155;

  // Water vapor partial pressure (Pa)
  const pa = (rh / 100) * 610.7 * Math.pow(10, (7.5 * ta) / (237.3 + ta));

  // Convective heat transfer coefficient
  const hc_natural = 2.38 * Math.pow(Math.abs(35.7 - 0.028 * (MW - W) - ta), 0.25);
  const hc_forced = 12.1 * Math.sqrt(v);
  const hc = Math.max(hc_natural, hc_forced);

  // Iteratively solve for clothing surface temperature (tcl)
  let tcl = 35.7 - 0.028 * (MW - W);
  for (let i = 0; i < 50; i++) {
    const tcl_new =
      35.7 -
      0.028 * (MW - W) -
      IclSI *
        (3.96e-8 * fcl * (Math.pow(tcl + 273, 4) - Math.pow(tr + 273, 4)) +
          fcl * hc * (tcl - ta));
    if (Math.abs(tcl_new - tcl) < 0.001) break;
    tcl = tcl_new;
  }

  // Heat loss components
  const HL1 = 3.05e-3 * (5733 - 6.99 * (MW - W) - pa); // Skin diffusion
  const HL2 = MW > 58.15 ? 0.42 * (MW - W - 58.15) : 0; // Sweating
  const HL3 = 1.7e-5 * MW * (5867 - pa);                  // Latent respiration
  const HL4 = 0.0014 * MW * (34 - ta);                     // Dry respiration
  const HL5 = 3.96e-8 * fcl * (Math.pow(tcl + 273, 4) - Math.pow(tr + 273, 4)); // Radiation
  const HL6 = fcl * hc * (tcl - ta);                       // Convection

  // Thermal sensation transfer coefficient
  const TS = 0.303 * Math.exp(-0.036 * MW) + 0.028;

  // PMV
  const pmv = TS * (MW - W - HL1 - HL2 - HL3 - HL4 - HL5 - HL6);

  return Math.max(-3, Math.min(3, pmv));
}

/**
 * Calculate Predicted Percentage Dissatisfied (PPD) from PMV.
 */
export function calculatePPD(pmv: number): number {
  const ppd = 100 - 95 * Math.exp(-0.03353 * Math.pow(pmv, 4) - 0.2179 * Math.pow(pmv, 2));
  return Math.max(5, Math.min(100, ppd));
}

/**
 * Map PMV to thermal sensation string.
 */
function pmvToSensation(pmv: number): string {
  if (pmv <= -2.5) return 'Cold';
  if (pmv <= -1.5) return 'Cool';
  if (pmv <= -0.5) return 'Slightly Cool';
  if (pmv <= 0.5) return 'Neutral';
  if (pmv <= 1.5) return 'Slightly Warm';
  if (pmv <= 2.5) return 'Warm';
  return 'Hot';
}

/**
 * Determine comfort category per ISO 7730.
 */
function pmvToCategory(pmv: number): 'A' | 'B' | 'C' | 'Uncomfortable' {
  const absPmv = Math.abs(pmv);
  if (absPmv <= 0.2) return 'A';  // PPD < 6%
  if (absPmv <= 0.5) return 'B';  // PPD < 10%
  if (absPmv <= 0.7) return 'C';  // PPD < 15%
  return 'Uncomfortable';
}

/**
 * Full comfort evaluation.
 */
export function evaluateComfort(inputs: ComfortInputs): ComfortResult {
  const pmv = calculatePMV(inputs);
  const ppd = calculatePPD(pmv);
  const category = pmvToCategory(pmv);
  const sensation = pmvToSensation(pmv);
  const isComfortable = Math.abs(pmv) <= 0.7; // Category C or better

  return { pmv, ppd, category, sensation, isComfortable };
}

/**
 * Find the optimal setpoint temperature for comfort.
 * Binary search for PMV ≈ 0.
 */
export function findOptimalSetpoint(
  baseInputs: Omit<ComfortInputs, 'airTemp' | 'meanRadiantTemp'>,
  minTemp: number = 18,
  maxTemp: number = 30
): number {
  let lo = minTemp;
  let hi = maxTemp;

  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    const pmv = calculatePMV({ ...baseInputs, airTemp: mid, meanRadiantTemp: mid });
    if (pmv > 0) {
      hi = mid; // Too warm, lower temp
    } else {
      lo = mid; // Too cool, raise temp
    }
  }

  return Math.round(((lo + hi) / 2) * 10) / 10;
}

/**
 * Adaptive comfort model for Indian climate (per NBC 2016).
 * Uses outdoor running mean temperature to determine acceptable indoor range.
 */
export function adaptiveComfortRange(
  outdoorRunningMean: number
): { lower: number; upper: number; neutral: number } {
  // Neutral temperature: T_n = 0.54 * T_rm + 12.9 (de Dear & Brager 2002, adapted for India)
  const neutral = 0.54 * outdoorRunningMean + 12.9;
  // 80% acceptability band: ±3.5°C
  return {
    neutral: Math.round(neutral * 10) / 10,
    lower: Math.round((neutral - 3.5) * 10) / 10,
    upper: Math.round((neutral + 3.5) * 10) / 10,
  };
}
