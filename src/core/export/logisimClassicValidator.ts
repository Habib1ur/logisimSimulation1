import type { Circuit } from '../circuit/netlist';
import { LOGISIM_COMPONENT_MAP } from './logisimComponentMap';

export interface ValidationReport {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateLogisimClassicCircuit(circuit: Circuit): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  const { components, wires } = circuit;

  // 1. Structural checks
  if (components.length === 0) {
    errors.push('The circuit has no components.');
  }

  const inputs = components.filter((c) => c.type === 'input');
  if (inputs.length === 0) {
    warnings.push('The circuit contains no input variables (e.g. A, B).');
  }

  const outputs = components.filter((c) => c.type === 'output');
  if (outputs.length === 0) {
    errors.push('The circuit has no output pin (e.g. F). Logisim requires at least one output.');
  }

  // 2. Snap to grid check
  components.forEach((comp) => {
    if (comp.x % 10 !== 0 || comp.y % 10 !== 0) {
      warnings.push(
        `Component "${comp.label || comp.type}" at (${comp.x}, ${comp.y}) is not snapped to the 10-unit grid.`
      );
    }
  });

  // 3. Overlap check
  const locMap = new Set<string>();
  components.forEach((comp) => {
    const key = `${comp.x},${comp.y}`;
    if (locMap.has(key)) {
      warnings.push(`Multiple components are overlapping at coordinates (${comp.x}, ${comp.y}).`);
    } else {
      locMap.add(key);
    }
  });

  // 4. Compatibility checks
  components.forEach((comp) => {
    const mapDef = LOGISIM_COMPONENT_MAP[comp.type];
    if (!mapDef) {
      errors.push(`Component type "${comp.type}" is unsupported in Logisim Classic 2.7.1.`);
    }
  });

  // 5. Connectivity checks (floating wires/pins)
  components.forEach((comp) => {
    if (comp.type === 'input' || comp.type === 'constant') {
      // Inputs/constants shouldn't have incoming wires, but should have outgoing wires
      const outgoing = wires.filter((w) => w.from.componentId === comp.id);
      if (outgoing.length === 0) {
        warnings.push(`Input "${comp.label || comp.id}" is not connected to any logic gates.`);
      }
    } else if (comp.type === 'output') {
      // Outputs should have an incoming wire
      const incoming = wires.filter((w) => w.to.componentId === comp.id);
      if (incoming.length === 0) {
        errors.push(`Output pin "${comp.label}" is floating (no incoming wire connected).`);
      }
    } else {
      // Gates: should have incoming wires on all inputs, and outgoing wires
      for (let i = 0; i < comp.inputsCount; i++) {
        const incoming = wires.find((w) => w.to.componentId === comp.id && w.to.pinIndex === i);
        if (!incoming) {
          warnings.push(
            `Gate "${comp.type}" (${comp.id}) has an unconnected input pin at index ${i}.`
          );
        }
      }
      const outgoing = wires.filter((w) => w.from.componentId === comp.id);
      if (outgoing.length === 0) {
        warnings.push(`The output of gate "${comp.type}" (${comp.id}) is not connected to anything.`);
      }
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}
