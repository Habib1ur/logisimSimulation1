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
    return { isValid: false, errors, warnings };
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

  // 3. Close proximity and overlap checks (within 40px bounding box)
  for (let i = 0; i < components.length; i++) {
    for (let j = i + 1; j < components.length; j++) {
      const c1 = components[i];
      const c2 = components[j];
      if (Math.abs(c1.x - c2.x) < 40 && Math.abs(c1.y - c2.y) < 40) {
        warnings.push(`Overlap hazard: "${c1.label || c1.type}" and "${c2.label || c2.type}" are overlapping or too close at coordinates (${c1.x}, ${c1.y}).`);
      }
    }
  }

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
      const outgoing = wires.filter((w) => w.from.componentId === comp.id);
      if (outgoing.length === 0) {
        warnings.push(`Input "${comp.label || comp.id}" is not connected to any logic gates.`);
      }
    } else if (comp.type === 'output') {
      const incoming = wires.filter((w) => w.to.componentId === comp.id);
      if (incoming.length === 0) {
        errors.push(`Output pin "${comp.label}" is floating (no incoming wire connected).`);
      }
    } else {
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

  // 6. Wires crossing through gate bodies
  wires.forEach((wire) => {
    const pts = wire.points;
    if (!pts || pts.length < 2) return;
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];

      components.forEach((comp) => {
        if (comp.type === 'input' || comp.type === 'output' || comp.type === 'constant') return;
        if (comp.id === wire.from.componentId || comp.id === wire.to.componentId) return;

        const gateSize = 50;
        const minX = comp.x - gateSize;
        const maxX = comp.x;
        const minY = comp.y - gateSize / 2;
        const maxY = comp.y + gateSize / 2;

        if (p1.y === p2.y) {
          const segmentY = p1.y;
          const minSegX = Math.min(p1.x, p2.x);
          const maxSegX = Math.max(p1.x, p2.x);
          if (segmentY > minY && segmentY < maxY) {
            if (minSegX < maxX && maxSegX > minX) {
              warnings.push(`Wire crossing: A wire passes through the body of gate "${comp.type}" at (${comp.x}, ${comp.y}).`);
            }
          }
        } else if (p1.x === p2.x) {
          const segmentX = p1.x;
          const minSegY = Math.min(p1.y, p2.y);
          const maxSegY = Math.max(p1.y, p2.y);
          if (segmentX > minX && segmentX < maxX) {
            if (minSegY < maxY && maxSegY > minY) {
              warnings.push(`Wire crossing: A wire passes through the body of gate "${comp.type}" at (${comp.x}, ${comp.y}).`);
            }
          }
        }
      });
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
    warnings: Array.from(new Set(warnings)), // deduplicate warnings
  };
}
