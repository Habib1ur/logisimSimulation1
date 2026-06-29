export type ComponentType =
  | 'input'
  | 'output'
  | 'constant'
  | 'not'
  | 'and'
  | 'or'
  | 'nand'
  | 'nor'
  | 'xor'
  | 'xnor';

export interface Component {
  id: string;
  type: ComponentType;
  label: string;
  x: number;
  y: number;
  inputsCount: number;
  value: number; // Simulated state (0 or 1)
  constantValue?: boolean; // For constant components (true/false)
  exprIndex?: number; // Multi-circuit expression index mapping
  facing?: 'east' | 'west' | 'south' | 'north';
}

export interface Wire {
  id: string;
  from: { componentId: string; pinIndex: number }; // pinIndex = 0 for output pin of source component (usually components have 1 output)
  to: { componentId: string; pinIndex: number }; // pinIndex = 0, 1... for input pin of target component
  points: { x: number; y: number }[]; // Snap-to-grid coordinate path
  value: number; // Simulated state (0 or 1)
}

export interface Circuit {
  components: Component[];
  wires: Wire[];
}
