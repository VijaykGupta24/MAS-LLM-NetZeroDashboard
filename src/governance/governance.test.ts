import { describe, it, expect } from 'vitest';
import { detectConflicts, resolveConflict, DEFAULT_WEIGHTS } from './ConflictResolver';
import { GovernanceEngine } from './GovernanceEngine';
import { AgentProposal, AgentConflict } from '../agents/types';
import { createInitialState } from '../engine/DigitalTwinState';
import { ThermalComfortAgent } from '../agents/ThermalComfortAgent';
import { EnergyOptimizationAgent } from '../agents/EnergyOptimizationAgent';

describe('Conflict Detection', () => {
  it('should detect direct and temporal conflicts when agents propose opposing comfort/energy goals on setpoint', () => {
    const proposals: AgentProposal[] = [
      {
        id: 'prop-1',
        agentId: 'thermal-comfort',
        agentName: 'Thermal Comfort Agent',
        agentIcon: '🌡️',
        timestamp: Date.now(),
        action: {
          parameter: 'setpoint_temperature',
          currentValue: 24,
          proposedValue: 22, // Wants colder
          target: 'zone-1',
        },
        reason: 'Too warm',
        confidence: 0.9,
        priority: 'high',
        impact: { energyDelta: 1.5, carbonDelta: 1.2, comfortDelta: -0.5, costDelta: 12 },
        constraints: [],
        status: 'pending',
      },
      {
        id: 'prop-2',
        agentId: 'energy-opt',
        agentName: 'Energy Optimization Agent',
        agentIcon: '⚡',
        timestamp: Date.now(),
        action: {
          parameter: 'setpoint_temperature',
          currentValue: 24,
          proposedValue: 26, // Wants warmer
          target: 'zone-1',
        },
        reason: 'Save energy',
        confidence: 0.8,
        priority: 'medium',
        impact: { energyDelta: -1.2, carbonDelta: -1.0, comfortDelta: 0.4, costDelta: -10 },
        constraints: [],
        status: 'pending',
      },
    ];

    const conflicts = detectConflicts(proposals);
    // It should detect both direct conflict (setpoint conflict) and temporal conflict (comfort vs efficiency)
    expect(conflicts.length).toBe(2);
    
    const directConflict = conflicts.find(c => c.type === 'direct');
    expect(directConflict).toBeDefined();
    expect(directConflict?.involvedProposals.length).toBe(2);

    const temporalConflict = conflicts.find(c => c.type === 'temporal');
    expect(temporalConflict).toBeDefined();
  });

  it('should detect temporal conflicts comfort vs efficiency', () => {
    const proposals: AgentProposal[] = [
      {
        id: 'prop-1',
        agentId: 'thermal-comfort',
        agentName: 'Thermal Comfort Agent',
        agentIcon: '🌡️',
        timestamp: Date.now(),
        action: {
          parameter: 'setpoint_temperature',
          currentValue: 24,
          proposedValue: 21,
          target: 'zone-1',
        },
        reason: 'Optimize comfort',
        confidence: 0.9,
        priority: 'high',
        impact: { energyDelta: 2.0, carbonDelta: 1.6, comfortDelta: -0.6, costDelta: 16 },
        constraints: [],
        status: 'pending',
      },
      {
        id: 'prop-2',
        agentId: 'energy-opt',
        agentName: 'Energy Optimization Agent',
        agentIcon: '⚡',
        timestamp: Date.now(),
        action: {
          parameter: 'hvac_mode',
          currentValue: 'cooling',
          proposedValue: 'off',
          target: 'zone-1',
        },
        reason: 'Save energy',
        confidence: 0.8,
        priority: 'medium',
        impact: { energyDelta: -5.0, carbonDelta: -4.0, comfortDelta: 0.8, costDelta: -40 },
        constraints: [],
        status: 'pending',
      },
    ];

    const conflicts = detectConflicts(proposals);
    // Should flag comfort improver (comfortDelta < -0.3) vs comfort degrader (comfortDelta > 0.3)
    const temporalConflict = conflicts.find(c => c.type === 'temporal');
    expect(temporalConflict).toBeDefined();
  });
});

describe('Conflict Resolution', () => {
  it('should compromise with a weighted average for direct conflicts on temperature', () => {
    const conflict: AgentConflict = {
      id: 'conflict-1',
      timestamp: Date.now(),
      type: 'direct',
      description: 'Test direct conflict',
      involvedProposals: [
        {
          id: 'prop-1',
          agentId: 'thermal-comfort',
          agentName: 'Thermal Comfort Agent',
          agentIcon: '🌡️',
          timestamp: Date.now(),
          action: {
            parameter: 'setpoint_temperature',
            currentValue: 24,
            proposedValue: 22,
            target: 'zone-1',
          },
          reason: 'Too warm',
          confidence: 0.9,
          priority: 'high',
          impact: { energyDelta: 1.5, carbonDelta: 1.2, comfortDelta: -0.5, costDelta: 12 },
          constraints: [],
          status: 'pending',
        },
        {
          id: 'prop-2',
          agentId: 'energy-opt',
          agentName: 'Energy Optimization Agent',
          agentIcon: '⚡',
          timestamp: Date.now(),
          action: {
            parameter: 'setpoint_temperature',
            currentValue: 24,
            proposedValue: 26,
            target: 'zone-1',
          },
          reason: 'Save energy',
          confidence: 0.8,
          priority: 'medium',
          impact: { energyDelta: -1.2, carbonDelta: -1.0, comfortDelta: 0.4, costDelta: -10 },
          constraints: [],
          status: 'pending',
        },
      ],
    };

    const resolution = resolveConflict(conflict, DEFAULT_WEIGHTS);
    expect(resolution.method).toBe('compromise');
    // Compromise temperature should be somewhere in the middle, depending on weights
    const tempValue = Number(resolution.chosenAction.proposedValue);
    expect(tempValue).toBeGreaterThan(22);
    expect(tempValue).toBeLessThan(26);
  });
});

describe('Governance Engine', () => {
  it('should process a governance cycle and return decisions', () => {
    const engine = new GovernanceEngine();
    const state = createInitialState();
    const agents = [new ThermalComfortAgent(), new EnergyOptimizationAgent()];

    // Run govern
    const decision = engine.govern(state, agents);
    expect(decision).toHaveProperty('id');
    expect(decision.proposals).toBeDefined();
    expect(decision.conflicts).toBeDefined();
    expect(decision.explanation).toBeTypeOf('string');
    expect(decision.explanation.length).toBeGreaterThan(0);
  });
});
