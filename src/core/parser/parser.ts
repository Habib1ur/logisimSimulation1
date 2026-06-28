import type { Token } from './tokenizer';
import type { ASTNode } from '../ast/types';

export interface ParseResult {
  outputName: string;
  ast: ASTNode;
}

export function parse(tokens: Token[]): ParseResult {
  let index = 0;

  function peek(): Token {
    return tokens[index];
  }

  function consume(expectedType?: string): Token {
    const tok = tokens[index];
    if (expectedType && tok.type !== expectedType) {
      throw new Error(
        `Syntax Error: Expected token of type "${expectedType}" but got "${tok.type}" at position ${tok.position}`
      );
    }
    if (tok.type !== 'EOF') {
      index++;
    }
    return tok;
  }

  // Parse optional output assignment, e.g. "F = ..."
  let outputName = 'F';
  if (
    tokens.length > 1 &&
    tokens[0].type === 'IDENTIFIER' &&
    tokens[1].type === 'EQUALS'
  ) {
    outputName = tokens[0].value;
    consume('IDENTIFIER');
    consume('EQUALS');
  }

  function parseExpression(): ASTNode {
    return parseOrNor();
  }

  // Lowest precedence: OR, NOR
  function parseOrNor(): ASTNode {
    let node = parseXorXnor();
    while (peek().type === 'OR' || peek().type === 'NOR') {
      const token = consume();
      const right = parseXorXnor();
      node = {
        type: token.type === 'OR' ? 'or' : 'nor',
        left: node,
        right,
      };
    }
    return node;
  }

  // Next precedence: XOR, XNOR
  function parseXorXnor(): ASTNode {
    let node = parseAndNand();
    while (peek().type === 'XOR' || peek().type === 'XNOR') {
      const token = consume();
      const right = parseAndNand();
      node = {
        type: token.type === 'XOR' ? 'xor' : 'xnor',
        left: node,
        right,
      };
    }
    return node;
  }

  // Next precedence: AND, NAND
  function parseAndNand(): ASTNode {
    let node = parseNotExpr();
    while (peek().type === 'AND' || peek().type === 'NAND') {
      const token = consume();
      const right = parseNotExpr();
      node = {
        type: token.type === 'AND' ? 'and' : 'nand',
        left: node,
        right,
      };
    }
    return node;
  }

  // Next precedence: prefix NOT, postfix NOT
  function parseNotExpr(): ASTNode {
    if (peek().type === 'NOT') {
      consume('NOT');
      const child = parseNotExpr();
      return { type: 'not', child };
    }

    let node = parsePrimary();

    // Check for trailing apostrophes (postfix NOT)
    while (peek().type === 'POSTFIX_NOT') {
      consume('POSTFIX_NOT');
      node = { type: 'not', child: node };
    }

    return node;
  }

  // Highest precedence: variables, constants, parentheses
  function parsePrimary(): ASTNode {
    const token = peek();

    if (token.type === 'IDENTIFIER') {
      consume('IDENTIFIER');
      return { type: 'variable', name: token.value };
    }

    if (token.type === 'CONSTANT') {
      consume('CONSTANT');
      return { type: 'constant', value: token.value === '1' };
    }

    if (token.type === 'LPAREN') {
      consume('LPAREN');
      const node = parseExpression();
      consume('RPAREN');
      return node;
    }

    throw new Error(
      `Syntax Error: Unexpected token "${token.value || token.type}" at position ${token.position}`
    );
  }

  const ast = parseExpression();

  if (peek().type !== 'EOF') {
    throw new Error(
      `Syntax Error: Unexpected trailing input "${peek().value}" at position ${peek().position}`
    );
  }

  return { outputName, ast };
}
