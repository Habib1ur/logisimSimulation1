import React, { useRef, useState, useEffect } from 'react';
import { useCircuitStore } from '../../store/useCircuitStore';
import { GateSvg } from '../gates/GateSvg';
import { getInputPinCoords } from '../../core/layout/autoLayout';
import { ZoomIn, ZoomOut, Maximize2, Minimize2, Move } from 'lucide-react';

export const CircuitCanvas: React.FC = () => {
  const {
    circuit,
    theme,
    showGrid,
    showLabels,
    canvasFontSize,
    zoom,
    pan,
    setZoom,
    setPan,
    resetViewport,
    toggleInputState,
    dragComponent,
    isFullscreenCanvas,
    setFullscreen,
  } = useCircuitStore();

  const isDark = theme === 'dark';
  const canvasRef = useRef<SVGSVGElement>(null);
  
  // Drag states
  const [draggedCompId, setDraggedCompId] = useState<string | null>(null);
  const [dragStart, setDragStart] = useState({ mouseX: 0, mouseY: 0, compX: 0, compY: 0 });
  const [hasMoved, setHasMoved] = useState(false);
  const [clickTime, setClickTime] = useState(0);

  // Pan states
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Handle resizing and window bindings
  useEffect(() => {
    const handleMouseUpGlobal = () => {
      setDraggedCompId(null);
      setIsPanning(false);
    };

    window.addEventListener('mouseup', handleMouseUpGlobal);
    return () => window.removeEventListener('mouseup', handleMouseUpGlobal);
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0 && e.target === canvasRef.current) {
      // Pan background
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    } else if (draggedCompId) {
      const dx = (e.clientX - dragStart.mouseX) / zoom;
      const dy = (e.clientY - dragStart.mouseY) / zoom;
      
      const newX = dragStart.compX + dx;
      const newY = dragStart.compY + dy;

      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        setHasMoved(true);
      }

      dragComponent(draggedCompId, newX, newY);
    }
  };

  const handleMouseWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = 1.1;
    const nextZoom = e.deltaY < 0 ? zoom * zoomFactor : zoom / zoomFactor;
    setZoom(nextZoom);
  };

  const handleCompMouseDown = (compId: string, compX: number, compY: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (e.button !== 0) return; // Left click only

    setDraggedCompId(compId);
    setDragStart({
      mouseX: e.clientX,
      mouseY: e.clientY,
      compX,
      compY,
    });
    setHasMoved(false);
    setClickTime(Date.now());
  };

  const handleCompMouseUp = (compId: string, type: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const duration = Date.now() - clickTime;
    
    // If it was a quick click without much movement, treat as a toggle trigger
    if (!hasMoved && duration < 200 && type === 'input') {
      toggleInputState(compId);
    }
    setDraggedCompId(null);
  };

  const getWireColor = (val: number) => {
    // Logisim color palette: 1 is bright green, 0 is dark green
    if (val === 1) return '#10b981'; // Emerald 500
    return isDark ? '#1e293b' : '#94a3b8'; // Slate 800 / Slate 400
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-slate-900">
      {/* Simulation Grid / Canvas */}
      <svg
        ref={canvasRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
        style={{
          backgroundColor: isDark ? '#0f172a' : '#f8fafc',
          backgroundImage: showGrid
            ? isDark
              ? 'radial-gradient(#334155 1.2px, transparent 1.2px)'
              : 'radial-gradient(#cbd5e1 1.2px, transparent 1.2px)'
            : 'none',
          backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onWheel={handleMouseWheel}
      >
        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* 1. Render Wires */}
          {circuit.wires.map((wire) => {
            if (wire.points.length < 2) return null;
            
            // Build the SVG path string from points
            const d = wire.points
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
              .join(' ');

            return (
              <g key={wire.id}>
                {/* Thick invisible interaction wire for easier clicking if we add it, but mostly standard rendering */}
                <path
                  d={d}
                  fill="none"
                  stroke={getWireColor(wire.value)}
                  strokeWidth="2.5"
                  className="transition-colors duration-200"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Active wire overlay glow */}
                {wire.value === 1 && (
                  <path
                    d={d}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="6"
                    opacity="0.15"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="blur-xs"
                  />
                )}
              </g>
            );
          })}

          {/* 2. Render Components */}
          {circuit.components.map((comp) => {
            const hasInputs = comp.inputsCount > 0;

            return (
              <g
                key={comp.id}
                transform={`translate(${comp.x}, ${comp.y})`}
                onMouseDown={(e) => handleCompMouseDown(comp.id, comp.x, comp.y, e)}
                onMouseUp={(e) => handleCompMouseUp(comp.id, comp.type, e)}
                className="group select-none cursor-pointer"
              >
                {/* Background high-end interactive hover highlight ring */}
                <rect
                  x={comp.type === 'input' ? -48 : comp.type === 'not' ? -33 : -53}
                  y={comp.type === 'output' ? -21 : -23}
                  width={comp.type === 'input' ? 51 : comp.type === 'output' ? 42 : comp.type === 'not' ? 36 : 56}
                  height={comp.type === 'output' ? 42 : 46}
                  rx="8"
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth="1.5"
                  className="opacity-0 group-hover:opacity-40 transition-opacity duration-200"
                />

                <GateSvg
                  type={comp.type}
                  value={comp.value}
                  label={showLabels ? comp.label : ''}
                  theme={theme}
                  fontSize={canvasFontSize}
                />

                {/* Input port coordinates labels for multi-input gates */}
                {showLabels && hasInputs && comp.type !== 'not' && comp.type !== 'output' && (
                  <g opacity="0" className="group-hover:opacity-60 transition-opacity duration-200">
                    {Array.from({ length: comp.inputsCount }).map((_, idx) => {
                      // Relative coordinates
                      const coords = getInputPinCoords(comp, idx);
                      const relX = coords.x - comp.x;
                      const relY = coords.y - comp.y;
                      return (
                        <text
                          key={idx}
                          x={relX + 6}
                          y={relY + 3}
                          className="font-mono fill-slate-400 select-none pointer-events-none"
                          style={{ fontSize: '8px' }}
                        >
                          {idx}
                        </text>
                      );
                    })}
                  </g>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Floating Canvas Action Panel */}
      <div className="absolute bottom-6 right-6 flex items-center space-x-2 bg-slate-900/85 dark:bg-slate-950/85 backdrop-blur-md border border-slate-700/50 p-2 rounded-xl shadow-xl transition-all duration-300">
        <button
          onClick={() => setZoom(zoom * 1.2)}
          title="Zoom In"
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <ZoomIn className="w-5 h-5" />
        </button>
        <button
          onClick={() => setZoom(zoom / 1.2)}
          title="Zoom Out"
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <ZoomOut className="w-5 h-5" />
        </button>
        <button
          onClick={resetViewport}
          title="Recenter and Fit Viewport"
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <Move className="w-5 h-5" />
        </button>
        <div className="w-px h-6 bg-slate-700/50 mx-1" />
        <button
          onClick={() => setFullscreen(!isFullscreenCanvas)}
          title={isFullscreenCanvas ? 'Exit Fullscreen' : 'Fullscreen Canvas'}
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          {isFullscreenCanvas ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
        </button>
      </div>

      {/* Helper floating hint */}
      {circuit.components.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
          <div className="max-w-md bg-slate-900/60 dark:bg-slate-950/60 backdrop-blur-lg border border-slate-800 rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-slate-200 mb-2">Workspace Empty</h3>
            <p className="text-sm text-slate-400">
              Type a Boolean expression in the expression builder on the left, then click 
              <span className="text-indigo-400 font-semibold mx-1">Generate Original Circuit</span> 
              to draw the logic diagram.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
