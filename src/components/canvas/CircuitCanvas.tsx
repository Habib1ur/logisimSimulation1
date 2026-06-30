import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useCircuitStore } from '../../store/useCircuitStore';
import { GateSvg } from '../gates/GateSvg';
import { getInputPinCoords, getOutputPinCoords } from '../../core/layout/autoLayout';
import type { ComponentType } from '../../core/circuit/netlist';
import { ZoomIn, ZoomOut, Maximize2, Minimize2, Move, Trash2 } from 'lucide-react';

// --- Types ---
type ToolMode = 'select' | 'hand' | 'wire' | ComponentType;

interface WirePoint { x: number; y: number; }

// Snap coordinate to 10-unit grid
function snap(v: number) { return Math.round(v / 10) * 10; }



export const CircuitCanvas: React.FC = () => {
  const {
    circuit,
    theme,
    showGrid,
    showLabels,
    showExpressionLabels,
    expressions,
    canvasFontSize,
    zoom,
    pan,
    setZoom,
    setPan,
    resetViewport,
    toggleInputState,
    isFullscreenCanvas,
    setFullscreen,
    activeWireHighlightStyle,
    showWireValues,
    gateFacing,
    activeTool: storeActiveTool,
    setActiveTool: storeSetActiveTool,
    selectedComponentIds,
    setSelectedComponentIds,
    selectedWireIds,
    setSelectedWireIds,
    addComponent,
    removeComponent,
    addWire,
    removeWire,
    dragComponents,
    undo,
    redo,
    pushHistory,
    history,
    historyIndex,
  } = useCircuitStore();

  const isDark = theme === 'dark';
  const svgRef = useRef<SVGSVGElement>(null);
  const [activeTool, setActiveTool] = useState<ToolMode>('select');

  // Sync local tool with store tool
  useEffect(() => {
    setActiveTool(storeActiveTool as ToolMode);
  }, [storeActiveTool]);

  const setTool = useCallback((t: ToolMode) => {
    setActiveTool(t);
    storeSetActiveTool(t as any);
  }, [storeSetActiveTool]);

  // ---------- Pan state ----------
  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0 });

  // ---------- Component drag state ----------
  const isDraggingComp = useRef(false);
  const dragLastPos = useRef({ x: 0, y: 0 });
  const justDragged = useRef(false);

  // ---------- Marquee selection ----------
  const marqueeActive = useRef(false);
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const marqueeStart = useRef<{ x: number; y: number } | null>(null);

  // ---------- Free wire drawing state ----------
  // Wire drawing: Logisim-style click-to-add-waypoints
  const [wireDrawing, setWireDrawing] = useState<{
    points: WirePoint[];   // finalized waypoints so far
    cursor: WirePoint;      // live cursor
  } | null>(null);

  // ---------- Keyboard shortcuts ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      // Ctrl+Z = Undo, Ctrl+Y or Ctrl+Shift+Z = Redo
      if (e.ctrlKey && (e.key === 'z' || e.key === 'Z') && !e.shiftKey) {
        e.preventDefault(); undo(); return;
      }
      if (e.ctrlKey && (e.key === 'y' || e.key === 'Y')) {
        e.preventDefault(); redo(); return;
      }
      if (e.ctrlKey && e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault(); redo(); return;
      }

      if (e.key === 'Escape') {
        setTool('select');
        setSelectedComponentIds([]);
        setSelectedWireIds([]);
        setWireDrawing(null);
        setMarquee(null);
        marqueeActive.current = false;
        return;
      }
      if (e.key === 'w' || e.key === 'W') { setTool('wire'); return; }
      if (e.key === 'v' || e.key === 'V') { setTool('select'); return; }
      if (e.key === 'h' || e.key === 'H') { setTool('hand'); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        // Delete selected components
        if (selectedComponentIds.length > 0) {
          selectedComponentIds.forEach(id => removeComponent(id));
          setSelectedComponentIds([]);
        }
        // Delete selected wires
        if (selectedWireIds.length > 0) {
          selectedWireIds.forEach(id => removeWire(id));
          setSelectedWireIds([]);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedComponentIds, selectedWireIds, removeComponent, removeWire, setSelectedComponentIds, setSelectedWireIds, setTool, undo, redo]);

  // ---------- Terminal hit-testing ----------
  // Finds the NEAREST terminal within snap radius (not just first found)
  const TERMINAL_RADIUS = 28;

  const findNearestTerminal = useCallback((cx: number, cy: number) => {
    let best: { compId: string; pinIdx: number; isOutput: boolean; pt: { x: number; y: number } } | null = null;
    let bestDist = TERMINAL_RADIUS;

    for (const comp of circuit.components) {
      const facing = comp.facing || gateFacing;
      // Output terminal
      if (comp.type !== 'output') {
        const op = getOutputPinCoords(comp, 50, facing);
        const d = Math.hypot(cx - op.x, cy - op.y);
        if (d <= bestDist) { bestDist = d; best = { compId: comp.id, pinIdx: 0, isOutput: true, pt: op }; }
      }
      // Input terminals
      for (let i = 0; i < comp.inputsCount; i++) {
        const ip = getInputPinCoords(comp, i, 50, facing);
        const d = Math.hypot(cx - ip.x, cy - ip.y);
        if (d <= bestDist) { bestDist = d; best = { compId: comp.id, pinIdx: i, isOutput: false, pt: ip }; }
      }
    }
    return best;
  }, [circuit.components, gateFacing]);

  // ---------- SVG coordinate helper ----------
  const clientToCanvas = useCallback((e: { clientX: number; clientY: number }) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (e.clientX - rect.left - pan.x) / zoom,
      y: (e.clientY - rect.top - pan.y) / zoom,
    };
  }, [pan, zoom]);

  // ---------- Mouse Down ----------
  const onSvgMouseDown = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button !== 0) {
      // Right-click → start panning
      isPanning.current = true;
      panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      e.preventDefault();
      return;
    }

    const { x, y } = clientToCanvas(e);
    const sx = snap(x), sy = snap(y);

    if (activeTool === 'hand') {
      isPanning.current = true;
      panStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      return;
    }

    if (activeTool === 'wire') {
      const terminal = findNearestTerminal(x, y);
      if (wireDrawing) {
        // Add waypoint or finish
        const last = wireDrawing.points[wireDrawing.points.length - 1];
        // If clicking near start point again, cancel
        if (wireDrawing.points.length > 0 && Math.hypot(x - last.x, y - last.y) < 5) {
          setWireDrawing(null);
          return;
        }
        if (terminal) {
          // Snap to terminal and complete the wire
          finishWireDraw(wireDrawing.points, terminal.pt, terminal);
          return;
        }
        // Add waypoint (grid-snapped orthogonal bend)
        const prevPt = wireDrawing.points[wireDrawing.points.length - 1];
        const newPts = buildOrthoPts(prevPt, { x: sx, y: sy });
        setWireDrawing(prev => prev ? ({
          ...prev,
          points: [...prev.points, ...newPts],
          cursor: { x: sx, y: sy },
        }) : null);
      } else {
        // Start new wire
        const startPt = terminal ? terminal.pt : { x: sx, y: sy };
        setWireDrawing({ points: [startPt], cursor: startPt });
      }
      return;
    }

    if (activeTool === 'select') {
      // Check if clicking component
      const hitComp = circuit.components.find(comp => {
        const dist = Math.hypot(x - comp.x, y - comp.y);
        return dist < 35;
      });

      if (hitComp) {
        // Select it
        if (!selectedComponentIds.includes(hitComp.id)) {
          if (e.ctrlKey || e.shiftKey) {
            setSelectedComponentIds([...selectedComponentIds, hitComp.id]);
          } else {
            setSelectedComponentIds([hitComp.id]);
          }
        }
        // Start drag
        isDraggingComp.current = true;
        justDragged.current = false;
        dragLastPos.current = { x: e.clientX, y: e.clientY };
        return;
      }

      // Clicking empty canvas → start marquee, clear all selections
      if (!e.ctrlKey && !e.shiftKey) {
        setSelectedComponentIds([]);
        setSelectedWireIds([]);
      }
      marqueeActive.current = true;
      marqueeStart.current = { x, y };
      setMarquee({ x1: x, y1: y, x2: x, y2: y });
      return;
    }

    // Placement tools: place a component
    const type = activeTool as ComponentType;
    addComponent(type, sx, sy);
  }, [activeTool, pan, zoom, circuit.components, selectedComponentIds, wireDrawing, findNearestTerminal, clientToCanvas, addComponent, setSelectedComponentIds]);

  // Build orthogonal (L-shaped) waypoints between two points
  function buildOrthoPts(from: WirePoint, to: WirePoint): WirePoint[] {
    // Add a single elbow: go horizontal first, then vertical
    if (from.x === to.x || from.y === to.y) return [to];
    return [{ x: to.x, y: from.y }, to];
  }

  // Finish the wire draw, commit a wire if we can link to a terminal
  const finishWireDraw = useCallback((existingPts: WirePoint[], _endPt: WirePoint, endTerminal: { compId: string; pinIdx: number; isOutput: boolean } | null) => {
    setWireDrawing(null);

    // We need a start terminal and end terminal
    // Try to find what the start point was near
    const startPt = existingPts[0];
    const startTerminal = findNearestTerminal(startPt.x, startPt.y);
    
    if (!startTerminal || !endTerminal) return;
    if (startTerminal.isOutput === endTerminal.isOutput) return; // can't connect same type

    const fromT = startTerminal.isOutput ? startTerminal : endTerminal;
    const toT = startTerminal.isOutput ? endTerminal : startTerminal;

    addWire(
      { componentId: fromT.compId, pinIndex: fromT.pinIdx },
      { componentId: toT.compId, pinIndex: toT.pinIdx }
    );
  }, [findNearestTerminal, addWire]);

  // ---------- Mouse Move ----------
  const onSvgMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (isPanning.current) {
      setPan({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
      return;
    }

    if (isDraggingComp.current && selectedComponentIds.length > 0) {
      const totalDx = e.clientX - dragLastPos.current.x;
      const totalDy = e.clientY - dragLastPos.current.y;
      // Only start moving after an 8px threshold to prevent accidental drags
      if (!justDragged.current && Math.hypot(totalDx, totalDy) < 8) return;
      const dx = totalDx / zoom;
      const dy = totalDy / zoom;
      if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) {
        justDragged.current = true;
        dragComponents(selectedComponentIds, dx, dy);
        dragLastPos.current = { x: e.clientX, y: e.clientY };
      }
      return;
    }

    if (marqueeActive.current && marqueeStart.current) {
      const { x, y } = clientToCanvas(e);
      setMarquee(m => m ? { ...m, x2: x, y2: y } : null);
      return;
    }

    if (wireDrawing) {
      const { x, y } = clientToCanvas(e);
      const sx = snap(x), sy = snap(y);
      const terminal = findNearestTerminal(x, y);
      setWireDrawing(prev => prev ? ({ ...prev, cursor: terminal ? terminal.pt : { x: sx, y: sy } }) : null);
    }
  }, [pan, zoom, selectedComponentIds, wireDrawing, findNearestTerminal, setPan, dragComponents, clientToCanvas]);

  // ---------- Mouse Up ----------
  const onSvgMouseUp = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    // Pan end
    if (isPanning.current) {
      isPanning.current = false;
      return;
    }

    // Component drag end
    if (isDraggingComp.current) {
      isDraggingComp.current = false;
      if (!justDragged.current) {
        // It was a click, not a drag - toggle input
        const { x, y } = clientToCanvas(e);
        const hitComp = circuit.components.find(comp => Math.hypot(x - comp.x, y - comp.y) < 35);
        if (hitComp && hitComp.type === 'input' && selectedComponentIds.length <= 1) {
          toggleInputState(hitComp.id);
        }
      } else {
        // Finalize drag positions in history
        pushHistory();
      }
      justDragged.current = false;
      return;
    }

    // Marquee end
    if (marqueeActive.current && marquee) {
      marqueeActive.current = false;
      const minX = Math.min(marquee.x1, marquee.x2);
      const maxX = Math.max(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const maxY = Math.max(marquee.y1, marquee.y2);
      const size = Math.max(maxX - minX, maxY - minY);
      if (size > 5) {
        const hit = circuit.components.filter(c => c.x >= minX && c.x <= maxX && c.y >= minY && c.y <= maxY).map(c => c.id);
        setSelectedComponentIds(e.ctrlKey || e.shiftKey ? [...new Set([...selectedComponentIds, ...hit])] : hit);
      }
      setMarquee(null);
      marqueeStart.current = null;
    }
  }, [marquee, circuit.components, selectedComponentIds, clientToCanvas, toggleInputState, setSelectedComponentIds]);

  // ---------- Double-click: cancel wire draw only (never delete wires) ----------
  const onSvgDblClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    // Only cancel an active wire draw. Do NOT delete wires on double click.
    if (wireDrawing) {
      e.preventDefault();
      e.stopPropagation();
      setWireDrawing(null);
    }
  }, [wireDrawing]);

  // ---------- Mouse wheel zoom ----------
  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const next = Math.max(0.2, Math.min(4.0, zoom * factor));
    // Zoom toward mouse cursor
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const newPanX = mx - (mx - pan.x) * (next / zoom);
    const newPanY = my - (my - pan.y) * (next / zoom);
    setZoom(next);
    setPan({ x: newPanX, y: newPanY });
  }, [zoom, pan, setZoom, setPan]);

  // ---------- Prevent context menu on right-click (used for panning) ----------
  const onContextMenu = useCallback((e: React.MouseEvent) => e.preventDefault(), []);

  // ---------- Wire color ----------
  const wireColor = (val: number) => val === 1 ? '#10b981' : (isDark ? '#475569' : '#94a3b8');

  // ---------- Live wire preview path ----------
  const getPreviewPath = () => {
    if (!wireDrawing || wireDrawing.points.length === 0) return '';
    const pts = [...wireDrawing.points];
    // Add orthogonal segment toward cursor
    const last = pts[pts.length - 1];
    const cur = wireDrawing.cursor;
    if (last.x !== cur.x || last.y !== cur.y) {
      if (last.x !== cur.x && last.y !== cur.y) {
        pts.push({ x: cur.x, y: last.y });
      }
      pts.push(cur);
    }
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  };

  // ---------- Existing wire path ----------
  const getWirePath = (points: WirePoint[]) => {
    if (points.length < 2) return '';
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  };

  // ---------- Cursor style ----------
  const cursorStyle = () => {
    if (activeTool === 'hand') return isPanning.current ? 'cursor-grabbing' : 'cursor-grab';
    if (activeTool === 'wire') return 'cursor-crosshair';
    if (activeTool === 'select') return 'cursor-default';
    return 'cursor-copy';
  };

  const GRID = 20;
  const toolbarTools: { mode: ToolMode; label: string; shortcut?: string }[] = [
    { mode: 'select', label: '▶ Select', shortcut: 'V' },
    { mode: 'hand', label: '✋ Pan', shortcut: 'H' },
    { mode: 'wire', label: '⚡ Wire', shortcut: 'W' },
  ];
  const placementTools: { mode: ComponentType; label: string }[] = [
    { mode: 'input', label: 'INPUT' },
    { mode: 'output', label: 'OUTPUT' },
    { mode: 'constant', label: 'CONST' },
    { mode: 'and', label: 'AND' },
    { mode: 'or', label: 'OR' },
    { mode: 'not', label: 'NOT' },
    { mode: 'nand', label: 'NAND' },
    { mode: 'nor', label: 'NOR' },
    { mode: 'xor', label: 'XOR' },
    { mode: 'xnor', label: 'XNOR' },
  ];

  return (
    <div className="relative w-full h-full overflow-hidden select-none" style={{ background: isDark ? '#0f172a' : '#f1f5f9' }}>

      {/* ── Toolbar ── */}
      <div
        className="absolute top-3 left-1/2 z-50 flex items-center gap-1 px-3 py-1.5 rounded-2xl shadow-2xl border"
        style={{
          transform: 'translateX(-50%)',
          background: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.92)',
          borderColor: isDark ? '#1e293b' : '#e2e8f0',
          backdropFilter: 'blur(12px)',
        }}
        onMouseDown={e => e.stopPropagation()} // prevent canvas mousedown
      >
        {/* Mode tools */}
        {toolbarTools.map(t => (
          <button
            key={t.mode}
            title={`${t.label} (${t.shortcut})`}
            onClick={() => setTool(t.mode)}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1"
            style={{
              background: activeTool === t.mode ? '#3b82f6' : 'transparent',
              color: activeTool === t.mode ? '#fff' : (isDark ? '#94a3b8' : '#64748b'),
            }}
          >
            {t.label}
          </button>
        ))}

        <div className="w-px h-5 mx-1" style={{ background: isDark ? '#334155' : '#e2e8f0' }} />

        {/* Placement tools */}
        {placementTools.map(t => (
          <button
            key={t.mode}
            title={`Place ${t.label}`}
            onClick={() => setTool(t.mode)}
            className="px-2 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer"
            style={{
              background: activeTool === t.mode ? '#7c3aed' : 'transparent',
              color: activeTool === t.mode ? '#fff' : (isDark ? '#94a3b8' : '#64748b'),
            }}
          >
            {t.label}
          </button>
        ))}

        {/* Undo / Redo */}
        <div className="w-px h-5 mx-1" style={{ background: isDark ? '#334155' : '#e2e8f0' }} />
        <button
          title="Undo (Ctrl+Z)"
          onClick={undo}
          disabled={historyIndex <= 0}
          className="px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all"
          style={{
            color: isDark ? '#94a3b8' : '#64748b',
            opacity: historyIndex <= 0 ? 0.35 : 1,
            cursor: historyIndex <= 0 ? 'not-allowed' : 'pointer',
          }}
        >
          ↩
        </button>
        <button
          title="Redo (Ctrl+Y)"
          onClick={redo}
          disabled={historyIndex >= history.length - 1}
          className="px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all"
          style={{
            color: isDark ? '#94a3b8' : '#64748b',
            opacity: historyIndex >= history.length - 1 ? 0.35 : 1,
            cursor: historyIndex >= history.length - 1 ? 'not-allowed' : 'pointer',
          }}
        >
          ↪
        </button>

        {/* Delete selected components/wires */}
        {(selectedComponentIds.length > 0 || selectedWireIds.length > 0) && (
          <>
            <div className="w-px h-5 mx-1" style={{ background: isDark ? '#334155' : '#e2e8f0' }} />
            <button
              title="Delete selected (Del)"
              onClick={() => {
                selectedComponentIds.forEach(id => removeComponent(id));
                setSelectedComponentIds([]);
                selectedWireIds.forEach(id => removeWire(id));
                setSelectedWireIds([]);
              }}
              className="p-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1 text-xs font-semibold"
              style={{ color: '#ef4444' }}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {selectedComponentIds.length + selectedWireIds.length > 0 && (
                <span>{selectedComponentIds.length + selectedWireIds.length}</span>
              )}
            </button>
          </>
        )}
      </div>

      {/* ── Wire mode hint ── */}
      {activeTool === 'wire' && (
        <div
          className="absolute top-16 left-1/2 z-40 px-4 py-2 rounded-xl text-xs shadow-lg border"
          style={{
            transform: 'translateX(-50%)',
            background: isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.88)',
            borderColor: '#3b82f6',
            color: isDark ? '#93c5fd' : '#1d4ed8',
            backdropFilter: 'blur(8px)',
          }}
        >
          {wireDrawing
            ? '⚡ Click to add waypoints · Click a terminal (green/blue dot) to connect · Esc to cancel'
            : '⚡ Click any output terminal (green dot) or input terminal (blue dot) to start a wire'}
        </div>
      )}

      {/* ── SVG Canvas ── */}
      <svg
        ref={svgRef}
        className={`w-full h-full outline-none ${cursorStyle()}`}
        style={{ display: 'block' }}
        onMouseDown={onSvgMouseDown}
        onMouseMove={onSvgMouseMove}
        onMouseUp={onSvgMouseUp}
        onDoubleClick={onSvgDblClick}
        onWheel={onWheel}
        onContextMenu={onContextMenu}
      >
        {/* Grid */}
        {showGrid && (
          <defs>
            <pattern id="grid-dot" x={pan.x % (GRID * zoom)} y={pan.y % (GRID * zoom)} width={GRID * zoom} height={GRID * zoom} patternUnits="userSpaceOnUse">
              <circle cx={GRID * zoom / 2} cy={GRID * zoom / 2} r="1.2" fill={isDark ? '#1e293b' : '#cbd5e1'} />
            </pattern>
          </defs>
        )}
        {showGrid && <rect width="100%" height="100%" fill="url(#grid-dot)" />}

        {/* World transform group */}
        <g transform={`translate(${pan.x},${pan.y}) scale(${zoom})`}>

          {/* ── Existing Wires ── */}
          {circuit.wires.map(wire => {
            const d = getWirePath(wire.points);
            if (!d) return null;
            const active = wire.value === 1;
            const col = wireColor(wire.value);
            return (
              <g key={wire.id}>
                {/* Selection highlight (orange glow) */}
                {selectedWireIds.includes(wire.id) && (
                  <path d={d} fill="none" stroke="#f97316" strokeWidth={8} opacity={0.4} strokeLinecap="round" style={{ pointerEvents: 'none' }} />
                )}
                {/* Glow for active wires */}
                {active && activeWireHighlightStyle === 'glowing' && (
                  <path d={d} fill="none" stroke="#10b981" strokeWidth={8} opacity={0.25} strokeLinecap="round" style={{ filter: 'blur(3px)' }} />
                )}
                {/* Visible wire */}
                <path
                  d={d}
                  fill="none"
                  stroke={selectedWireIds.includes(wire.id) ? '#f97316' : col}
                  strokeWidth={selectedWireIds.includes(wire.id) ? 3.5 : active ? 3 : 2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={active && activeWireHighlightStyle === 'dashed' ? '6 4' : undefined}
                />
                {/* Thick transparent hit area — click = SELECT, not delete */}
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  className={activeTool === 'select' ? 'cursor-pointer' : undefined}
                  onClick={e => {
                    if (activeTool !== 'select') return;
                    e.stopPropagation();
                    // Toggle wire selection (ctrl/shift = multi-select)
                    if (e.ctrlKey || e.shiftKey) {
                      setSelectedWireIds(
                        selectedWireIds.includes(wire.id)
                          ? selectedWireIds.filter(id => id !== wire.id)
                          : [...selectedWireIds, wire.id]
                      );
                    } else {
                      setSelectedWireIds([wire.id]);
                      setSelectedComponentIds([]); // deselect components
                    }
                  }}
                />
                {/* Value label */}
                {showWireValues && wire.points.length >= 2 && (() => {
                  const mid = wire.points[Math.floor(wire.points.length / 2)];
                  return (
                    <g transform={`translate(${mid.x},${mid.y})`}>
                      <circle r="8" fill={active ? '#10b981' : (isDark ? '#1e293b' : '#e2e8f0')} />
                      <text textAnchor="middle" dominantBaseline="central" fontSize={9} fontFamily="monospace" fill={active ? '#fff' : (isDark ? '#64748b' : '#94a3b8')}>{wire.value}</text>
                    </g>
                  );
                })()}
              </g>
            );
          })}

          {/* ── Live Wire Preview ── */}
          {wireDrawing && (() => {
            const d = getPreviewPath();
            if (!d) return null;
            return (
              <path
                d={d}
                fill="none"
                stroke="#3b82f6"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="6 4"
                style={{ pointerEvents: 'none' }}
              />
            );
          })()}

          {/* ── Components ── */}
          {circuit.components.map(comp => {
            const facing = comp.facing || gateFacing;
            const isSelected = selectedComponentIds.includes(comp.id);
            const outPin = getOutputPinCoords(comp, 50, facing);

            return (
              <g key={comp.id} transform={`translate(${comp.x},${comp.y})`}>
                {/* Selection ring */}
                {isSelected && (
                  <rect
                    x={-45} y={-35} width={90} height={70}
                    rx={10}
                    fill="none"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    style={{ pointerEvents: 'none' }}
                  />
                )}

                {/* Gate body */}
                <GateSvg
                  type={comp.type}
                  value={comp.value}
                  label={showLabels ? comp.label : ''}
                  theme={theme}
                  fontSize={canvasFontSize}
                  facing={comp.facing}
                />

                {/* ── Terminal Hotspots (always visible) ── */}
                {/* Output terminal */}
                {comp.type !== 'output' && (
                  <circle
                    cx={outPin.x - comp.x}
                    cy={outPin.y - comp.y}
                    r={5}
                    fill="#10b981"
                    stroke={isDark ? '#0f172a' : '#fff'}
                    strokeWidth={1.5}
                    className={activeTool === 'wire' ? 'cursor-crosshair' : 'cursor-default'}
                    opacity={0.9}
                    onMouseDown={e => {
                      if (activeTool !== 'wire') return;
                      e.stopPropagation();
                      setWireDrawing({ points: [outPin], cursor: outPin });
                    }}
                  />
                )}
                {/* Input terminals */}
                {Array.from({ length: comp.inputsCount }).map((_, i) => {
                  const ip = getInputPinCoords(comp, i, 50, facing);
                  return (
                    <circle
                      key={i}
                      cx={ip.x - comp.x}
                      cy={ip.y - comp.y}
                      r={5}
                      fill="#3b82f6"
                      stroke={isDark ? '#0f172a' : '#fff'}
                      strokeWidth={1.5}
                      className={activeTool === 'wire' ? 'cursor-crosshair' : 'cursor-default'}
                      opacity={0.9}
                      onMouseDown={e => {
                        if (activeTool !== 'wire') return;
                        e.stopPropagation();
                        // Start wire from this input
                        setWireDrawing({ points: [ip], cursor: ip });
                      }}
                    />
                  );
                })}

                {/* Invisible larger hit area for selection/drag */}
                <rect
                  x={-40} y={-30} width={80} height={60}
                  fill="transparent"
                  className={activeTool === 'select' ? 'cursor-move' : 'cursor-default'}
                  onMouseDown={e => {
                    if (activeTool !== 'select') return;
                    e.stopPropagation();
                    if (!selectedComponentIds.includes(comp.id)) {
                      setSelectedComponentIds(e.ctrlKey || e.shiftKey ? [...selectedComponentIds, comp.id] : [comp.id]);
                    }
                    isDraggingComp.current = true;
                    justDragged.current = false;
                    dragLastPos.current = { x: e.clientX, y: e.clientY };
                  }}
                  onMouseUp={e => {
                    if (isDraggingComp.current && !justDragged.current && comp.type === 'input') {
                      e.stopPropagation();
                      toggleInputState(comp.id);
                    }
                  }}
                />
              </g>
            );
          })}

          {/* ── Expression Labels under sub-circuits ── */}
          {showExpressionLabels && (() => {
            const exprIndices = Array.from(
              new Set(
                circuit.components
                  .filter(c => c.exprIndex !== undefined && c.exprIndex >= 0)
                  .map(c => c.exprIndex as number)
              )
            ).sort((a, b) => a - b);

            return exprIndices.map(exprIdx => {
              const expr = expressions[exprIdx];
              if (!expr || !expr.text) return null;

              const subComps = circuit.components.filter(c => c.exprIndex === exprIdx);
              if (subComps.length === 0) return null;

              const xs = subComps.map(c => c.x);
              const ys = subComps.map(c => c.y);
              const minX = Math.min(...xs);
              const maxX = Math.max(...xs);
              const maxY = Math.max(...ys);

              const centerX = (minX + maxX) / 2;
              const labelY = maxY + 70;

              const charCount = expr.text.length;
              const width = Math.max(120, charCount * 8 + 30);

              return (
                <g key={exprIdx} style={{ pointerEvents: 'none' }}>
                  {/* Background pill */}
                  <rect
                    x={centerX - width / 2}
                    y={labelY - 16}
                    width={width}
                    height={32}
                    rx={8}
                    fill={isDark ? 'rgba(30, 41, 59, 0.85)' : 'rgba(241, 245, 249, 0.85)'}
                    stroke={isDark ? 'rgba(51, 65, 85, 0.6)' : 'rgba(226, 232, 240, 0.6)'}
                    strokeWidth={1}
                    style={{ backdropFilter: 'blur(4px)' }}
                  />
                  {/* Text */}
                  <text
                    x={centerX}
                    y={labelY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={12}
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill={isDark ? '#cbd5e1' : '#475569'}
                  >
                    {expr.text}
                  </text>
                </g>
              );
            });
          })()}

          {/* ── Marquee ── */}
          {marquee && (
            <rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="rgba(59,130,246,0.07)"
              stroke="#3b82f6"
              strokeWidth={1.5}
              strokeDasharray="4 3"
              style={{ pointerEvents: 'none' }}
            />
          )}
        </g>
      </svg>

      {/* ── Bottom-right viewport controls ── */}
      <div
        className="absolute bottom-5 right-5 z-40 flex items-center gap-1.5 px-2.5 py-2 rounded-xl shadow-xl border"
        style={{
          background: isDark ? 'rgba(15,23,42,0.9)' : 'rgba(255,255,255,0.9)',
          borderColor: isDark ? '#1e293b' : '#e2e8f0',
          backdropFilter: 'blur(10px)',
        }}
      >
        <button title="Zoom In" onClick={() => setZoom(Math.min(4.0, zoom * 1.2))} className="p-1.5 rounded-lg cursor-pointer transition-all hover:bg-blue-500/10" style={{ color: isDark ? '#94a3b8' : '#64748b' }}>
          <ZoomIn className="w-4 h-4" />
        </button>
        <span className="text-xs font-mono px-1" style={{ color: isDark ? '#64748b' : '#94a3b8' }}>
          {Math.round(zoom * 100)}%
        </span>
        <button title="Zoom Out" onClick={() => setZoom(Math.max(0.2, zoom / 1.2))} className="p-1.5 rounded-lg cursor-pointer transition-all hover:bg-blue-500/10" style={{ color: isDark ? '#94a3b8' : '#64748b' }}>
          <ZoomOut className="w-4 h-4" />
        </button>
        <div className="w-px h-5 mx-0.5" style={{ background: isDark ? '#1e293b' : '#e2e8f0' }} />
        <button title="Reset Viewport" onClick={resetViewport} className="p-1.5 rounded-lg cursor-pointer transition-all hover:bg-blue-500/10" style={{ color: isDark ? '#94a3b8' : '#64748b' }}>
          <Move className="w-4 h-4" />
        </button>
        <button title={isFullscreenCanvas ? 'Exit Fullscreen' : 'Fullscreen'} onClick={() => setFullscreen(!isFullscreenCanvas)} className="p-1.5 rounded-lg cursor-pointer transition-all hover:bg-blue-500/10" style={{ color: isDark ? '#94a3b8' : '#64748b' }}>
          {isFullscreenCanvas ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* ── Empty canvas hint ── */}
      {circuit.components.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div
            className="max-w-sm text-center p-8 rounded-2xl border"
            style={{
              background: isDark ? 'rgba(15,23,42,0.7)' : 'rgba(255,255,255,0.7)',
              borderColor: isDark ? '#1e293b' : '#e2e8f0',
              backdropFilter: 'blur(12px)',
            }}
          >
            <div className="text-3xl mb-3">⚡</div>
            <h3 className="font-semibold mb-2 text-base" style={{ color: isDark ? '#e2e8f0' : '#1e293b' }}>Canvas is empty</h3>
            <p className="text-sm leading-relaxed" style={{ color: isDark ? '#64748b' : '#94a3b8' }}>
              Type an expression in the left panel to auto-generate a circuit, or use the toolbar above to manually place gates.
            </p>
            <p className="text-xs mt-3 font-mono" style={{ color: isDark ? '#475569' : '#cbd5e1' }}>
              V = select · H = pan · W = wire · Esc = cancel
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
