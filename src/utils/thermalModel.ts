/**
 * Simplified Resistance-Capacitance (RC) Thermal Network Model
 * Models zone temperature dynamics for the Digital Twin.
 *
 * Based on a single-node RC model:
 *   C * dT/dt = Q_hvac + Q_solar + Q_internal + Q_occupancy - Q_envelope
 *
 * Where Q_envelope = (T_zone - T_outdoor) / R_total
 */

export interface ThermalParams {
  /** Thermal resistance of the envelope (m²·K/W) */
  R_wall: number;
  R_roof: number;
  R_window: number;
  /** Thermal capacitance of the zone (J/K) */
  C_zone: number;
  /** Zone floor area (m²) */
  floorArea: number;
  /** Window-to-wall ratio (0-1) */
  wwr: number;
  /** Solar Heat Gain Coefficient of glazing */
  shgc: number;
}

export interface ThermalInputs {
  /** Current zone temperature (°C) */
  T_zone: number;
  /** Outdoor temperature (°C) */
  T_outdoor: number;
  /** HVAC cooling/heating power (W, negative = cooling) */
  Q_hvac: number;
  /** Solar irradiance on building surface (W/m²) */
  solarIrradiance: number;
  /** Number of occupants in zone */
  occupants: number;
  /** Lighting power density (W/m²) */
  lightingPower: number;
  /** Equipment power density (W/m²) */
  equipmentPower: number;
  /** Time step (seconds) */
  dt: number;
}

/** Default thermal parameters for a typical Jaipur office building */
export const DEFAULT_THERMAL_PARAMS: ThermalParams = {
  R_wall: 2.5,      // AAC block with insulation
  R_roof: 3.0,      // RRC + insulation
  R_window: 0.17,   // Double glazing
  C_zone: 2_500_000, // Medium thermal mass (concrete + furnishings)
  floorArea: 200,    // m²
  wwr: 0.3,         // 30% window-to-wall
  shgc: 0.35,       // Double glazed low-e
};

/**
 * Compute next zone temperature using forward Euler integration.
 */
export function stepThermalModel(
  params: ThermalParams,
  inputs: ThermalInputs
): number {
  const { R_wall, R_roof, R_window, C_zone, floorArea, wwr, shgc } = params;
  const {
    T_zone,
    T_outdoor,
    Q_hvac,
    solarIrradiance,
    occupants,
    lightingPower,
    equipmentPower,
    dt,
  } = inputs;

  // Envelope heat loss (positive = heat flows in when T_outdoor > T_zone)
  const wallArea = floorArea * 0.8; // Approximate wall area
  const windowArea = wallArea * wwr;
  const opaqueWallArea = wallArea * (1 - wwr);
  const roofArea = floorArea;

  const Q_wall = opaqueWallArea * (T_outdoor - T_zone) / R_wall;
  const Q_roof = roofArea * (T_outdoor - T_zone) / R_roof;
  const Q_window_cond = windowArea * (T_outdoor - T_zone) / R_window;

  // Solar heat gain through windows
  const Q_solar = windowArea * solarIrradiance * shgc;

  // Internal gains
  const Q_occupants = occupants * 120; // ~120 W sensible heat per person (seated office)
  const Q_lighting = floorArea * lightingPower;
  const Q_equipment = floorArea * equipmentPower;

  const Q_internal = Q_occupants + Q_lighting + Q_equipment;
  const Q_envelope = Q_wall + Q_roof + Q_window_cond;

  // Net heat flow into zone
  const Q_net = Q_hvac + Q_solar + Q_internal + Q_envelope;

  // Forward Euler: T_new = T_old + (Q_net / C_zone) * dt
  const T_new = T_zone + (Q_net / C_zone) * dt;

  return T_new;
}

/**
 * Predict zone temperature trajectory over multiple time steps.
 * Returns array of {time, temperature} pairs.
 */
export function predictTrajectory(
  params: ThermalParams,
  initialInputs: ThermalInputs,
  steps: number,
  outdoorTempFn?: (step: number) => number,
  solarFn?: (step: number) => number
): Array<{ time: number; temperature: number }> {
  const trajectory: Array<{ time: number; temperature: number }> = [];
  let currentTemp = initialInputs.T_zone;

  for (let i = 0; i < steps; i++) {
    const inputs: ThermalInputs = {
      ...initialInputs,
      T_zone: currentTemp,
      T_outdoor: outdoorTempFn ? outdoorTempFn(i) : initialInputs.T_outdoor,
      solarIrradiance: solarFn ? solarFn(i) : initialInputs.solarIrradiance,
    };
    currentTemp = stepThermalModel(params, inputs);
    trajectory.push({ time: i * initialInputs.dt, temperature: currentTemp });
  }

  return trajectory;
}

/**
 * Estimate HVAC power needed to maintain a target temperature.
 */
export function estimateHVACPower(
  params: ThermalParams,
  T_target: number,
  T_outdoor: number,
  solarIrradiance: number,
  occupants: number,
  lightingPower: number,
  equipmentPower: number
): number {
  const { R_wall, R_roof, R_window, floorArea, wwr, shgc } = params;

  const wallArea = floorArea * 0.8;
  const windowArea = wallArea * wwr;
  const opaqueWallArea = wallArea * (1 - wwr);
  const roofArea = floorArea;

  const Q_wall = opaqueWallArea * (T_outdoor - T_target) / R_wall;
  const Q_roof = roofArea * (T_outdoor - T_target) / R_roof;
  const Q_window_cond = windowArea * (T_outdoor - T_target) / R_window;
  const Q_solar = windowArea * solarIrradiance * shgc;
  const Q_occupants = occupants * 120;
  const Q_lighting = floorArea * lightingPower;
  const Q_equipment = floorArea * equipmentPower;

  // At steady state, Q_hvac must balance all other gains/losses
  // to maintain T_target: Q_hvac = -(Q_envelope + Q_solar + Q_internal)
  const Q_envelope = Q_wall + Q_roof + Q_window_cond;
  const Q_internal = Q_occupants + Q_lighting + Q_equipment;

  return -(Q_envelope + Q_solar + Q_internal);
}
