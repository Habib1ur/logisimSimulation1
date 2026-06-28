import type { ASTNode } from '../ast/types';
import type { Circuit } from './netlist';
import { simplifyAST } from '../simplifier/simplify';
import { generateOriginalCircuit } from './generateOriginalCircuit';

export function generateSimplifiedCircuit(ast: ASTNode, outputName: string): Circuit {
  const { simplifiedAst } = simplifyAST(ast);
  return generateOriginalCircuit(simplifiedAst, outputName);
}
