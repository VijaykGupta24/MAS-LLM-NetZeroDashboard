/**
 * State History — Ring buffer of building states for temporal analysis.
 * Stores up to 168 states (7 simulated days at 1-hour resolution).
 */

import { BuildingState } from './DigitalTwinState';

const MAX_HISTORY = 168; // 7 days × 24 hours

export class StateHistory {
  private buffer: BuildingState[] = [];
  private pointer: number = 0;
  private isFull: boolean = false;

  push(state: BuildingState): void {
    if (this.buffer.length < MAX_HISTORY) {
      this.buffer.push(state);
    } else {
      this.buffer[this.pointer] = state;
      this.isFull = true;
    }
    this.pointer = (this.pointer + 1) % MAX_HISTORY;
  }

  /** Get all states in chronological order. */
  getAll(): BuildingState[] {
    if (!this.isFull) return [...this.buffer];
    // When full, reorder from oldest to newest
    return [
      ...this.buffer.slice(this.pointer),
      ...this.buffer.slice(0, this.pointer),
    ];
  }

  /** Get the last N states. */
  getLast(n: number): BuildingState[] {
    const all = this.getAll();
    return all.slice(Math.max(0, all.length - n));
  }

  /** Get the most recent state. */
  getLatest(): BuildingState | undefined {
    if (this.buffer.length === 0) return undefined;
    const idx = this.isFull
      ? (this.pointer - 1 + MAX_HISTORY) % MAX_HISTORY
      : this.buffer.length - 1;
    return this.buffer[idx];
  }

  /** Get states from the last N simulated hours. */
  getLastHours(hours: number): BuildingState[] {
    const all = this.getAll();
    if (all.length === 0) return [];
    const latestTime = all[all.length - 1].timestamp;
    const cutoff = latestTime - hours * 3600 * 1000; // Approximate
    return all.filter(s => s.timestamp >= cutoff);
  }

  /** Extract a time series for a specific metric. */
  getTimeSeries(
    extractor: (state: BuildingState) => number,
    lastN?: number
  ): Array<{ hour: number; day: number; value: number }> {
    const states = lastN ? this.getLast(lastN) : this.getAll();
    return states.map(s => ({
      hour: s.simulatedHour,
      day: s.simulatedDay,
      value: extractor(s),
    }));
  }

  /** Get average zone temperature over last N states. */
  getAverageZoneTemp(zoneId: string, lastN: number = 24): number {
    const states = this.getLast(lastN);
    if (states.length === 0) return 0;
    const sum = states.reduce((acc, s) => {
      const zone = s.zones.find(z => z.id === zoneId);
      return acc + (zone?.temperature ?? 0);
    }, 0);
    return sum / states.length;
  }

  /** Get peak energy demand over last N states. */
  getPeakDemand(lastN: number = 24): number {
    const states = this.getLast(lastN);
    return Math.max(...states.map(s => s.energy.currentDemand), 0);
  }

  /** Get total energy consumption over last N states. */
  getTotalConsumption(lastN: number = 24): number {
    const states = this.getLast(lastN);
    return states.reduce((sum, s) => sum + s.energy.currentDemand / 1000, 0); // kWh approximation
  }

  /** Get count of stored states. */
  get length(): number {
    return this.isFull ? MAX_HISTORY : this.buffer.length;
  }

  /** Clear all history. */
  clear(): void {
    this.buffer = [];
    this.pointer = 0;
    this.isFull = false;
  }
}
