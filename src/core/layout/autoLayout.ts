import type { Circuit, Component, Wire } from '../circuit/netlist';

// Helper to get component output pin coordinate
export function getOutputPinCoords(comp: Component, _gateSize = 50): { x: number; y: number } {
  // In Logisim, components face East by default (outputs on east side)
  // The coordinate of the component is its output pin location.
  return { x: comp.x, y: comp.y };
}

// Helper to get component input pin coordinates
export function getInputPinCoords(
  comp: Component,
  pinIndex: number,
  gateSize = 50
): { x: number; y: number } {
  const { x, y, type, inputsCount } = comp;

  if (type === 'output') {
    // Output pin has 1 input on the West side at the coordinate
    return { x, y };
  }

  if (type === 'not') {
    // NOT gate has 1 input on the West side, offset by 30 (default Logisim size for NOT)
    return { x: x - 30, y };
  }

  // Multi-input gates (and, or, xor, nand, nor, xnor)
  // Offset is usually equal to gateSize (default 50)
  const offset = gateSize;
  const westX = x - offset;

  const maxOffset = gateSize === 30 ? 10 : gateSize === 70 ? 30 : 20;

  if (inputsCount === 2) {
    return {
      x: westX,
      y: pinIndex === 0 ? y - maxOffset : y + maxOffset,
    };
  }

  if (inputsCount === 3) {
    if (pinIndex === 0) return { x: westX, y: y - maxOffset };
    if (pinIndex === 1) return { x: westX, y: y };
    return { x: westX, y: y + maxOffset };
  }

  if (inputsCount === 4) {
    if (pinIndex === 0) return { x: westX, y: y - maxOffset };
    if (pinIndex === 1) return { x: westX, y: y - 10 };
    if (pinIndex === 2) return { x: westX, y: y + 10 };
    return { x: westX, y: y + maxOffset };
  }

  if (inputsCount === 5) {
    if (pinIndex === 0) return { x: westX, y: y - maxOffset };
    if (pinIndex === 1) return { x: westX, y: y - 10 };
    if (pinIndex === 2) return { x: westX, y: y };
    if (pinIndex === 3) return { x: westX, y: y + 10 };
    return { x: westX, y: y + maxOffset };
  }

  // Fallback for more inputs
  const spacing = 10;
  const startY = y - ((inputsCount - 1) * spacing) / 2;
  return {
    x: westX,
    y: Math.round((startY + pinIndex * spacing) / 10) * 10,
  };
}

export function autoLayoutCircuit(
  circuit: Circuit,
  gateSize = 50,
  columnSpacing = 240,
  rowSpacing = 80
): Circuit {
  const components = circuit.components.map((c) => ({ ...c }));
  const wires = circuit.wires.map((w) => ({ ...w }));

  if (components.length === 0) {
    return circuit;
  }

  // 1. Calculate topological depth for each component
  const depths: Record<string, number> = {};

  function getDepth(compId: string): number {
    if (depths[compId] !== undefined) {
      return depths[compId];
    }

    const comp = components.find((c) => c.id === compId);
    if (!comp) {
      return 0;
    }

    if (comp.type === 'input' || comp.type === 'constant') {
      depths[compId] = 0;
      return 0;
    }

    // Find components feeding into this one
    let maxSrcDepth = 0;
    const inputWires = wires.filter((w) => w.to.componentId === compId);
    inputWires.forEach((w) => {
      maxSrcDepth = Math.max(maxSrcDepth, getDepth(w.from.componentId));
    });

    const depth = maxSrcDepth + 1;
    depths[compId] = depth;
    return depth;
  }

  // Calculate depths for all components
  components.forEach((c) => getDepth(c.id));

  // Determine max depth
  let maxDepth = 0;
  components.forEach((c) => {
    maxDepth = Math.max(maxDepth, depths[c.id] || 0);
  });

  // Group components by depth
  const depthGroups: Record<number, Component[]> = {};
  for (let d = 0; d <= maxDepth; d++) {
    depthGroups[d] = [];
  }
  components.forEach((c) => {
    const d = depths[c.id] || 0;
    depthGroups[d].push(c);
  });

  // 2. Position components by depth layer
  // Layer 0: Inputs and constants on the left
  const layer0 = depthGroups[0] || [];
  const startX = 100;
  const startY = 100;

  layer0.forEach((comp, idx) => {
    comp.x = startX;
    comp.y = startY + idx * rowSpacing;
  });

  // Layer 1 to N: Gates and outputs
  for (let d = 1; d <= maxDepth; d++) {
    const group = depthGroups[d] || [];
    const colX = startX + d * columnSpacing;

    // First pass: compute target Y as average of input Ys
    const targets = group.map((comp) => {
      const inputWires = wires.filter((w) => w.to.componentId === comp.id);
      let ySum = 0;
      let count = 0;

      inputWires.forEach((w) => {
        const src = components.find((c) => c.id === w.from.componentId);
        if (src) {
          ySum += src.y;
          count++;
        }
      });

      const targetY = count > 0 ? ySum / count : startY;
      return { comp, targetY };
    });

    // Sort group by target Y
    targets.sort((a, b) => a.targetY - b.targetY);

    // Position gates, preventing overlap (spacing of at least rowSpacing)
    let lastY = 0;
    targets.forEach((t, idx) => {
      let finalY = Math.round(t.targetY / 10) * 10;
      if (idx > 0 && finalY < lastY + rowSpacing) {
        finalY = lastY + rowSpacing;
      }
      t.comp.x = colX;
      t.comp.y = finalY;
      lastY = finalY;
    });
  }

  // 3. Group and sort bent wires by their source column layer for channel routing
  const channelWires: Record<number, Wire[]> = {};
  
  wires.forEach((wire) => {
    const fromComp = components.find((c) => c.id === wire.from.componentId);
    const toComp = components.find((c) => c.id === wire.to.componentId);
    if (fromComp && toComp && fromComp.y !== toComp.y) {
      const d1 = depths[fromComp.id] || 0;
      if (!channelWires[d1]) {
        channelWires[d1] = [];
      }
      channelWires[d1].push(wire);
    }
  });

  // Sort wires in each channel to prevent crossings (by target Y, then source Y)
  Object.keys(channelWires).forEach((key) => {
    const d1 = parseInt(key);
    channelWires[d1].sort((a, b) => {
      const aTo = components.find((c) => c.id === a.to.componentId)!;
      const bTo = components.find((c) => c.id === b.to.componentId)!;
      if (aTo.y !== bTo.y) return aTo.y - bTo.y;
      
      const aFrom = components.find((c) => c.id === a.from.componentId)!;
      const bFrom = components.find((c) => c.id === b.from.componentId)!;
      return aFrom.y - bFrom.y;
    });
  });

  // 4. Compute Orthogonal Wires with Channel Routing
  wires.forEach((wire) => {
    const fromComp = components.find((c) => c.id === wire.from.componentId);
    const toComp = components.find((c) => c.id === wire.to.componentId);

    if (fromComp && toComp) {
      const start = getOutputPinCoords(fromComp, gateSize);
      const end = getInputPinCoords(toComp, wire.to.pinIndex, gateSize);

      // Snap start and end to grid
      const x1 = Math.round(start.x / 10) * 10;
      const y1 = Math.round(start.y / 10) * 10;
      const x2 = Math.round(end.x / 10) * 10;
      const y2 = Math.round(end.y / 10) * 10;

      if (y1 === y2) {
        // Straight horizontal wire
        wire.points = [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ];
      } else {
        // Get index in channel routing
        const d1 = depths[fromComp.id] || 0;
        const channelList = channelWires[d1] || [];
        const wireIdx = channelList.findIndex((w) => w.id === wire.id);
        const idx = wireIdx !== -1 ? wireIdx : 0;

        // Channel routing logic
        const startOffset = 30; // units to the right of output pin to start vertical channel
        const maxSlots = Math.floor((x2 - 10 - (x1 + startOffset)) / 10);
        
        let xm = x1 + startOffset + idx * 10;
        if (maxSlots > 0) {
          xm = x1 + startOffset + ((idx % maxSlots) * 10);
        } else {
          // Fallback if target is too close
          xm = Math.round((x1 + x2) / 2 / 10) * 10;
          if (xm <= x1) xm = x1 + 20;
          if (xm >= x2) xm = x2 - 20;
        }

        wire.points = [
          { x: x1, y: y1 },
          { x: xm, y: y1 },
          { x: xm, y: y2 },
          { x: x2, y: y2 },
        ];
      }
    }
  });

  // Reassign modified lists back to circuit structure
  return {
    components,
    wires,
  };
}
