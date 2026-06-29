import type { Circuit, Component } from '../circuit/netlist';

// ─────────────────────────────────────────────────────────────────────────────
// Pin coordinate helpers
// These return the EXACT pixel coordinate of an output/input terminal,
// taking into account the component's facing direction.
//
// Component position (comp.x, comp.y) is the CENTER anchor of the component.
// ─────────────────────────────────────────────────────────────────────────────


/** Rotate a relative offset (dx, dy) by facing direction */
function rotateOffset(
  dx: number,
  dy: number,
  facing: 'east' | 'west' | 'south' | 'north'
): { x: number; y: number } {
  switch (facing) {
    case 'east':  return { x: dx,  y: dy  };
    case 'west':  return { x: -dx, y: -dy };
    case 'south': return { x: dy,  y: dx  };  // 90° CW
    case 'north': return { x: -dy, y: -dx }; // 270° CW
  }
}

/**
 * Output pin position for a component.
 * For east-facing: output is to the RIGHT of center (positive x offset).
 */
export function getOutputPinCoords(
  comp: Component,
  _gateSize = 50,
  globalFacing: 'east' | 'west' | 'south' | 'north' = 'east'
): { x: number; y: number } {
  const facing = comp.facing || globalFacing;
  const { x, y, type } = comp;

  let dx = 0;
  let dy = 0;

  switch (type) {
    case 'input':
    case 'constant':
      // Output is at the right edge of the pin box
      dx = 0; dy = 0; // center is the connection point (as drawn in GateSvg)
      break;
    case 'output':
      // Output pins have no output terminal
      return { x, y };
    case 'not':
      dx = 0; dy = 0; // cx=0, cy=0 in SVG = center anchor
      break;
    case 'and':
    case 'or':
    case 'nand':
    case 'nor':
    case 'xor':
    case 'xnor':
    default:
      // Output dot is at cx=0, cy=0 in GateSvg (the "0" at the tip)
      dx = 0; dy = 0;
      break;
  }

  const offset = rotateOffset(dx, dy, facing);
  return { x: x + offset.x, y: y + offset.y };
}

/**
 * Input pin positions for a component.
 * For east-facing 2-input gate: inputs are to the LEFT at (-55, -10) and (-55, +10).
 * GateSvg now renders input stubs at those positions.
 */
export function getInputPinCoords(
  comp: Component,
  pinIndex: number,
  _gateSize = 50,
  globalFacing: 'east' | 'west' | 'south' | 'north' = 'east'
): { x: number; y: number } {
  const facing = comp.facing || globalFacing;
  const { x, y, type, inputsCount } = comp;

  if (type === 'output') {
    return { x, y }; // input is center anchor
  }

  if (type === 'not') {
    // Single input: at -30 east-relative
    const offset = rotateOffset(-30, 0, facing);
    return { x: x + offset.x, y: y + offset.y };
  }

  // For 2-input gates: stubs at (-55, -10) and (-55, +10) in east-facing SVG coords
  // For other counts, spread evenly
  const STUB_X = -55; // left side of stub line
  const SPACING = 20;
  const totalSpread = (inputsCount - 1) * SPACING;
  const startY = -totalSpread / 2;
  const pinY = startY + pinIndex * SPACING;

  const offset = rotateOffset(STUB_X, pinY, facing);
  return { x: x + offset.x, y: y + offset.y };
}

// ─────────────────────────────────────────────────────────────────────────────
// Auto Layout — Clean Logisim-style layout
// ─────────────────────────────────────────────────────────────────────────────

export function autoLayoutCircuit(
  circuit: Circuit,
  _gateSize = 50,
  _columnSpacing = 240,
  _rowSpacing = 80,
  circuitFlow: 'LR' | 'RL' | 'TB' | 'BT' = 'LR',
  globalGateFacing: 'east' | 'west' | 'south' | 'north' = 'east',
  multiCircuitArrangement: 'vertical' | 'horizontal' | 'grid' = 'vertical'
): Circuit {
  const components = circuit.components.map((c) => ({ ...c }));
  const wires = circuit.wires.map((w) => ({ ...w }));

  if (components.length === 0) return circuit;

  // Choose layout direction from circuitFlow
  const isVertical = circuitFlow === 'TB' || circuitFlow === 'BT';

  // Column spacing: horizontal distance between depth levels
  const COL_GAP = isVertical ? 120 : 180; // px between depth columns
  const ROW_GAP = isVertical ? 180 : 100;  // px between rows within a column

  // Starting position for circuit group 0
  const ORIGIN_X = 120;
  const ORIGIN_Y = 120;

  // Spacing between separate expression circuits
  const EXPR_GAP_X = isVertical ? 600 : 700;
  const EXPR_GAP_Y = isVertical ? 600 : 500;

  // ── Group components by expression index ──
  const sharedInputs = components.filter(c => c.exprIndex === undefined || c.exprIndex < 0);
  const exprIndices = Array.from(
    new Set(
      components
        .filter(c => c.exprIndex !== undefined && c.exprIndex >= 0)
        .map(c => c.exprIndex as number)
    )
  ).sort((a, b) => a - b);

  // Expression group origin offsets
  function getExprOrigin(exprIdx: number): { ox: number; oy: number } {
    if (multiCircuitArrangement === 'vertical') {
      return { ox: ORIGIN_X, oy: ORIGIN_Y + exprIdx * EXPR_GAP_Y };
    } else if (multiCircuitArrangement === 'horizontal') {
      return { ox: ORIGIN_X + exprIdx * EXPR_GAP_X, oy: ORIGIN_Y };
    } else {
      // grid: 2 columns
      const col = exprIdx % 2;
      const row = Math.floor(exprIdx / 2);
      return { ox: ORIGIN_X + col * EXPR_GAP_X, oy: ORIGIN_Y + row * EXPR_GAP_Y };
    }
  }

  // ── Topological depth computation ──
  function computeDepths(subComps: Component[]): Record<string, number> {
    const depths: Record<string, number> = {};
    const compSet = new Set(subComps.map(c => c.id));

    function getDepth(id: string): number {
      if (depths[id] !== undefined) return depths[id];
      const comp = subComps.find(c => c.id === id);
      if (!comp) return 0;
      if (comp.type === 'input' || comp.type === 'constant') {
        return (depths[id] = 0);
      }
      const inWires = wires.filter(w => w.to.componentId === id && compSet.has(w.from.componentId));
      if (inWires.length === 0) return (depths[id] = 0);
      const maxSrc = Math.max(...inWires.map(w => getDepth(w.from.componentId)));
      return (depths[id] = maxSrc + 1);
    }

    subComps.forEach(c => getDepth(c.id));
    return depths;
  }

  // ── Layout one expression sub-circuit ──
  function layoutExprCircuit(subComps: Component[], ox: number, oy: number) {
    if (subComps.length === 0) return;

    const depths = computeDepths(subComps);
    const maxDepth = Math.max(...Object.values(depths));

    // Group by depth
    const byDepth: Map<number, Component[]> = new Map();
    for (let d = 0; d <= maxDepth; d++) byDepth.set(d, []);
    subComps.forEach(c => byDepth.get(depths[c.id] || 0)!.push(c));

    // For LR flow: depth 0 = leftmost (inputs), maxDepth = rightmost (output)
    // We do a 2-pass layout: first assign x by depth, then assign y by barycenter

    // ── Pass 1: X positions by depth ──
    const depthX: Map<number, number> = new Map();
    if (!isVertical) {
      // LR or RL
      for (let d = 0; d <= maxDepth; d++) {
        if (circuitFlow === 'LR') {
          depthX.set(d, ox + d * COL_GAP);
        } else {
          depthX.set(d, ox + (maxDepth - d) * COL_GAP);
        }
      }
    } else {
      // TB or BT
      for (let d = 0; d <= maxDepth; d++) {
        if (circuitFlow === 'TB') {
          depthX.set(d, oy + d * COL_GAP);
        } else {
          depthX.set(d, oy + (maxDepth - d) * COL_GAP);
        }
      }
    }

    // ── Pass 2: Row positions by barycenter, no collision ──
    // Process from inputs (depth 0) to outputs (maxDepth)
    const compPos: Map<string, { x: number; y: number }> = new Map();

    // Depth 0: evenly space inputs
    const depth0Comps = byDepth.get(0) || [];
    depth0Comps.forEach((c, i) => {
      if (!isVertical) {
        compPos.set(c.id, { x: depthX.get(0)!, y: oy + i * ROW_GAP });
      } else {
        compPos.set(c.id, { x: ox + i * ROW_GAP, y: depthX.get(0)! });
      }
    });

    // Depth 1+: position by average of source positions, then resolve collisions
    for (let d = 1; d <= maxDepth; d++) {
      const comps = byDepth.get(d) || [];

      // Calculate barycenter for each component
      const withBary: { comp: Component; bary: number }[] = comps.map(comp => {
        const srcWires = wires.filter(w => w.to.componentId === comp.id);
        const srcs = srcWires.map(w => compPos.get(w.from.componentId)).filter(Boolean) as { x: number; y: number }[];
        const bary = srcs.length > 0
          ? srcs.reduce((sum, p) => sum + (isVertical ? p.x : p.y), 0) / srcs.length
          : (isVertical ? ox : oy) + (d * ROW_GAP);
        return { comp, bary };
      });

      // Sort by barycenter
      withBary.sort((a, b) => a.bary - b.bary);

      // Assign positions, enforce minimum gap
      let lastPos = -Infinity;
      withBary.forEach(({ comp, bary }) => {
        const pos = Math.max(bary, lastPos + ROW_GAP);
        lastPos = pos;
        const snapped = Math.round(pos / 10) * 10;
        const dX = depthX.get(d)!;
        if (!isVertical) {
          compPos.set(comp.id, { x: dX, y: snapped });
        } else {
          compPos.set(comp.id, { x: snapped, y: dX });
        }
      });
    }

    // Apply positions
    subComps.forEach(c => {
      const pos = compPos.get(c.id);
      if (pos) { c.x = pos.x; c.y = pos.y; }
    });
  }

  // ── Layout each expression ──
  exprIndices.forEach(exprIdx => {
    const subComps = components.filter(c => c.exprIndex === exprIdx);
    const { ox, oy } = getExprOrigin(exprIdx);
    layoutExprCircuit(subComps, ox, oy);
  });

  // ── Layout shared inputs ──
  sharedInputs.forEach((comp, i) => {
    comp.x = ORIGIN_X - 80;
    comp.y = ORIGIN_Y + i * ROW_GAP;
  });

  // ── Compute wire paths using CORRECT pin coordinates ──
  wires.forEach(wire => {
    const fromComp = components.find(c => c.id === wire.from.componentId);
    const toComp = components.find(c => c.id === wire.to.componentId);
    if (!fromComp || !toComp) return;

    const facingFrom = fromComp.facing || globalGateFacing;
    const facingTo = toComp.facing || globalGateFacing;

    const start = getOutputPinCoords(fromComp, 50, facingFrom);
    const end = getInputPinCoords(toComp, wire.to.pinIndex, 50, facingTo);

    const x1 = Math.round(start.x / 10) * 10;
    const y1 = Math.round(start.y / 10) * 10;
    const x2 = Math.round(end.x / 10) * 10;
    const y2 = Math.round(end.y / 10) * 10;

    if (x1 === x2 && y1 === y2) {
      wire.points = [{ x: x1, y: y1 }];
      return;
    }

    // Route as orthogonal L-shape or straight line
    if (x1 === x2) {
      wire.points = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
    } else if (y1 === y2) {
      wire.points = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
    } else {
      // Determine elbow point based on facing direction of output
      // For east/west-facing: go horizontal first (match output direction), then vertical
      // For north/south-facing: go vertical first, then horizontal
      if (facingFrom === 'east' || facingFrom === 'west') {
        // Go horizontally to midpoint x, then bend vertically
        const xMid = Math.round((x1 + x2) / 2 / 10) * 10;
        wire.points = [
          { x: x1, y: y1 },
          { x: xMid, y: y1 },
          { x: xMid, y: y2 },
          { x: x2, y: y2 },
        ];
      } else {
        // Go vertically to midpoint y, then bend horizontally
        const yMid = Math.round((y1 + y2) / 2 / 10) * 10;
        wire.points = [
          { x: x1, y: y1 },
          { x: x1, y: yMid },
          { x: x2, y: yMid },
          { x: x2, y: y2 },
        ];
      }
    }
  });

  return { components, wires };
}
