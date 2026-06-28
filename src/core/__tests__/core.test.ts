import { describe, it, expect } from 'vitest';
import { tokenize } from '../parser/tokenizer';
import { parse } from '../parser/parser';
import { generateOriginalCircuit } from '../circuit/generateOriginalCircuit';
import { evaluateCircuit } from '../simulation/evaluate';
import { simplifyAST } from '../simplifier/simplify';
import { exportToLogisimClassic271 } from '../export/logisimClassic271Exporter';
import { xmlEscape } from '../export/xmlEscape';
import { DEFAULT_EXPORT_CONFIG } from '../export/logisimClassicXmlBuilder';

describe('CircuitCraft Core System Tests', () => {
  
  describe('1. Tokenizer Tests', () => {
    it('should tokenize basic operators correctly', () => {
      const tokens = tokenize('A AND B OR NOT C');
      const types = tokens.map((t) => t.type);
      expect(types).toContain('IDENTIFIER');
      expect(types).toContain('AND');
      expect(types).toContain('OR');
      expect(types).toContain('NOT');
    });

    it('should tokenize abbreviations and symbols', () => {
      const tokens = tokenize("A.B + C' ^ !D");
      const types = tokens.map((t) => t.type);
      expect(types).toEqual([
        'IDENTIFIER', // A
        'AND',        // .
        'IDENTIFIER', // B
        'OR',         // +
        'IDENTIFIER', // C
        'POSTFIX_NOT',// '
        'XOR',        // ^
        'NOT',        // !
        'IDENTIFIER', // D
        'EOF'
      ]);
    });

    it('should support implicit AND injection', () => {
      // "AB" should become "A AND B"
      const tokensAB = tokenize('AB');
      expect(tokensAB.map((t) => t.type)).toEqual([
        'IDENTIFIER',
        'AND', // injected
        'IDENTIFIER',
        'EOF',
      ]);

      // "A(B+C)" should become "A AND (B+C)"
      const tokensParentheses = tokenize('A(B+C)');
      expect(tokensParentheses.map((t) => t.type)).toEqual([
        'IDENTIFIER',
        'AND', // injected
        'LPAREN',
        'IDENTIFIER',
        'OR',
        'IDENTIFIER',
        'RPAREN',
        'EOF',
      ]);
    });
  });

  describe('2. Parser Tests', () => {
    it('should handle operator precedence correctly', () => {
      // NOT has higher precedence than AND, AND has higher precedence than OR
      // "A OR NOT B AND C" -> OR(A, AND(NOT(B), C))
      const { ast } = parse(tokenize('A OR NOT B AND C'));
      expect(ast.type).toBe('or');
      const orNode = ast as any;
      expect(orNode.left.type).toBe('variable');
      expect(orNode.left.name).toBe('A');
      expect(orNode.right.type).toBe('and');
    });

    it('should handle parentheses correctly', () => {
      // "(A OR B) AND C"
      const { ast } = parse(tokenize('(A OR B) AND C'));
      expect(ast.type).toBe('and');
      const andNode = ast as any;
      expect(andNode.left.type).toBe('or');
      expect(andNode.right.type).toBe('variable');
    });

    it('should support assignment parsing', () => {
      const { outputName, ast } = parse(tokenize('OUT_VAL = A & B'));
      expect(outputName).toBe('OUT_VAL');
      expect(ast.type).toBe('and');
    });
  });

  describe('3. Original Circuit Generation (No Simplification)', () => {
    it('should preserve original terms and not simplify', () => {
      // F = A.B + A.C + A.B.C
      // Original mode must generate all elements
      const { ast, outputName } = parse(tokenize('F = A.B + A.C + A.B.C'));
      const circuit = generateOriginalCircuit(ast, outputName);

      // Verify inputs: A, B, C should be created
      const inputs = circuit.components.filter((c) => c.type === 'input');
      expect(inputs.map((i) => i.label)).toEqual(['A', 'B', 'C']);

      // Verify that duplicate terms are preserved as independent gates
      const andGates = circuit.components.filter((c) => c.type === 'and');
      // For "A.B + A.C + A.B.C":
      // A.B (1 AND gate)
      // A.C (1 AND gate)
      // A.B.C (represented as AND(AND(A, B), C) -> 2 AND gates)
      // In total we have 4 AND gates
      expect(andGates.length).toBe(4);

      const orGates = circuit.components.filter((c) => c.type === 'or');
      // A.B + A.C + A.B.C (represented as OR(OR(term1, term2), term3) -> 2 OR gates)
      expect(orGates.length).toBe(2);
    });
  });

  describe('4. Simplification Engine Tests', () => {
    it('should simplify A.B + A.C + A.B.C to A.B + A.C', () => {
      const { ast } = parse(tokenize('A.B + A.C + A.B.C'));
      const { simplifiedExpression } = simplifyAST(ast);
      
      // Clean representation should contain A.B + A.C or A.C + A.B
      // (due to product terms ordering in QM)
      expect(simplifiedExpression).toContain('A');
      expect(simplifiedExpression).toContain('B');
      expect(simplifiedExpression).toContain('C');
      expect(simplifiedExpression).not.toContain('A . B . C'); // simplified out
    });

    it('should simplify simple consensus A.B + A.B\' to A', () => {
      const { ast } = parse(tokenize("A.B + A.B'"));
      const { simplifiedExpression } = simplifyAST(ast);
      expect(simplifiedExpression).toBe('A');
    });
  });

  describe('5. Circuit Simulation Tests', () => {
    it('should evaluate circuit states correctly', () => {
      const { ast, outputName } = parse(tokenize('F = (A AND B) OR (NOT C)'));
      const circuit = generateOriginalCircuit(ast, outputName);

      // Test Case 1: A=0, B=0, C=1 -> F = (0 AND 0) OR (NOT 1) = 0 OR 0 = 0
      const inputStates1 = {
        [circuit.components.find((c) => c.label === 'A')!.id]: 0,
        [circuit.components.find((c) => c.label === 'B')!.id]: 0,
        [circuit.components.find((c) => c.label === 'C')!.id]: 1,
      };
      const result1 = evaluateCircuit(circuit, inputStates1);
      const outputVal1 = result1.components.find((c) => c.type === 'output')!.value;
      expect(outputVal1).toBe(0);

      // Test Case 2: A=1, B=1, C=1 -> F = (1 AND 1) OR (NOT 1) = 1 OR 0 = 1
      const inputStates2 = {
        [circuit.components.find((c) => c.label === 'A')!.id]: 1,
        [circuit.components.find((c) => c.label === 'B')!.id]: 1,
        [circuit.components.find((c) => c.label === 'C')!.id]: 1,
      };
      const result2 = evaluateCircuit(circuit, inputStates2);
      const outputVal2 = result2.components.find((c) => c.type === 'output')!.value;
      expect(outputVal2).toBe(1);

      // Test Case 3: A=0, B=0, C=0 -> F = (0 AND 0) OR (NOT 0) = 0 OR 1 = 1
      const inputStates3 = {
        [circuit.components.find((c) => c.label === 'A')!.id]: 0,
        [circuit.components.find((c) => c.label === 'B')!.id]: 0,
        [circuit.components.find((c) => c.label === 'C')!.id]: 0,
      };
      const result3 = evaluateCircuit(circuit, inputStates3);
      const outputVal3 = result3.components.find((c) => c.type === 'output')!.value;
      expect(outputVal3).toBe(1);
    });
  });

  describe('6. Logisim Classic 2.7.1 Exporter Tests', () => {
    it('should generate valid XML and escape strings', () => {
      const { ast, outputName } = parse(tokenize('F = A.B + C'));
      const circuit = generateOriginalCircuit(ast, outputName);
      
      const config = {
        ...DEFAULT_EXPORT_CONFIG,
        expressionText: 'A.B + C',
        authorText: 'Test <Author>', // checks escaping
        addAuthor: true,
      };

      const { xmlContent, report } = exportToLogisimClassic271(circuit, config);

      expect(report.isValid).toBe(true);
      expect(xmlContent).toContain('<?xml version="1.0" encoding="UTF-8" standalone="no"?>');
      expect(xmlContent).toContain('<project source="2.7.1" version="1.0">');
      expect(xmlContent).toContain('name="AND Gate"');
      expect(xmlContent).toContain('name="OR Gate"');
      expect(xmlContent).toContain('Test &lt;Author&gt;'); // xml escaped
      expect(xmlContent).toContain('Expression: A.B + C');
      expect(xmlContent).toContain('A.B + C');
    });
  });

  describe('7. XML Escaper Tests', () => {
    it('should escape XML entities', () => {
      expect(xmlEscape('A < B & C > D " E \' F')).toBe('A &lt; B &amp; C &gt; D &quot; E &apos; F');
    });
  });
});
