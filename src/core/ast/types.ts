export type ASTNodeType =
  | 'variable'
  | 'constant'
  | 'not'
  | 'and'
  | 'or'
  | 'xor'
  | 'nand'
  | 'nor'
  | 'xnor';

export interface VariableNode {
  type: 'variable';
  name: string;
}

export interface ConstantNode {
  type: 'constant';
  value: boolean;
}

export interface UnaryOpNode {
  type: 'not';
  child: ASTNode;
}

export interface BinaryOpNode {
  type: 'and' | 'or' | 'xor' | 'nand' | 'nor' | 'xnor';
  left: ASTNode;
  right: ASTNode;
}

export type ASTNode = VariableNode | ConstantNode | UnaryOpNode | BinaryOpNode;
