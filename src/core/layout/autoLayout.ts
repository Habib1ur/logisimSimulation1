import type { Circuit, Component } from '../circuit/netlist';

// ─────────────────────────────────────────────────────────────────────────────
// Pin coordinate helpers
// ─────────────────────────────────────────────────────────────────────────────

function rotateOffset(
  dx: number,
  dy: number,
  facing: 'east' | 'west' | 'south' | 'north'
): { x: number; y: number } {
  switch (facing) {
    case 'east':  return { x: dx,  y: dy  };
    case 'west':  return { x: -dx, y: -dy };
    case 'south': return { x: -dy, y: dx  };
    case 'north': return { x: dy,  y: -dx };
  }
}

export function getOutputPinCoords(
  comp: Component,
  _gateSize = 50,
  globalFacing: 'east' | 'west' | 'south' | 'north' = 'east'
): { x: number; y: number } {
  const facing = comp.facing || globalFacing;
  const offset = rotateOffset(0, 0, facing);
  return { x: comp.x + offset.x, y: comp.y + offset.y };
}

export function getInputPinCoords(
  comp: Component,
  pinIndex: number,
  _gateSize = 50,
  globalFacing: 'east' | 'west' | 'south' | 'north' = 'east'
): { x: number; y: number } {
  const facing = comp.facing || globalFacing;
  const { x, y, type, inputsCount } = comp;

  if (type === 'output') return { x, y };

  if (type === 'not') {
    const offset = rotateOffset(-30, 0, facing);
    return { x: x + offset.x, y: y + offset.y };
  }

  const STUB_X   = -_gateSize;
  const SPACING  = 20;
  const startY   = -((inputsCount - 1) * SPACING) / 2;
  const pinY     = startY + pinIndex * SPACING;
  const offset   = rotateOffset(STUB_X, pinY, facing);
  return { x: x + offset.x, y: y + offset.y };
}

// ─────────────────────────────────────────────────────────────────────────────
// Tree layout wire routing (east/west components, 4-point gutter)
// ─────────────────────────────────────────────────────────────────────────────
export function routeWirePoints(
  fromComp: Component,
  toComp: Component,
  pinIndex: number,
  globalGateFacing: 'east' | 'west' | 'south' | 'north' = 'east',
  circuitFlow: 'LR' | 'RL' | 'TB' | 'BT' = 'LR',
  offset = 0,
  gateSize = 50
): { x: number; y: number }[] {
  const snap      = (v: number) => Math.round(v / 10) * 10;
  const facingFrom = fromComp.facing || globalGateFacing;
  const facingTo   = toComp.facing   || globalGateFacing;

  const start = getOutputPinCoords(fromComp, gateSize, facingFrom);
  const end   = getInputPinCoords(toComp, pinIndex, gateSize, facingTo);

  const x1 = snap(start.x);
  const y1 = snap(start.y);
  const x2 = snap(end.x);
  const y2 = snap(end.y);

  if (x1 === x2 && y1 === y2) return [{ x: x1, y: y1 }];
  if (x1 === x2 || y1 === y2) return [{ x: x1, y: y1 }, { x: x2, y: y2 }];

  const isVertical = circuitFlow === 'TB' || circuitFlow === 'BT';
  const COL_GAP    = isVertical ? 120 : 180;

  if (facingFrom === 'east' || facingFrom === 'west') {
    const baseMid = circuitFlow === 'LR'
      ? snap((fromComp.x + (fromComp.x + COL_GAP - gateSize)) / 2)
      : snap((fromComp.x + (fromComp.x - COL_GAP + gateSize)) / 2);
    const xMid = baseMid + offset;
    return [{ x: x1, y: y1 }, { x: xMid, y: y1 }, { x: xMid, y: y2 }, { x: x2, y: y2 }];
  } else {
    const baseMid = circuitFlow === 'TB'
      ? snap((fromComp.y + (fromComp.y + COL_GAP - gateSize)) / 2)
      : snap((fromComp.y + (fromComp.y - COL_GAP + gateSize)) / 2);
    const yMid = baseMid + offset;
    return [{ x: x1, y: y1 }, { x: x1, y: yMid }, { x: x2, y: yMid }, { x: x2, y: y2 }];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Bus layout wire routing
// Handles south-facing input rails (L-bend) and east→east gate connections.
// ─────────────────────────────────────────────────────────────────────────────
function routeBusWire(
  fromComp: Component,
  toComp: Component,
  pinIndex: number,
  gateSize = 50
): { x: number; y: number }[] {
  const snap       = (v: number) => Math.round(v / 10) * 10;
  const facingFrom = fromComp.facing || 'east';
  const facingTo   = toComp.facing   || 'east';

  const start = getOutputPinCoords(fromComp, gateSize, facingFrom);
  const end   = getInputPinCoords(toComp, pinIndex, gateSize, facingTo);

  const x1 = snap(start.x);
  const y1 = snap(start.y);
  const x2 = snap(end.x);
  const y2 = snap(end.y);

  if (x1 === x2 && y1 === y2) return [{ x: x1, y: y1 }];
  if (x1 === x2 || y1 === y2) return [{ x: x1, y: y1 }, { x: x2, y: y2 }];

  // South-facing input → east-facing gate: vertical rail tap → horizontal branch
  if (facingFrom === 'south' || facingFrom === 'north') {
    return [{ x: x1, y: y1 }, { x: x1, y: y2 }, { x: x2, y: y2 }];
  }

  // East-facing gate → east-facing gate: route through midpoint column
  const xMid = snap((fromComp.x + toComp.x) / 2);
  return [{ x: x1, y: y1 }, { x: xMid, y: y1 }, { x: xMid, y: y2 }, { x: x2, y: y2 }];
}

// ─────────────────────────────────────────────────────────────────────────────
// Auto Layout
// ─────────────────────────────────────────────────────────────────────────────
export function autoLayoutCircuit(
  circuit: Circuit,
  _gateSize = 50,
  _columnSpacing = 240,
  _rowSpacing = 80,
  circuitFlow: 'LR' | 'RL' | 'TB' | 'BT' = 'LR',
  globalGateFacing: 'east' | 'west' | 'south' | 'north' = 'east',
  multiCircuitArrangement: 'vertical' | 'horizontal' | 'grid' = 'vertical',
  layoutStyle: 'tree' | 'bus' = 'tree'
): Circuit {
  const snap       = (v: number) => Math.round(v / 10) * 10;
  const components = circuit.components.map((c) => ({ ...c }));
  const wires      = circuit.wires.map((w) => ({ ...w }));

  if (components.length === 0) return circuit;

  const isVertical = circuitFlow === 'TB' || circuitFlow === 'BT';
  const COL_GAP    = isVertical ? 120 : 180;
  const ROW_GAP    = isVertical ? 180 : 100;

  const ORIGIN_X   = 120;
  const ORIGIN_Y   = 120;
  const EXPR_GAP_X = isVertical ? 600 : 700;
  const EXPR_GAP_Y = isVertical ? 600 : 500;

  const sharedInputs    = components.filter(c => c.exprIndex === undefined || c.exprIndex < 0);
  const hasSharedInputs = sharedInputs.length > 0;

  const exprIndices = Array.from(
    new Set(
      components
        .filter(c => c.exprIndex !== undefined && c.exprIndex >= 0)
        .map(c => c.exprIndex as number)
    )
  ).sort((a, b) => a - b);

  // ── Reset stale south/north facings when switching to tree layout ──
  if (layoutStyle !== 'bus') {
    components.forEach(comp => {
      if (comp.facing === 'south' || comp.facing === 'north') {
        comp.facing = globalGateFacing;
      }
    });
  }

  // ── Place shared inputs ──
  if (hasSharedInputs) {
    sharedInputs.forEach((comp, i) => {
      if (layoutStyle === 'bus') {
        comp.x      = 80 + i * 60;
        comp.y      = 40;
        comp.facing = 'south';
      } else {
        comp.facing = globalGateFacing;
        if      (circuitFlow === 'LR') { comp.x = 40;       comp.y = ORIGIN_Y + i * ROW_GAP; }
        else if (circuitFlow === 'RL') { comp.x = 600;      comp.y = ORIGIN_Y + i * ROW_GAP; }
        else if (circuitFlow === 'TB') { comp.x = ORIGIN_X + i * ROW_GAP; comp.y = 40; }
        else                           { comp.x = ORIGIN_X + i * ROW_GAP; comp.y = 600; }
      }
    });
  }

  const baseOX = hasSharedInputs
    ? (circuitFlow === 'LR' ? 40 : circuitFlow === 'RL' ? 600 : ORIGIN_X) : ORIGIN_X;
  const baseOY = hasSharedInputs
    ? (circuitFlow === 'TB' ? 40 : circuitFlow === 'BT' ? 600 : ORIGIN_Y) : ORIGIN_Y;

  function getExprOrigin(exprIdx: number) {
    if (multiCircuitArrangement === 'vertical')   return { ox: baseOX,                      oy: baseOY + exprIdx * EXPR_GAP_Y };
    if (multiCircuitArrangement === 'horizontal') return { ox: baseOX + exprIdx * EXPR_GAP_X, oy: baseOY };
    const col = exprIdx % 2, row = Math.floor(exprIdx / 2);
    return { ox: baseOX + col * EXPR_GAP_X, oy: baseOY + row * EXPR_GAP_Y };
  }

  // ── Topological depth ──
  function computeDepths(subComps: Component[]): Record<string, number> {
    const depths: Record<string, number> = {};
    const visiting = new Set<string>();

    function getDepth(id: string): number {
      if (depths[id] !== undefined) return depths[id];
      if (visiting.has(id)) return 0;
      visiting.add(id);
      const comp = components.find(c => c.id === id);
      if (!comp || comp.type === 'input' || comp.type === 'constant') {
        visiting.delete(id);
        return (depths[id] = 0);
      }
      const inW = wires.filter(w => w.to.componentId === id);
      const d   = inW.length === 0 ? 0 : Math.max(...inW.map(w => getDepth(w.from.componentId))) + 1;
      visiting.delete(id);
      return (depths[id] = d);
    }

    subComps.forEach(c => getDepth(c.id));
    return depths;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // BUS layout: depth-based columns, inputs at top facing south
  // Works for arbitrary expressions — same barycenter algorithm as tree layout
  // but oriented so inputs are at the TOP and gates flow LEFT → RIGHT.
  // ─────────────────────────────────────────────────────────────────────────
  function layoutBusExpr(subComps: Component[], ox: number, oy: number) {
    if (subComps.length === 0) return;

    const exprInputs  = subComps.filter(c => c.type === 'input');
    const allInputs   = hasSharedInputs
      ? components.filter(c => c.type === 'input') : exprInputs;

    // Place this sub-circuit's inputs if not shared globally
    if (!hasSharedInputs) {
      exprInputs.forEach((inp, idx) => {
        inp.x      = snap(ox + 80 + idx * 60);
        inp.y      = snap(oy + 40);
        inp.facing = 'south';
      });
    }

    const numInputs = allInputs.length;

    // Column spacing for bus layout
    // Gates: each depth-level column is 160px apart; rows spaced 130px
    const X_GATE_START = snap(ox + 80 + numInputs * 60 + 100); // first gate column
    const BUS_COL_GAP  = 160;  // horizontal gap between depth columns
    const BUS_ROW_GAP  = 130;  // minimum vertical gap between gates in same column
    const MIN_Y        = snap(oy + 120); // minimum Y for any gate

    // Compute topological depths of all sub-circuit components
    const depths   = computeDepths(subComps);
    const gateComps = subComps.filter(c => c.type !== 'input' && c.type !== 'output');
    const outputPin = subComps.find(c => c.type === 'output');

    const maxDepth = gateComps.length > 0
      ? Math.max(...gateComps.map(c => depths[c.id] ?? 1))
      : 1;

    // Group gates by depth
    const byDepth: Map<number, Component[]> = new Map();
    gateComps.forEach(c => {
      const d = depths[c.id] ?? 1;
      if (!byDepth.has(d)) byDepth.set(d, []);
      byDepth.get(d)!.push(c);
    });

    // Build position map, seeded with input positions
    const compPos = new Map<string, { x: number; y: number }>();
    subComps.filter(c => c.type === 'input').forEach(c => {
      compPos.set(c.id, { x: c.x, y: c.y });
    });
    // Also seed shared inputs
    if (hasSharedInputs) {
      sharedInputs.forEach(c => {
        compPos.set(c.id, { x: c.x, y: c.y });
      });
    }

    // Place each depth column using barycenter Y positioning
    for (let d = 1; d <= maxDepth; d++) {
      const comps = byDepth.get(d) || [];
      const colX  = snap(X_GATE_START + (d - 1) * BUS_COL_GAP);

      const withBary = comps.map(comp => {
        const srcWires = wires.filter(w => w.to.componentId === comp.id);
        const srcs = srcWires
          .map(w => compPos.get(w.from.componentId) ?? components.find(c => c.id === w.from.componentId))
          .filter(Boolean) as { x: number; y: number }[];
        const bary = srcs.length > 0
          ? srcs.reduce((s, p) => s + p.y, 0) / srcs.length
          : MIN_Y;
        return { comp, bary };
      });

      withBary.sort((a, b) => a.bary - b.bary);

      let lastY = MIN_Y;
      withBary.forEach(({ comp, bary }) => {
        const y = snap(Math.max(bary, lastY));
        lastY = y + BUS_ROW_GAP;
        comp.x      = colX;
        comp.y      = y;
        comp.facing = 'east';
        compPos.set(comp.id, { x: colX, y });
      });
    }

    // Place output pin to the right of the last gate column, vertically centred
    if (outputPin) {
      const lastColX    = snap(X_GATE_START + maxDepth * BUS_COL_GAP);
      const rootWire    = wires.find(w => w.to.componentId === outputPin.id);
      const rootGate    = rootWire
        ? components.find(c => c.id === rootWire.from.componentId) : null;
      outputPin.x      = lastColX;
      outputPin.y      = snap(rootGate?.y ?? MIN_Y);
      outputPin.facing = 'east';
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // TREE layout: depth-based barycenter (original algorithm)
  // ─────────────────────────────────────────────────────────────────────────
  function layoutTreeExpr(subComps: Component[], ox: number, oy: number) {
    if (subComps.length === 0) return;

    // Reset any south-facing inputs left over from bus mode
    subComps.forEach(c => {
      if (c.facing === 'south' || c.facing === 'north') c.facing = globalGateFacing;
    });

    const depths   = computeDepths(subComps);
    const maxDepth = Math.max(...Object.values(depths));

    const byDepth: Map<number, Component[]> = new Map();
    for (let d = 0; d <= maxDepth; d++) byDepth.set(d, []);
    subComps.forEach(c => byDepth.get(depths[c.id] || 0)!.push(c));

    const depthX: Map<number, number> = new Map();
    if (!isVertical) {
      for (let d = 0; d <= maxDepth; d++) {
        depthX.set(d, circuitFlow === 'LR' ? ox + d * COL_GAP : ox - d * COL_GAP);
      }
    } else {
      for (let d = 0; d <= maxDepth; d++) {
        depthX.set(d, circuitFlow === 'TB' ? oy + d * COL_GAP : oy - d * COL_GAP);
      }
    }

    const compPos: Map<string, { x: number; y: number }> = new Map();
    (byDepth.get(0) || []).forEach((c, i) => {
      compPos.set(c.id, !isVertical
        ? { x: depthX.get(0)!, y: oy + i * ROW_GAP }
        : { x: ox + i * ROW_GAP,  y: depthX.get(0)! });
    });

    for (let d = 1; d <= maxDepth; d++) {
      const comps    = byDepth.get(d) || [];
      const withBary = comps.map(comp => {
        const srcWires = wires.filter(w => w.to.componentId === comp.id);
        const srcs = srcWires
          .map(w => compPos.get(w.from.componentId) ?? components.find(c => c.id === w.from.componentId))
          .filter(Boolean) as { x: number; y: number }[];
        const bary = srcs.length > 0
          ? srcs.reduce((s, p) => s + (isVertical ? p.x : p.y), 0) / srcs.length
          : (isVertical ? ox : oy) + d * ROW_GAP;
        return { comp, bary };
      });

      withBary.sort((a, b) => a.bary - b.bary);
      let lastPos = -Infinity;
      withBary.forEach(({ comp, bary }) => {
        const pos     = Math.max(bary, lastPos + ROW_GAP);
        lastPos = pos;
        const snapped = snap(pos);
        const dX      = depthX.get(d)!;
        compPos.set(comp.id, !isVertical
          ? { x: dX, y: snapped }
          : { x: snapped, y: dX });
      });
    }

    subComps.forEach(c => {
      const pos = compPos.get(c.id);
      if (pos) { c.x = pos.x; c.y = pos.y; }
    });
  }

  // ── Layout each expression ──
  exprIndices.forEach(exprIdx => {
    const subComps    = components.filter(c => c.exprIndex === exprIdx);
    const { ox, oy } = getExprOrigin(exprIdx);
    if (layoutStyle === 'bus') layoutBusExpr(subComps, ox, oy);
    else                       layoutTreeExpr(subComps, ox, oy);
  });

  // ── Pin assignment optimisation (tree only — bus uses depth order) ──
  if (layoutStyle !== 'bus') {
    components.forEach(comp => {
      if (!['and', 'or', 'nand', 'nor', 'xor', 'xnor'].includes(comp.type)) return;
      const incoming = wires.filter(w => w.to.componentId === comp.id);
      if (incoming.length < 2) return;
      const sorted = incoming
        .map(wire => {
          const src = components.find(c => c.id === wire.from.componentId);
          return { wire, coord: src ? (isVertical ? src.x : src.y) : 0 };
        })
        .sort((a, b) => a.coord - b.coord);
      sorted.forEach(({ wire }, idx) => { wire.to.pinIndex = idx; });
    });
  }

  // ── Wire routing ──
  if (layoutStyle === 'bus') {
    wires.forEach(wire => {
      const from = components.find(c => c.id === wire.from.componentId);
      const to   = components.find(c => c.id === wire.to.componentId);
      if (!from || !to) return;
      wire.points = routeBusWire(from, to, wire.to.pinIndex);
    });
  } else {
    // Tree: gutter-based channel routing
    const nominalMids = new Map<string, number>();
    wires.forEach(wire => {
      const from = components.find(c => c.id === wire.from.componentId);
      const to   = components.find(c => c.id === wire.to.componentId);
      if (!from || !to) return;
      const facingFrom = from.facing || globalGateFacing;
      const s  = getOutputPinCoords(from, 50, facingFrom);
      const e  = getInputPinCoords(to, wire.to.pinIndex, 50, to.facing || globalGateFacing);
      const x1 = snap(s.x), y1 = snap(s.y), x2 = snap(e.x), y2 = snap(e.y);
      if (x1 === x2 || y1 === y2) return;
      if (facingFrom === 'east' || facingFrom === 'west') {
        nominalMids.set(wire.id, circuitFlow === 'LR'
          ? snap((from.x + from.x + COL_GAP - 50) / 2)
          : snap((from.x + from.x - COL_GAP + 50) / 2));
      } else {
        nominalMids.set(wire.id, circuitFlow === 'TB'
          ? snap((from.y + from.y + COL_GAP - 50) / 2)
          : snap((from.y + from.y - COL_GAP + 50) / 2));
      }
    });

    const midGroups = new Map<number, string[]>();
    nominalMids.forEach((mid, id) => {
      if (!midGroups.has(mid)) midGroups.set(mid, []);
      midGroups.get(mid)!.push(id);
    });

    const wireOffsets = new Map<string, number>();
    midGroups.forEach(ids => {
      ids.sort((a, b) => {
        const wa = wires.find(w => w.id === a)!;
        const wb = wires.find(w => w.id === b)!;
        return wa.to.componentId !== wb.to.componentId
          ? wa.to.componentId.localeCompare(wb.to.componentId)
          : wa.to.pinIndex - wb.to.pinIndex;
      });
      ids.forEach((id, idx) => {
        wireOffsets.set(id, idx === 0 ? 0
          : idx % 2 === 1 ? -Math.ceil(idx / 2) * 10
          : Math.ceil(idx / 2) * 10);
      });
    });

    wires.forEach(wire => {
      const from = components.find(c => c.id === wire.from.componentId);
      const to   = components.find(c => c.id === wire.to.componentId);
      if (!from || !to) return;
      wire.points = routeWirePoints(
        from, to, wire.to.pinIndex, globalGateFacing, circuitFlow,
        wireOffsets.get(wire.id) || 0
      );
    });
  }

  return { components, wires };
}
