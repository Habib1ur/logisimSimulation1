import { create } from 'zustand';
import type { ASTNode } from '../core/ast/types';
import type { Circuit } from '../core/circuit/netlist';
import { tokenize } from '../core/parser/tokenizer';
import { parse } from '../core/parser/parser';
import { generateOriginalCircuit } from '../core/circuit/generateOriginalCircuit';
import { autoLayoutCircuit, getInputPinCoords, getOutputPinCoords } from '../core/layout/autoLayout';
import { evaluateCircuit } from '../core/simulation/evaluate';
import { simplifyAST, getASTVariables } from '../core/simplifier/simplify';
import type { ExportConfig } from '../core/export/logisimClassicXmlBuilder';
import { DEFAULT_EXPORT_CONFIG } from '../core/export/logisimClassicXmlBuilder';

export interface Project {
  name: string;
  expression: string;
  outputName: string;
  circuit: Circuit;
  inputStates: Record<string, number>;
  generationMode: 'original' | 'simplified';
}

interface CircuitStoreState {
  // Parsing and expression states
  expression: string;
  outputName: string;
  error: string | null;
  ast: ASTNode | null;
  variables: string[];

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

  // UI layout states
  isLeftPanelMinimized: boolean;
  isRightPanelMinimized: boolean;
  isBottomPanelMinimized: boolean;
  isBottomPanelExpanded: boolean;
  isFullscreenCanvas: boolean;
  theme: 'dark' | 'light';

  // Export configs & presets
  exportConfig: ExportConfig;
  presets: Record<string, ExportConfig>;
  activePresetName: string;

  // Saved projects in LocalStorage
  savedProjects: Record<string, Project>;
  activeProjectName: string | null;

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

export const useCircuitStore = create<CircuitStoreState>((set, get) => ({
  expression: 'F = A.B + C',
  outputName: 'F',
  error: null,
  ast: null,
  variables: [],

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

  isLeftPanelMinimized: false,
  isRightPanelMinimized: false,
  isBottomPanelMinimized: false,
  isBottomPanelExpanded: false,
  isFullscreenCanvas: false,
  theme: savedTheme,

  exportConfig: savedExportConfig,
  presets: savedPresets,
  activePresetName: 'Standard Medium',

  savedProjects: savedProjectsList,
  activeProjectName: null,

  setExpression: (expr: string) => {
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

      // Check if it's simplifiable
      let simplExpression = '';
      let simplAst: ASTNode | null = null;
      let isSimpl = false;

      if (vars.length > 0 && vars.length <= 5) {
        try {
          const { simplifiedAst, simplifiedExpression } = simplifyAST(ast);
          simplExpression = simplifiedExpression;
          simplAst = simplifiedAst;
          // Simple check if expression is simplifiable (e.g. length of simplified string is shorter or different structure)
          isSimpl = simplifiedExpression !== expr.replace(/\s+/g, '');
        } catch (e) {
          // ignore simplification error for too large variables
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

  generateOriginal: () => {
    const { ast, outputName, error } = get();
    if (error || !ast) return;

    let circ = generateOriginalCircuit(ast, outputName);
    circ = autoLayoutCircuit(circ);

    // Initialize inputs state
    const inputs = circ.components.filter((c) => c.type === 'input');
    const inputStates: Record<string, number> = {};
    inputs.forEach((inp) => {
      inputStates[inp.id] = 0; // Default off
    });

    // Evaluate circuit with default inputs
    const evaluated = evaluateCircuit(circ, inputStates);

    set({
      circuit: evaluated,
      inputStates,
      generationMode: 'original',
      zoom: 1.0,
      pan: { x: 0, y: 0 },
    });
  },

  generateSimplified: () => {
    const { simplifiedAst, outputName, error } = get();
    if (error || !simplifiedAst) return;

    // Build circuit directly from simplified AST
    let circ = generateOriginalCircuit(simplifiedAst, outputName);
    circ = autoLayoutCircuit(circ);

    // Initialize inputs state
    const inputs = circ.components.filter((c) => c.type === 'input');
    const inputStates: Record<string, number> = {};
    inputs.forEach((inp) => {
      inputStates[inp.id] = 0;
    });

    // Evaluate circuit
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
    const { circuit, gridSnap, inputStates } = get();

    // Snap to 10 if enabled
    const finalX = gridSnap ? Math.round(x / 10) * 10 : x;
    const finalY = gridSnap ? Math.round(y / 10) * 10 : y;

    const nextComponents = circuit.components.map((c) => {
      if (c.id === compId) {
        return { ...c, x: finalX, y: finalY };
      }
      return c;
    });

    // Recalculate wire points for any wire connected to the dragged component
    const nextWires = circuit.wires.map((wire) => {
      const fromAffected = wire.from.componentId === compId;
      const toAffected = wire.to.componentId === compId;

      if (!fromAffected && !toAffected) return wire;

      const fromComp = nextComponents.find((c) => c.id === wire.from.componentId)!;
      const toComp = nextComponents.find((c) => c.id === wire.to.componentId)!;

      const start = getOutputPinCoords(fromComp);
      const end = getInputPinCoords(toComp, wire.to.pinIndex);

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

    // Re-evaluate to maintain correct visual states
    const evaluated = evaluateCircuit(nextCircuit, inputStates);

    set({
      circuit: evaluated,
    });
  },

  reLayout: () => {
    const { circuit, inputStates } = get();
    if (circuit.components.length === 0) return;

    let circ = autoLayoutCircuit(circuit);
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
    });
  },

  setZoom: (zoom: number) => {
    // Clamp zoom between 0.2 and 3.0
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
      if (name === 'Standard Medium') return {}; // Prevent deleting standard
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
    const { expression, outputName, circuit, inputStates, generationMode, savedProjects } = get();
    
    if (circuit.components.length === 0) return;

    const project: Project = {
      name,
      expression,
      outputName,
      circuit,
      inputStates,
      generationMode: generationMode || 'original',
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
      outputName: proj.outputName,
      circuit: proj.circuit,
      inputStates: proj.inputStates,
      generationMode: proj.generationMode,
      activeProjectName: name,
      error: null,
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
        // Evaluate logic values for imported circuit
        const evaluated = evaluateCircuit(parsed.circuit, parsed.inputStates || {});
        set({
          expression: parsed.expression,
          outputName: parsed.outputName || 'F',
          circuit: evaluated,
          inputStates: parsed.inputStates || {},
          generationMode: parsed.generationMode || 'original',
          activeProjectName: parsed.name || 'Imported Circuit',
          error: null,
        });
      } else {
        throw new Error('Invalid project structure');
      }
    } catch (e: any) {
      throw new Error(`Failed to import project: ${e.message}`);
    }
  },

  exportProjectJson: () => {
    const { expression, outputName, circuit, inputStates, generationMode, activeProjectName } = get();
    return JSON.stringify({
      name: activeProjectName || 'Untitled Project',
      expression,
      outputName,
      circuit,
      inputStates,
      generationMode,
    }, null, 2);
  },
}));
