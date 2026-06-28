import type { Circuit } from '../circuit/netlist';

export function evaluateCircuit(
  circuit: Circuit,
  inputStates: Record<string, number> // Map of input componentId -> value (0 or 1)
): Circuit {
  // Create deep copy of components and wires to avoid mutations
  const components = circuit.components.map((c) => ({ ...c }));
  const wires = circuit.wires.map((w) => ({ ...w }));

  const memo: Record<string, number> = {};

  // Find component by ID in copy list
  function findComponent(id: string): typeof components[0] | undefined {
    return components.find((c) => c.id === id);
  }

  // Recursive evaluator
  function evaluateNode(compId: string): number {
    if (memo[compId] !== undefined) {
      return memo[compId];
    }

    const comp = findComponent(compId);
    if (!comp) {
      return 0;
    }

    // 1. Inputs and Constants
    if (comp.type === 'input') {
      const val = inputStates[compId] !== undefined ? inputStates[compId] : comp.value;
      comp.value = val;
      memo[compId] = val;
      return val;
    }

    if (comp.type === 'constant') {
      const val = comp.constantValue ? 1 : 0;
      comp.value = val;
      memo[compId] = val;
      return val;
    }

    // 2. Fetch all input pin values for the gate by tracing wires
    const gateInputs: number[] = Array(comp.inputsCount).fill(0);

    for (let i = 0; i < comp.inputsCount; i++) {
      // Find the wire entering this input port
      const wireIndex = wires.findIndex(
        (w) => w.to.componentId === compId && w.to.pinIndex === i
      );

      if (wireIndex !== -1) {
        const wire = wires[wireIndex];
        // Evaluate the component supplying value to this wire
        const sourceVal = evaluateNode(wire.from.componentId);

        // Update wire simulation value
        wires[wireIndex].value = sourceVal;
        gateInputs[i] = sourceVal;
      }
    }

    // 3. Compute component logic
    let result = 0;
    switch (comp.type) {
      case 'not':
        result = gateInputs[0] === 1 ? 0 : 1;
        break;
      case 'and':
        result = gateInputs.length > 0 && gateInputs.every((v) => v === 1) ? 1 : 0;
        break;
      case 'or':
        result = gateInputs.some((v) => v === 1) ? 1 : 0;
        break;
      case 'nand':
        result = gateInputs.length > 0 && gateInputs.every((v) => v === 1) ? 0 : 1;
        break;
      case 'nor':
        result = gateInputs.some((v) => v === 1) ? 0 : 1;
        break;
      case 'xor':
        // Parity (odd number of ones)
        result = gateInputs.filter((v) => v === 1).length % 2 === 1 ? 1 : 0;
        break;
      case 'xnor':
        // Parity inverse (even number of ones)
        result = gateInputs.filter((v) => v === 1).length % 2 === 0 ? 1 : 0;
        break;
      case 'output':
        result = gateInputs[0];
        break;
      default:
        result = 0;
    }

    comp.value = result;
    memo[compId] = result;
    return result;
  }

  // Evaluate all components (including output components)
  components.forEach((c) => {
    evaluateNode(c.id);
  });

  return { components, wires };
}
