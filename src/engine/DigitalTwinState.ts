/**
 * Digital Twin State — Central building state definition
 * This is the single source of truth that all agents read from
 * and the governance layer writes to.
 */

export interface ZoneState {
  id: string;
  name: string;
  temperature: number;        // °C
  humidity: number;            // %
  occupancy: number;           // number of people
  targetTemperature: number;   // HVAC setpoint °C
  pmv: number;                 // Predicted Mean Vote
  ppd: number;                 // Predicted % Dissatisfied
  lightingLevel: number;       // 0-100%
  hvacMode: 'cooling' | 'heating' | 'off' | 'fan_only';
  hvacPower: number;           // Current HVAC power draw (W)
  isOccupied: boolean;
}

export interface HVACState {
  mode: 'cooling' | 'heating' | 'auto' | 'off';
  compressorLoad: number;     // 0-100%
  supplyAirTemp: number;      // °C
  returnAirTemp: number;      // °C
  totalPower: number;         // W
  cop: number;                // Coefficient of Performance
  efficiency: number;         // 0-1 (degrades over time)
  runtimeHours: number;       // cumulative
  lastMaintenanceHours: number;
}

export interface EnergyState {
  currentDemand: number;       // W (total building)
  hvacDemand: number;          // W
  lightingDemand: number;      // W
  equipmentDemand: number;     // W
  solarGeneration: number;     // W
  netDemand: number;           // W (demand - solar)
  dailyConsumption: number;    // kWh (cumulative today)
  monthlyConsumption: number;  // kWh (cumulative this month)
  gridImport: number;          // W (from grid)
  batteryCharge: number;       // 0-100%
  batteryPower: number;        // W (positive = discharging)
}

export interface CarbonStateData {
  currentIntensity: number;    // gCO₂/kWh (grid)
  dailyEmissions: number;      // kgCO₂ today
  monthlyEmissions: number;    // kgCO₂ this month
  dailyBudget: number;         // kgCO₂ target
  dailyRemaining: number;      // kgCO₂ headroom
  dailyUtilization: number;    // 0-1
  isCompliant: boolean;
  solarOffset: number;         // kgCO₂ offset by solar today
}

export interface SolarState {
  irradiance: number;          // W/m² on panel surface
  panelOutput: number;         // W
  dailyGeneration: number;     // kWh today
  panelEfficiency: number;     // 0-1
  panelTemp: number;           // °C (affects efficiency)
  arrayCapacity: number;       // kW peak
}

export interface OccupancyState {
  totalOccupants: number;
  zonesOccupied: number;
  totalZones: number;
  schedule: 'pre_occupancy' | 'occupied' | 'post_occupancy' | 'unoccupied';
  predictedNextChange: number; // hours until next occupancy change
}

export interface WeatherState {
  temperature: number;         // °C outdoor
  humidity: number;            // %
  windSpeed: number;           // m/s
  windDirection: number;       // degrees
  solarIrradiance: number;    // W/m²
  cloudCover: number;          // 0-1
  condition: 'clear' | 'partly_cloudy' | 'cloudy' | 'rain' | 'dust';
}

export interface EnvelopeState {
  wallType: string;
  roofType: string;
  glassType: string;
  shadingType: string;
  orientation: string;
  wwr: number;                 // 0-100
  thermalResistanceWall: number;  // m²·K/W
  thermalResistanceRoof: number;
}

export interface BuildingState {
  timestamp: number;
  simulatedHour: number;       // 0-23.99 (simulated time of day)
  simulatedDay: number;        // day counter
  zones: ZoneState[];
  hvac: HVACState;
  energy: EnergyState;
  carbon: CarbonStateData;
  solar: SolarState;
  occupancy: OccupancyState;
  weather: WeatherState;
  envelope: EnvelopeState;
}

/**
 * Create initial default building state for MNIT Jaipur campus.
 */
export function createInitialState(): BuildingState {
  const zones: ZoneState[] = [
    { id: 'zone-1', name: 'Main Office', temperature: 28, humidity: 55, occupancy: 0, targetTemperature: 24, pmv: 0.8, ppd: 18, lightingLevel: 0, hvacMode: 'off', hvacPower: 0, isOccupied: false },
    { id: 'zone-2', name: 'Conference Room', temperature: 27, humidity: 52, occupancy: 0, targetTemperature: 24, pmv: 0.6, ppd: 13, lightingLevel: 0, hvacMode: 'off', hvacPower: 0, isOccupied: false },
    { id: 'zone-3', name: 'Lab Area', temperature: 29, humidity: 58, occupancy: 0, targetTemperature: 23, pmv: 1.1, ppd: 30, lightingLevel: 0, hvacMode: 'off', hvacPower: 0, isOccupied: false },
    { id: 'zone-4', name: 'Common Area', temperature: 30, humidity: 60, occupancy: 0, targetTemperature: 25, pmv: 1.5, ppd: 52, lightingLevel: 0, hvacMode: 'off', hvacPower: 0, isOccupied: false },
    { id: 'zone-5', name: 'Server Room', temperature: 22, humidity: 40, occupancy: 0, targetTemperature: 20, pmv: -0.3, ppd: 7, lightingLevel: 100, hvacMode: 'cooling', hvacPower: 3000, isOccupied: false },
  ];

  return {
    timestamp: Date.now(),
    simulatedHour: 6, // Start at 6 AM
    simulatedDay: 1,
    zones,
    hvac: {
      mode: 'auto',
      compressorLoad: 0,
      supplyAirTemp: 14,
      returnAirTemp: 26,
      totalPower: 3000,
      cop: 3.5,
      efficiency: 0.95,
      runtimeHours: 1200,
      lastMaintenanceHours: 800,
    },
    energy: {
      currentDemand: 3500,
      hvacDemand: 3000,
      lightingDemand: 200,
      equipmentDemand: 300,
      solarGeneration: 0,
      netDemand: 3500,
      dailyConsumption: 0,
      monthlyConsumption: 450,
      gridImport: 3500,
      batteryCharge: 85,
      batteryPower: 0,
    },
    carbon: {
      currentIntensity: 780,
      dailyEmissions: 0,
      monthlyEmissions: 320,
      dailyBudget: 80,
      dailyRemaining: 80,
      dailyUtilization: 0,
      isCompliant: true,
      solarOffset: 0,
    },
    solar: {
      irradiance: 0,
      panelOutput: 0,
      dailyGeneration: 0,
      panelEfficiency: 0.20,
      panelTemp: 25,
      arrayCapacity: 50, // 50 kW peak
    },
    occupancy: {
      totalOccupants: 0,
      zonesOccupied: 0,
      totalZones: 5,
      schedule: 'unoccupied',
      predictedNextChange: 3, // 3 hours until 9 AM
    },
    weather: {
      temperature: 28,
      humidity: 55,
      windSpeed: 2.5,
      windDirection: 225,
      solarIrradiance: 0,
      cloudCover: 0.1,
      condition: 'clear',
    },
    envelope: {
      wallType: 'AAC + Insulation',
      roofType: 'RRC + Insulation',
      glassType: 'Double Glazing(12mm)',
      shadingType: '5 Ft Shading',
      orientation: 'North',
      wwr: 30,
      thermalResistanceWall: 2.5,
      thermalResistanceRoof: 3.0,
    },
  };
}
