import { create } from 'zustand';
import type { ASTNode } from '../core/ast/types';
import type { Circuit, ComponentType, Component, Wire } from '../core/circuit/netlist';
import { tokenize } from '../core/parser/tokenizer';
import { parse } from '../core/parser/parser';
import { generateOriginalCircuit, generateCombinedCircuit } from '../core/circuit/generateOriginalCircuit';
import { autoLayoutCircuit, getInputPinCoords, getOutputPinCoords } from '../core/layout/autoLayout';
import { evaluateCircuit } from '../core/simulation/evaluate';
import { simplifyAST, getASTVariables } from '../core/simplifier/simplify';
import type { ExportConfig } from '../core/export/logisimClassicXmlBuilder';
import { DEFAULT_EXPORT_CONFIG } from '../core/export/logisimClassicXmlBuilder';

export interface Project {
  name: string;
  expression: string;
  expressions?: Array<{ id: string; text: string; error: string | null }>;
  outputName: string;
  circuit: Circuit;
  inputStates: Record<string, number>;
  generationMode: 'original' | 'simplified';
  circuitFlow?: 'LR' | 'RL' | 'TB' | 'BT';
  gateFacing?: 'east' | 'west' | 'south' | 'north';
}

interface CircuitStoreState {
  // Parsing and expression states (Compatibility & Multiple expressions)
  expression: string;
  outputName: string;
  error: string | null;
  ast: ASTNode | null;
  variables: string[];

  expressions: Array<{ id: string; text: string; error: string | null }>;
  shareInputPins: boolean;
  multiCircuitArrangement: 'vertical' | 'horizontal' | 'grid';

  // Circuit and simulation states
  circuit: Circuit;
  inputStates: Record<string, number>; // componentId -> value
  generationMode: 'original' | 'simplified' | null;

  // Simplification states
  simplifiedExpression: string;
  simplifiedAst: ASTNode | null;
  isSimplifiable: boolean;

  // Canvas states
  zoom: number;
  pan: { x: number; y: number };
  gridSize: number;
  showGrid: boolean;
  showLabels: boolean;
  gridSnap: boolean;
  canvasFontSize: number;

  // Visual Customization States
  gateWidth: number;
  gateHeight: number;
  gateSpacing: number;
  inputPinSize: number;
  outputPinSize: number;
  wireThickness: number;
  wireColor: string;
  activeWireHighlightThickness: number;
  activeWireHighlightStyle: 'solid' | 'dashed' | 'glowing';
  showWireValues: boolean;
  showGateValues: boolean;
  showGateNames: boolean;
  showExpressionLabels: boolean;
  showCircuitTitles: boolean;

  // UI layout states
  leftPanelWidth: number;
  rightPanelWidth: number;
  bottomPanelHeight: number;
  isLeftPanelMinimized: boolean;
  isRightPanelMinimized: boolean;
  isBottomPanelMinimized: boolean;
  isBottomPanelExpanded: boolean;
  isLeftPanelHidden: boolean;
  isRightPanelHidden: boolean;
  isBottomPanelHidden: boolean;
  isLayoutLocked: boolean;
  isFullscreenCanvas: boolean;
  theme: 'dark' | 'light';

  // Orientation flows
  circuitFlow: 'LR' | 'RL' | 'TB' | 'BT';
  gateFacing: 'east' | 'west' | 'south' | 'north';

  // Table Animation state
  isPlayingAnimation: boolean;
  animationRowIndex: number;
  animationSpeed: 'slow' | 'normal' | 'fast' | 'step';

  // Export configs & presets
  exportConfig: ExportConfig;
  presets: Record<string, ExportConfig>;
  activePresetName: string;

  // Saved projects in LocalStorage
  savedProjects: Record<string, Project>;
  activeProjectName: string | null;

  // Undo/Redo history
  history: Array<{ circuit: Circuit; inputStates: Record<string, number> }>;
  historyIndex: number;

  // Freeform Editing & Selection States
  activeTool: 'select' | 'hand' | ComponentType;
  selectedComponentIds: string[];
  selectedWireIds: string[];

  // Actions
  setExpression: (expr: string) => void;
  generateOriginal: () => void;
  generateSimplified: () => void;
  toggleInputState: (compId: string) => void;
  dragComponent: (compId: string, x: number, y: number) => void;
  reLayout: () => void;
  clearCircuit: () => void;
  
  // Viewport actions
  setZoom: (zoom: number) => void;
  setPan: (pan: { x: number; y: number }) => void;
  resetViewport: () => void;
  toggleGrid: () => void;
  toggleLabels: () => void;
  toggleGridSnap: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setCanvasFontSize: (size: number) => void;

  // Multiple Expressions actions
  addExpressionRow: () => void;
  removeExpressionRow: (id: string) => void;
  updateExpressionRow: (id: string, text: string) => void;
  setShareInputPins: (val: boolean) => void;
  setMultiCircuitArrangement: (mode: 'vertical' | 'horizontal' | 'grid') => void;

  // Orientations
  setCircuitFlow: (flow: 'LR' | 'RL' | 'TB' | 'BT') => void;
  setGateFacing: (facing: 'east' | 'west' | 'south' | 'north') => void;

  // Animations
  setPlayingAnimation: (val: boolean) => void;
  setAnimationRowIndex: (idx: number) => void;
  setAnimationSpeed: (speed: 'slow' | 'normal' | 'fast' | 'step') => void;

  // Layout drag resize settings
  setPanelSizes: (sizes: { leftWidth?: number; rightWidth?: number; bottomHeight?: number }) => void;
  setPanelHidden: (panels: { left?: boolean; right?: boolean; bottom?: boolean }) => void;
  setLayoutLocked: (locked: boolean) => void;
  resetLayout: () => void;

  // Visual customizer
  setVisualStyles: (styles: Partial<{
    gateWidth: number;
    gateHeight: number;
    gateSpacing: number;
    inputPinSize: number;
    outputPinSize: number;
    wireThickness: number;
    wireColor: string;
    activeWireHighlightThickness: number;
    activeWireHighlightStyle: 'solid' | 'dashed' | 'glowing';
    showWireValues: boolean;
    showGateValues: boolean;
    showGateNames: boolean;
    showExpressionLabels: boolean;
    showCircuitTitles: boolean;
  }>) => void;

  // UI toggle actions
  toggleLeftPanel: () => void;
  toggleRightPanel: () => void;
  toggleBottomPanel: () => void;
  toggleBottomPanelExpanded: () => void;
  setFullscreen: (val: boolean) => void;

  // Export config actions
  updateExportConfig: (config: Partial<ExportConfig>) => void;
  savePreset: (name: string) => void;
  deletePreset: (name: string) => void;
  applyPreset: (name: string) => void;

  // Save/Load actions
  saveActiveProject: (name: string) => void;
  loadProject: (name: string) => void;
  deleteProject: (name: string) => void;
  importProjectJson: (jsonStr: string) => void;
  exportProjectJson: () => string;

  // Undo/Redo
  undo: () => void;
  redo: () => void;

  // Freeform Editing Actions
  setActiveTool: (tool: 'select' | 'hand' | ComponentType) => void;
  setSelectedComponentIds: (ids: string[]) => void;
  setSelectedWireIds: (ids: string[]) => void;
  addComponent: (type: ComponentType, x: number, y: number) => void;
  removeComponent: (id: string) => void;
  addWire: (from: { componentId: string; pinIndex: number }, to: { componentId: string; pinIndex: number }) => void;
  removeWire: (id: string) => void;
  updateComponentFacing: (id: string, facing: 'east' | 'west' | 'south' | 'north') => void;
  updateComponentLabel: (id: string, label: string) => void;
  dragComponents: (compIds: string[], dx: number, dy: number) => void;
}

const defaultPresets: Record<string, ExportConfig> = {
  'Standard Medium': { ...DEFAULT_EXPORT_CONFIG, gateSize: 'medium' },
  'Compact Narrow': {
    ...DEFAULT_EXPORT_CONFIG,
    gateSize: 'narrow',
    wireStyle: 'compact',
    labelFontSize: 10,
  },
  'Wide Spacious': {
    ...DEFAULT_EXPORT_CONFIG,
    gateSize: 'wide',
    wireStyle: 'spacious',
    labelFontSize: 14,
  },
};

// Initialize with saved items from LocalStorage if available
const savedTheme = (localStorage.getItem('cc_theme') as 'dark' | 'light') || 'dark';
const savedPresets = JSON.parse(localStorage.getItem('cc_presets') || 'null') || defaultPresets;
const savedExportConfig = JSON.parse(localStorage.getItem('cc_export_config') || 'null') || DEFAULT_EXPORT_CONFIG;
const savedProjectsList = JSON.parse(localStorage.getItem('cc_projects') || 'null') || {};
const savedCanvasFontSize = parseInt(localStorage.getItem('cc_canvas_font_size') || '11') || 11;

// Load layout sizes
const savedLeftWidth = parseInt(localStorage.getItem('cc_layout_left_width') || '320') || 320;
const savedRightWidth = parseInt(localStorage.getItem('cc_layout_right_width') || '320') || 320;
const savedBottomHeight = parseInt(localStorage.getItem('cc_layout_bottom_height') || '280') || 280;
const savedLayoutLocked = localStorage.getItem('cc_layout_locked') === 'true';

export const useCircuitStore = create<CircuitStoreState>((set, get) => ({
  expression: 'A.B + C',
  outputName: 'F',
  error: null,
  ast: null,
  variables: [],

  expressions: [{ id: '1', text: 'A.B + C', error: null }],
  shareInputPins: true,
  multiCircuitArrangement: 'vertical',

  circuit: { components: [], wires: [] },
  inputStates: {},
  generationMode: null,

  simplifiedExpression: '',
  simplifiedAst: null,
  isSimplifiable: false,

  zoom: 1.0,
  pan: { x: 0, y: 0 },
  gridSize: 20,
  showGrid: true,
  showLabels: true,
  gridSnap: true,
  canvasFontSize: savedCanvasFontSize,

  // Visual customizer defaults
  gateWidth: 50,
  gateHeight: 50,
  gateSpacing: 100,
  inputPinSize: 30,
  outputPinSize: 30,
  wireThickness: 2,
  wireColor: '#3b82f6',
  activeWireHighlightThickness: 4,
  activeWireHighlightStyle: 'solid',
  showWireValues: true,
  showGateValues: true,
  showGateNames: true,
  showExpressionLabels: true,
  showCircuitTitles: true,

  // UI layout sizes
  leftPanelWidth: savedLeftWidth,
  rightPanelWidth: savedRightWidth,
  bottomPanelHeight: savedBottomHeight,
  isLeftPanelMinimized: false,
  isRightPanelMinimized: false,
  isBottomPanelMinimized: false,
  isBottomPanelExpanded: false,
  isLeftPanelHidden: false,
  isRightPanelHidden: false,
  isBottomPanelHidden: false,
  isLayoutLocked: savedLayoutLocked,
  isFullscreenCanvas: false,
  theme: savedTheme,

  // Orientations defaults
  circuitFlow: 'LR',
  gateFacing: 'east',

  // Animation defaults
  isPlayingAnimation: false,
  animationRowIndex: 0,
  animationSpeed: 'normal',

  exportConfig: savedExportConfig,
  presets: savedPresets,
  activePresetName: 'Standard Medium',

  savedProjects: savedProjectsList,
  activeProjectName: null,

  // Undo/Redo history
  history: [],
  historyIndex: -1,

  // Freeform defaults
  activeTool: 'select',
  selectedComponentIds: [],
  selectedWireIds: [],

  setExpression: (expr: string) => {
    // Sync expressions list with this main expression for backwards compatibility
    const currentExprs = get().expressions;
    const nextExprs = currentExprs.map((e, idx) => idx === 0 ? { ...e, text: expr } : e);
    set({ expressions: nextExprs });

    if (!expr.trim()) {
      set({
        expression: expr,
        error: null,
        ast: null,
        variables: [],
        simplifiedExpression: '',
        simplifiedAst: null,
        isSimplifiable: false,
      });
      return;
    }

    try {
      const tokens = tokenize(expr);
      const { ast, outputName } = parse(tokens);
      const vars = getASTVariables(ast);

      let simplExpression = '';
      let simplAst: ASTNode | null = null;
      let isSimpl = false;

      if (vars.length > 0 && vars.length <= 5) {
        try {
          const { simplifiedAst, simplifiedExpression } = simplifyAST(ast);
          simplExpression = simplifiedExpression;
          simplAst = simplifiedAst;
          isSimpl = simplifiedExpression !== expr.replace(/\s+/g, '');
        } catch (e) {
          // ignore
        }
      }

      set({
        expression: expr,
        outputName,
        error: null,
        ast,
        variables: vars,
        simplifiedExpression: simplExpression,
        simplifiedAst: simplAst,
        isSimplifiable: isSimpl,
      });
    } catch (err: any) {
      set({
        expression: expr,
        error: err.message || 'Syntax Error',
        ast: null,
        variables: [],
        simplifiedExpression: '',
        simplifiedAst: null,
        isSimplifiable: false,
      });
    }
  },

  // Multiple Expressions managers
  addExpressionRow: () => {
    const nextId = (Math.max(...get().expressions.map(e => parseInt(e.id) || 0), 0) + 1).toString();
    const newRow = { id: nextId, text: '', error: null };
    set({ expressions: [...get().expressions, newRow] });
  },

  removeExpressionRow: (id: string) => {
    const nextExprs = get().expressions.filter(e => e.id !== id);
    set({ expressions: nextExprs });
  },

  updateExpressionRow: (id: string, text: string) => {
    const nextExprs = get().expressions.map(e => {
      if (e.id === id) {
        try {
          if (text.trim()) {
            tokenize(text);
          }
          return { ...e, text, error: null };
        } catch (err: any) {
          return { ...e, text, error: err.message || 'Syntax Error' };
        }
      }
      return e;
    });

    set({ expressions: nextExprs });

    if (nextExprs[0]) {
      set({ expression: nextExprs[0].text, error: nextExprs[0].error });
    }
  },

  setShareInputPins: (val: boolean) => set({ shareInputPins: val }),
  setMultiCircuitArrangement: (mode: 'vertical' | 'horizontal' | 'grid') => set({ multiCircuitArrangement: mode }),

  // Orientations
  setCircuitFlow: (flow: 'LR' | 'RL' | 'TB' | 'BT') => set({ circuitFlow: flow }),
  setGateFacing: (facing: 'east' | 'west' | 'south' | 'north') => set({ gateFacing: facing }),

  // Animations
  setPlayingAnimation: (val: boolean) => set({ isPlayingAnimation: val }),
  setAnimationRowIndex: (idx: number) => set({ animationRowIndex: idx }),
  setAnimationSpeed: (speed: 'slow' | 'normal' | 'fast' | 'step') => set({ animationSpeed: speed }),

  // Layout managers
  setPanelSizes: (sizes: { leftWidth?: number; rightWidth?: number; bottomHeight?: number }) => {
    if (get().isLayoutLocked) return;
    set((state) => {
      const leftWidth = sizes.leftWidth ?? state.leftPanelWidth;
      const rightWidth = sizes.rightWidth ?? state.rightPanelWidth;
      const bottomHeight = sizes.bottomHeight ?? state.bottomPanelHeight;
      if (sizes.leftWidth) localStorage.setItem('cc_layout_left_width', leftWidth.toString());
      if (sizes.rightWidth) localStorage.setItem('cc_layout_right_width', rightWidth.toString());
      if (sizes.bottomHeight) localStorage.setItem('cc_layout_bottom_height', bottomHeight.toString());
      return {
        leftPanelWidth: leftWidth,
        rightPanelWidth: rightWidth,
        bottomPanelHeight: bottomHeight,
      };
    });
  },

  setPanelHidden: (panels: { left?: boolean; right?: boolean; bottom?: boolean }) => {
    set((state) => ({
      isLeftPanelHidden: panels.left ?? state.isLeftPanelHidden,
      isRightPanelHidden: panels.right ?? state.isRightPanelHidden,
      isBottomPanelHidden: panels.bottom ?? state.isBottomPanelHidden,
    }));
  },

  setLayoutLocked: (locked: boolean) => {
    localStorage.setItem('cc_layout_locked', locked.toString());
    set({ isLayoutLocked: locked });
  },

  resetLayout: () => {
    localStorage.setItem('cc_layout_left_width', '320');
    localStorage.setItem('cc_layout_right_width', '320');
    localStorage.setItem('cc_layout_bottom_height', '280');
    localStorage.setItem('cc_layout_locked', 'false');
    set({
      leftPanelWidth: 320,
      rightPanelWidth: 320,
      bottomPanelHeight: 280,
      isLeftPanelMinimized: false,
      isRightPanelMinimized: false,
      isBottomPanelMinimized: false,
      isBottomPanelExpanded: false,
      isLeftPanelHidden: false,
      isRightPanelHidden: false,
      isBottomPanelHidden: false,
      isLayoutLocked: false,
    });
  },

  setVisualStyles: (styles) => {
    set((state) => ({ ...state, ...styles }));
  },

  generateOriginal: () => {
    const { expressions, shareInputPins, circuitFlow, gateFacing, multiCircuitArrangement, gateSpacing } = get();
    
    // Parse all expressions
    const parsedExprs: Array<{ ast: ASTNode; outputName: string; exprIndex: number }> = [];
    const varsSet = new Set<string>();

    expressions.forEach((expr, index) => {
      if (!expr.text.trim()) return;
      try {
        const tokens = tokenize(expr.text);
        const { ast, outputName } = parse(tokens);
        parsedExprs.push({ ast, outputName, exprIndex: index });
        getASTVariables(ast).forEach(v => varsSet.add(v));
      } catch (e) {
        // ignore
      }
    });

    if (parsedExprs.length === 0) return;

    let circ = generateCombinedCircuit(parsedExprs, shareInputPins);
    circ = autoLayoutCircuit(
      circ,
      50,
      240,
      gateSpacing || 100,
      circuitFlow,
      gateFacing,
      multiCircuitArrangement
    );

    // Initialize inputs state
    const inputs = circ.components.filter((c) => c.type === 'input');
    const inputStates: Record<string, number> = {};
    inputs.forEach((inp) => {
      inputStates[inp.id] = 0;
    });

    const evaluated = evaluateCircuit(circ, inputStates);

    set({
      circuit: evaluated,
      inputStates,
      generationMode: 'original',
      zoom: 1.0,
      pan: { x: 0, y: 0 },
      variables: Array.from(varsSet).sort(),
    });
  },

  generateSimplified: () => {
    // Generate simplified on the first expression
    const { simplifiedAst, outputName, error } = get();
    if (error || !simplifiedAst) return;

    let circ = generateOriginalCircuit(simplifiedAst, outputName);
    circ = autoLayoutCircuit(
      circ,
      50,
      240,
      get().gateSpacing || 100,
      get().circuitFlow,
      get().gateFacing,
      get().multiCircuitArrangement
    );

    const inputs = circ.components.filter((c) => c.type === 'input');
    const inputStates: Record<string, number> = {};
    inputs.forEach((inp) => {
      inputStates[inp.id] = 0;
    });

    const evaluated = evaluateCircuit(circ, inputStates);

    set({
      circuit: evaluated,
      inputStates,
      generationMode: 'simplified',
      zoom: 1.0,
      pan: { x: 0, y: 0 },
    });
  },

  toggleInputState: (compId: string) => {
    const { circuit, inputStates } = get();
    const currentVal = inputStates[compId] || 0;
    const nextStates = { ...inputStates, [compId]: currentVal === 1 ? 0 : 1 };

    const evaluated = evaluateCircuit(circuit, nextStates);
    set({
      circuit: evaluated,
      inputStates: nextStates,
    });
  },

  dragComponent: (compId: string, x: number, y: number) => {
    const { circuit, gridSnap, inputStates, gateFacing } = get();

    const finalX = gridSnap ? Math.round(x / 10) * 10 : x;
    const finalY = gridSnap ? Math.round(y / 10) * 10 : y;

    const nextComponents = circuit.components.map((c) => {
      if (c.id === compId) {
        return { ...c, x: finalX, y: finalY };
      }
      return c;
    });

    const nextWires = circuit.wires.map((wire) => {
      const fromAffected = wire.from.componentId === compId;
      const toAffected = wire.to.componentId === compId;

      if (!fromAffected && !toAffected) return wire;

      const fromComp = nextComponents.find((c) => c.id === wire.from.componentId)!;
      const toComp = nextComponents.find((c) => c.id === wire.to.componentId)!;

      const activeFacingFrom = fromComp.facing || gateFacing;
      const activeFacingTo = toComp.facing || gateFacing;

      const start = getOutputPinCoords(fromComp, 50, activeFacingFrom);
      const end = getInputPinCoords(toComp, wire.to.pinIndex, 50, activeFacingTo);

      const x1 = gridSnap ? Math.round(start.x / 10) * 10 : start.x;
      const y1 = gridSnap ? Math.round(start.y / 10) * 10 : start.y;
      const x2 = gridSnap ? Math.round(end.x / 10) * 10 : end.x;
      const y2 = gridSnap ? Math.round(end.y / 10) * 10 : end.y;

      let pts: { x: number; y: number }[] = [];
      if (y1 === y2) {
        pts = [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ];
      } else {
        let xm = Math.round((x1 + x2) / 2 / 10) * 10;
        if (xm <= x1) xm = x1 + 20;
        else if (xm >= x2) xm = x2 - 20;

        pts = [
          { x: x1, y: y1 },
          { x: xm, y: y1 },
          { x: xm, y: y2 },
          { x: x2, y: y2 },
        ];
      }

      return {
        ...wire,
        points: pts,
      };
    });

    const nextCircuit = {
      components: nextComponents,
      wires: nextWires,
    };

    const evaluated = evaluateCircuit(nextCircuit, inputStates);

    set({
      circuit: evaluated,
    });
  },

  reLayout: () => {
    const { circuit, inputStates, circuitFlow, gateFacing, multiCircuitArrangement, gateSpacing } = get();
    if (circuit.components.length === 0) return;

    let circ = autoLayoutCircuit(
      circuit,
      50,
      240,
      gateSpacing || 100,
      circuitFlow,
      gateFacing,
      multiCircuitArrangement
    );
    const evaluated = evaluateCircuit(circ, inputStates);

    set({
      circuit: evaluated,
    });
  },

  clearCircuit: () => {
    set({
      circuit: { components: [], wires: [] },
      inputStates: {},
      generationMode: null,
      zoom: 1.0,
      pan: { x: 0, y: 0 },
      selectedComponentIds: [],
    });
  },

  setZoom: (zoom: number) => {
    const clamped = Math.max(0.2, Math.min(3.0, zoom));
    set({ zoom: clamped });
  },

  setPan: (pan: { x: number; y: number }) => set({ pan }),

  resetViewport: () => set({ zoom: 1.0, pan: { x: 0, y: 0 } }),

  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),

  toggleLabels: () => set((state) => ({ showLabels: !state.showLabels })),

  toggleGridSnap: () => set((state) => ({ gridSnap: !state.gridSnap })),

  setTheme: (theme: 'dark' | 'light') => {
    localStorage.setItem('cc_theme', theme);
    set({ theme });
  },

  setCanvasFontSize: (size: number) => {
    localStorage.setItem('cc_canvas_font_size', size.toString());
    set({ canvasFontSize: size });
  },

  toggleLeftPanel: () => set((state) => ({ isLeftPanelMinimized: !state.isLeftPanelMinimized })),
  toggleRightPanel: () => set((state) => ({ isRightPanelMinimized: !state.isRightPanelMinimized })),
  toggleBottomPanel: () => set((state) => ({ isBottomPanelMinimized: !state.isBottomPanelMinimized })),
  toggleBottomPanelExpanded: () => set((state) => ({ isBottomPanelExpanded: !state.isBottomPanelExpanded })),
  setFullscreen: (val: boolean) => set({ isFullscreenCanvas: val }),

  updateExportConfig: (config: Partial<ExportConfig>) => {
    set((state) => {
      const nextConfig = { ...state.exportConfig, ...config };
      localStorage.setItem('cc_export_config', JSON.stringify(nextConfig));
      return { exportConfig: nextConfig };
    });
  },

  savePreset: (name: string) => {
    set((state) => {
      const nextPresets = { ...state.presets, [name]: { ...state.exportConfig } };
      localStorage.setItem('cc_presets', JSON.stringify(nextPresets));
      return { presets: nextPresets, activePresetName: name };
    });
  },

  deletePreset: (name: string) => {
    set((state) => {
      if (name === 'Standard Medium') return {};
      const nextPresets = { ...state.presets };
      delete nextPresets[name];
      localStorage.setItem('cc_presets', JSON.stringify(nextPresets));
      return { presets: nextPresets, activePresetName: 'Standard Medium' };
    });
  },

  applyPreset: (name: string) => {
    const { presets } = get();
    if (presets[name]) {
      set({
        exportConfig: { ...presets[name] },
        activePresetName: name,
      });
      localStorage.setItem('cc_export_config', JSON.stringify(presets[name]));
    }
  },

  saveActiveProject: (name: string) => {
    const { expression, expressions, outputName, circuit, inputStates, generationMode, savedProjects, circuitFlow, gateFacing } = get();
    
    if (circuit.components.length === 0) return;

    const project: Project = {
      name,
      expression,
      expressions,
      outputName,
      circuit,
      inputStates,
      generationMode: generationMode || 'original',
      circuitFlow,
      gateFacing,
    };

    const nextProjects = { ...savedProjects, [name]: project };
    localStorage.setItem('cc_projects', JSON.stringify(nextProjects));

    set({
      savedProjects: nextProjects,
      activeProjectName: name,
    });
  },

  loadProject: (name: string) => {
    const { savedProjects } = get();
    const proj = savedProjects[name];
    if (!proj) return;

    set({
      expression: proj.expression,
      expressions: proj.expressions || [{ id: '1', text: proj.expression, error: null }],
      outputName: proj.outputName,
      circuit: proj.circuit,
      inputStates: proj.inputStates,
      generationMode: proj.generationMode,
      activeProjectName: name,
      error: null,
      circuitFlow: proj.circuitFlow || 'LR',
      gateFacing: proj.gateFacing || 'east',
    });
  },

  deleteProject: (name: string) => {
    set((state) => {
      const nextProjects = { ...state.savedProjects };
      delete nextProjects[name];
      localStorage.setItem('cc_projects', JSON.stringify(nextProjects));

      const activeName = state.activeProjectName === name ? null : state.activeProjectName;
      return {
        savedProjects: nextProjects,
        activeProjectName: activeName,
      };
    });
  },

  importProjectJson: (jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (
        parsed &&
        typeof parsed.expression === 'string' &&
        parsed.circuit &&
        Array.isArray(parsed.circuit.components)
      ) {
        const evaluated = evaluateCircuit(parsed.circuit, parsed.inputStates || {});
        set({
          expression: parsed.expression,
          expressions: parsed.expressions || [{ id: '1', text: parsed.expression, error: null }],
          outputName: parsed.outputName || 'F',
          circuit: evaluated,
          inputStates: parsed.inputStates || {},
          generationMode: parsed.generationMode || 'original',
          activeProjectName: parsed.name || 'Imported Circuit',
          error: null,
          circuitFlow: parsed.circuitFlow || 'LR',
          gateFacing: parsed.gateFacing || 'east',
        });
      } else {
        throw new Error('Invalid project structure');
      }
    } catch (e: any) {
      throw new Error(`Failed to import project: ${e.message}`);
    }
  },

  exportProjectJson: () => {
    const { expression, expressions, outputName, circuit, inputStates, generationMode, activeProjectName, circuitFlow, gateFacing } = get();
    return JSON.stringify({
      name: activeProjectName || 'Untitled Project',
      expression,
      expressions,
      outputName,
      circuit,
      inputStates,
      generationMode,
      circuitFlow,
      gateFacing,
    }, null, 2);
  },

  // Freeform Editing Implementations
  setActiveTool: (tool) => set({ activeTool: tool }),
  setSelectedComponentIds: (ids) => set({ selectedComponentIds: ids }),
  setSelectedWireIds: (ids) => set({ selectedWireIds: ids }),

  // ── History helpers ──
  undo: () => {
    const { history, historyIndex } = get();
    if (historyIndex <= 0) return;
    const prev = history[historyIndex - 1];
    set({ circuit: prev.circuit, inputStates: prev.inputStates, historyIndex: historyIndex - 1, selectedComponentIds: [], selectedWireIds: [] });
  },

  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex >= history.length - 1) return;
    const next = history[historyIndex + 1];
    set({ circuit: next.circuit, inputStates: next.inputStates, historyIndex: historyIndex + 1, selectedComponentIds: [], selectedWireIds: [] });
  },


  addComponent: (type, x, y) => {
    const { circuit, gridSnap, inputStates, history, historyIndex } = get();
    // Push current state to history before mutation
    const snapshot = { circuit: JSON.parse(JSON.stringify(circuit)), inputStates: { ...inputStates } };
    const nextHistory = [...history.slice(0, historyIndex + 1), snapshot].slice(-50);
    const finalX = gridSnap ? Math.round(x / 10) * 10 : x;
    const finalY = gridSnap ? Math.round(y / 10) * 10 : y;

    const id = `comp_${type}_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;

    let inputsCount = 2;
    if (type === 'not') inputsCount = 1;
    else if (['input', 'output', 'constant'].includes(type)) inputsCount = 0;

    const newComp: Component = {
      id,
      type,
      label: type === 'input' ? 'IN' : type === 'output' ? 'OUT' : '',
      x: finalX,
      y: finalY,
      inputsCount,
      value: 0,
      facing: 'east',
    };

    const nextComponents = [...circuit.components, newComp];
    const nextCircuit = { ...circuit, components: nextComponents };

    const nextInputStates = { ...inputStates };
    if (type === 'input') {
      nextInputStates[id] = 0;
    }

    const evaluated = evaluateCircuit(nextCircuit, nextInputStates);
    set({ circuit: evaluated, inputStates: nextInputStates, selectedComponentIds: [id], history: nextHistory, historyIndex: nextHistory.length - 1 });
  },

  removeComponent: (id) => {
    const { circuit, inputStates, selectedComponentIds, history, historyIndex } = get();
    const snapshot = { circuit: JSON.parse(JSON.stringify(circuit)), inputStates: { ...inputStates } };
    const nextHistory = [...history.slice(0, historyIndex + 1), snapshot].slice(-50);

    const nextComponents = circuit.components.filter((c) => c.id !== id);
    const nextWires = circuit.wires.filter((w) => w.from.componentId !== id && w.to.componentId !== id);
    const nextInputStates = { ...inputStates };
    delete nextInputStates[id];
    const nextCircuit = { components: nextComponents, wires: nextWires };
    const evaluated = evaluateCircuit(nextCircuit, nextInputStates);
    set({ circuit: evaluated, inputStates: nextInputStates, selectedComponentIds: selectedComponentIds.filter(cid => cid !== id), history: nextHistory, historyIndex: nextHistory.length - 1 });
  },

  addWire: (from, to) => {
    const { circuit, inputStates, gateFacing } = get();

    // Check if wire already exists
    const duplicate = circuit.wires.some(
      (w) => w.from.componentId === from.componentId &&
             w.from.pinIndex === from.pinIndex &&
             w.to.componentId === to.componentId &&
             w.to.pinIndex === to.pinIndex
    );
    if (duplicate) return;

    // Check if target input pin is already occupied
    const occupied = circuit.wires.find((w) => w.to.componentId === to.componentId && w.to.pinIndex === to.pinIndex);
    if (occupied) {
      // Remove occupied wire first
      circuit.wires = circuit.wires.filter(w => w.id !== occupied.id);
    }

    const fromComp = circuit.components.find((c) => c.id === from.componentId)!;
    const toComp = circuit.components.find((c) => c.id === to.componentId)!;

    const activeFacingFrom = fromComp.facing || gateFacing;
    const activeFacingTo = toComp.facing || gateFacing;

    const start = getOutputPinCoords(fromComp, 50, activeFacingFrom);
    const end = getInputPinCoords(toComp, to.pinIndex, 50, activeFacingTo);

    const x1 = Math.round(start.x / 10) * 10;
    const y1 = Math.round(start.y / 10) * 10;
    const x2 = Math.round(end.x / 10) * 10;
    const y2 = Math.round(end.y / 10) * 10;

    let pts: { x: number; y: number }[] = [];
    if (y1 === y2) {
      pts = [
        { x: x1, y: y1 },
        { x: x2, y: y2 },
      ];
    } else {
      let xm = Math.round((x1 + x2) / 2 / 10) * 10;
      if (xm <= x1) xm = x1 + 20;
      else if (xm >= x2) xm = x2 - 20;

      pts = [
        { x: x1, y: y1 },
        { x: xm, y: y1 },
        { x: xm, y: y2 },
        { x: x2, y: y2 },
      ];
    }

    const wireId = `wire_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`;
    const newWire: Wire = {
      id: wireId,
      from,
      to,
      points: pts,
      value: 0,
    };

    const nextCircuit = {
      components: circuit.components,
      wires: [...circuit.wires, newWire],
    };

    const evaluated = evaluateCircuit(nextCircuit, inputStates);
    const snapshot = { circuit: JSON.parse(JSON.stringify({ components: circuit.components, wires: circuit.wires })), inputStates: { ...inputStates } };
    const { history, historyIndex } = get();
    const nextHistory = [...history.slice(0, historyIndex + 1), snapshot].slice(-50);
    set({ circuit: evaluated, history: nextHistory, historyIndex: nextHistory.length - 1 });
  },

  removeWire: (id) => {
    const { circuit, inputStates, history, historyIndex } = get();
    const snapshot = { circuit: JSON.parse(JSON.stringify(circuit)), inputStates: { ...inputStates } };
    const nextHistory = [...history.slice(0, historyIndex + 1), snapshot].slice(-50);
    const nextWires = circuit.wires.filter((w) => w.id !== id);
    const nextCircuit = { ...circuit, wires: nextWires };
    const evaluated = evaluateCircuit(nextCircuit, inputStates);
    set({ circuit: evaluated, history: nextHistory, historyIndex: nextHistory.length - 1 });
  },

  updateComponentFacing: (id, facing) => {
    const { circuit, inputStates, gateFacing } = get();

    const nextComponents = circuit.components.map((c) => {
      if (c.id === id) {
        return { ...c, facing };
      }
      return c;
    });

    // Recalculate wires connected to this components
    const nextWires = circuit.wires.map((wire) => {
      const fromAffected = wire.from.componentId === id;
      const toAffected = wire.to.componentId === id;

      if (!fromAffected && !toAffected) return wire;

      const fromComp = nextComponents.find((c) => c.id === wire.from.componentId)!;
      const toComp = nextComponents.find((c) => c.id === wire.to.componentId)!;

      const activeFacingFrom = fromComp.facing || gateFacing;
      const activeFacingTo = toComp.facing || gateFacing;

      const start = getOutputPinCoords(fromComp, 50, activeFacingFrom);
      const end = getInputPinCoords(toComp, wire.to.pinIndex, 50, activeFacingTo);

      const x1 = Math.round(start.x / 10) * 10;
      const y1 = Math.round(start.y / 10) * 10;
      const x2 = Math.round(end.x / 10) * 10;
      const y2 = Math.round(end.y / 10) * 10;

      let pts: { x: number; y: number }[] = [];
      if (y1 === y2) {
        pts = [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ];
      } else {
        let xm = Math.round((x1 + x2) / 2 / 10) * 10;
        if (xm <= x1) xm = x1 + 20;
        else if (xm >= x2) xm = x2 - 20;

        pts = [
          { x: x1, y: y1 },
          { x: xm, y: y1 },
          { x: xm, y: y2 },
          { x: x2, y: y2 },
        ];
      }

      return {
        ...wire,
        points: pts,
      };
    });

    const nextCircuit = {
      components: nextComponents,
      wires: nextWires,
    };

    const evaluated = evaluateCircuit(nextCircuit, inputStates);
    set({
      circuit: evaluated,
    });
  },

  updateComponentLabel: (id, label) => {
    const { circuit } = get();
    const nextComponents = circuit.components.map((c) => {
      if (c.id === id) {
        return { ...c, label };
      }
      return c;
    });
    set({
      circuit: { ...circuit, components: nextComponents },
    });
  },

  dragComponents: (compIds, dx, dy) => {
    const { circuit, gridSnap, inputStates, gateFacing } = get();

    const nextComponents = circuit.components.map((c) => {
      if (compIds.includes(c.id)) {
        let nx = c.x + dx;
        let ny = c.y + dy;
        if (gridSnap) {
          nx = Math.round(nx / 10) * 10;
          ny = Math.round(ny / 10) * 10;
        }
        return { ...c, x: nx, y: ny };
      }
      return c;
    });

    const nextWires = circuit.wires.map((wire) => {
      const fromAffected = compIds.includes(wire.from.componentId);
      const toAffected = compIds.includes(wire.to.componentId);

      if (!fromAffected && !toAffected) return wire;

      const fromComp = nextComponents.find((c) => c.id === wire.from.componentId)!;
      const toComp = nextComponents.find((c) => c.id === wire.to.componentId)!;

      const activeFacingFrom = fromComp.facing || gateFacing;
      const activeFacingTo = toComp.facing || gateFacing;

      const start = getOutputPinCoords(fromComp, 50, activeFacingFrom);
      const end = getInputPinCoords(toComp, wire.to.pinIndex, 50, activeFacingTo);

      const x1 = gridSnap ? Math.round(start.x / 10) * 10 : start.x;
      const y1 = gridSnap ? Math.round(start.y / 10) * 10 : start.y;
      const x2 = gridSnap ? Math.round(end.x / 10) * 10 : end.x;
      const y2 = gridSnap ? Math.round(end.y / 10) * 10 : end.y;

      let pts: { x: number; y: number }[] = [];
      if (y1 === y2) {
        pts = [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ];
      } else {
        let xm = Math.round((x1 + x2) / 2 / 10) * 10;
        if (xm <= x1) xm = x1 + 20;
        else if (xm >= x2) xm = x2 - 20;

        pts = [
          { x: x1, y: y1 },
          { x: xm, y: y1 },
          { x: xm, y: y2 },
          { x: x2, y: y2 },
        ];
      }

      return {
        ...wire,
        points: pts,
      };
    });

    const nextCircuit = {
      components: nextComponents,
      wires: nextWires,
    };

    const evaluated = evaluateCircuit(nextCircuit, inputStates);
    set({
      circuit: evaluated,
    });
  },
}));
