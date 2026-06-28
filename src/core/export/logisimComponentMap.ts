import type { ComponentType } from '../circuit/netlist';

export interface LogisimComponentDef {
  lib: string;
  name: string;
}

export const LOGISIM_COMPONENT_MAP: Record<ComponentType, LogisimComponentDef> = {
  input: { lib: '0', name: 'Pin' },
  output: { lib: '0', name: 'Pin' },
  constant: { lib: '0', name: 'Constant' },
  not: { lib: '1', name: 'NOT Gate' },
  and: { lib: '1', name: 'AND Gate' },
  or: { lib: '1', name: 'OR Gate' },
  nand: { lib: '1', name: 'NAND Gate' },
  nor: { lib: '1', name: 'NOR Gate' },
  xor: { lib: '1', name: 'XOR Gate' },
  xnor: { lib: '1', name: 'XNOR Gate' },
};
