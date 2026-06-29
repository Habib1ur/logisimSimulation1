import type { ASTNode } from '../ast/types';
import type { Circuit, Component, Wire } from './netlist';

export function generateOriginalCircuit(ast: ASTNode, outputName: string): Circuit {
  const components: Component[] = [];
  const wires: Wire[] = [];

  let nextIdVal = 0;
  function getUniqueId(prefix: string): string {
    return `${prefix}_${nextIdVal++}`;
  }

  // 1. Find all unique variables in the AST
  const variables = new Set<string>();
  function collectVariables(node: ASTNode) {
    if (node.type === 'variable') {
      variables.add(node.name);
    } else if (node.type === 'not') {
      collectVariables(node.child);
    } else if (node.type !== 'constant') {
      collectVariables(node.left);
      collectVariables(node.right);
    }
  }
  collectVariables(ast);

  // 2. Create input components for variables
  const inputMap: Record<string, string> = {};
  Array.from(variables)
    .sort()
    .forEach((varName) => {
      const id = getUniqueId(`in_${varName}`);
      inputMap[varName] = id;
      components.push({
        id,
        type: 'input',
        label: varName,
        x: 0,
        y: 0,
        inputsCount: 0,
        value: 0,
      });
    });

  // 3. Helper to recursively construct components and logic connections
  function build(node: ASTNode): { componentId: string; pinIndex: number } {
    if (node.type === 'variable') {
      return { componentId: inputMap[node.name], pinIndex: 0 };
    }

    if (node.type === 'constant') {
      const id = getUniqueId('const');
      components.push({
        id,
        type: 'constant',
        label: node.value ? '1' : '0',
        x: 0,
        y: 0,
        inputsCount: 0,
        value: node.value ? 1 : 0,
        constantValue: node.value,
      });
      return { componentId: id, pinIndex: 0 };
    }

    if (node.type === 'not') {
      const id = getUniqueId('not');
      components.push({
        id,
        type: 'not',
        label: '',
        x: 0,
        y: 0,
        inputsCount: 1,
        value: 0,
      });

      const childSrc = build(node.child);
      wires.push({
        id: getUniqueId('wire'),
        from: childSrc,
        to: { componentId: id, pinIndex: 0 },
        points: [],
        value: 0,
      });

      return { componentId: id, pinIndex: 0 };
    }

    // Binary operations: and, or, xor, nand, nor, xnor
    const id = getUniqueId(node.type);
    components.push({
      id,
      type: node.type,
      label: '',
      x: 0,
      y: 0,
      inputsCount: 2,
      value: 0,
    });

    const leftSrc = build(node.left);
    const rightSrc = build(node.right);

    wires.push({
      id: getUniqueId('wire'),
      from: leftSrc,
      to: { componentId: id, pinIndex: 0 },
      points: [],
      value: 0,
    });

    wires.push({
      id: getUniqueId('wire'),
      from: rightSrc,
      to: { componentId: id, pinIndex: 1 },
      points: [],
      value: 0,
    });

    return { componentId: id, pinIndex: 0 };
  }

  // 4. Build output component
  const outId = getUniqueId(`out_${outputName}`);
  components.push({
    id: outId,
    type: 'output',
    label: outputName,
    x: 0,
    y: 0,
    inputsCount: 1,
    value: 0,
  });

  const rootSrc = build(ast);
  wires.push({
    id: getUniqueId('wire'),
    from: rootSrc,
    to: { componentId: outId, pinIndex: 0 },
    points: [],
    value: 0,
  });

  return { components, wires };
}

export function generateCombinedCircuit(
  parsedExprs: Array<{ ast: ASTNode; outputName: string; exprIndex: number }>,
  shareInputPins: boolean
): Circuit {
  const components: Component[] = [];
  const wires: Wire[] = [];

  let nextIdVal = 0;
  function getUniqueId(prefix: string): string {
    return `${prefix}_${nextIdVal++}`;
  }

  // 1. Keep track of shared inputs
  const sharedInputMap: Record<string, string> = {};

  parsedExprs.forEach(({ ast, outputName, exprIndex }) => {
    // Find all unique variables in this AST
    const variables = new Set<string>();
    function collectVariables(node: ASTNode) {
      if (node.type === 'variable') {
        variables.add(node.name);
      } else if (node.type === 'not') {
        collectVariables(node.child);
      } else if (node.type !== 'constant') {
        collectVariables(node.left);
        collectVariables(node.right);
      }
    }
    collectVariables(ast);

    // Create input components
    const inputMap: Record<string, string> = {};
    Array.from(variables)
      .sort()
      .forEach((varName) => {
        if (shareInputPins) {
          if (!sharedInputMap[varName]) {
            const id = `in_shared_${varName}`;
            sharedInputMap[varName] = id;
            components.push({
              id,
              type: 'input',
              label: varName,
              x: 0,
              y: 0,
              inputsCount: 0,
              value: 0,
            });
          }
          inputMap[varName] = sharedInputMap[varName];
        } else {
          // duplicated inputs
          const id = `in_expr_${exprIndex}_${varName}`;
          inputMap[varName] = id;
          components.push({
            id,
            type: 'input',
            label: varName,
            x: 0,
            y: 0,
            inputsCount: 0,
            value: 0,
            exprIndex,
          });
        }
      });

    // Helper to recursively construct components and connections
    function build(node: ASTNode): { componentId: string; pinIndex: number } {
      if (node.type === 'variable') {
        return { componentId: inputMap[node.name], pinIndex: 0 };
      }

      if (node.type === 'constant') {
        const id = getUniqueId(`const_expr_${exprIndex}`);
        components.push({
          id,
          type: 'constant',
          label: node.value ? '1' : '0',
          x: 0,
          y: 0,
          inputsCount: 0,
          value: node.value ? 1 : 0,
          constantValue: node.value,
          exprIndex,
        });
        return { componentId: id, pinIndex: 0 };
      }

      if (node.type === 'not') {
        const id = getUniqueId(`not_expr_${exprIndex}`);
        components.push({
          id,
          type: 'not',
          label: '',
          x: 0,
          y: 0,
          inputsCount: 1,
          value: 0,
          exprIndex,
        });

        const childSrc = build(node.child);
        wires.push({
          id: getUniqueId(`wire_expr_${exprIndex}`),
          from: childSrc,
          to: { componentId: id, pinIndex: 0 },
          points: [],
          value: 0,
        });

        return { componentId: id, pinIndex: 0 };
      }

      // Binary operations: and, or, xor, nand, nor, xnor
      const id = getUniqueId(`${node.type}_expr_${exprIndex}`);
      components.push({
        id,
        type: node.type,
        label: '',
        x: 0,
        y: 0,
        inputsCount: 2,
        value: 0,
        exprIndex,
      });

      const leftSrc = build(node.left);
      const rightSrc = build(node.right);

      wires.push({
        id: getUniqueId(`wire_expr_${exprIndex}`),
        from: leftSrc,
        to: { componentId: id, pinIndex: 0 },
        points: [],
        value: 0,
      });

      wires.push({
        id: getUniqueId(`wire_expr_${exprIndex}`),
        from: rightSrc,
        to: { componentId: id, pinIndex: 1 },
        points: [],
        value: 0,
      });

      return { componentId: id, pinIndex: 0 };
    }

    // Build output component
    const outId = `out_expr_${exprIndex}_${outputName}`;
    components.push({
      id: outId,
      type: 'output',
      label: outputName,
      x: 0,
      y: 0,
      inputsCount: 1,
      value: 0,
      exprIndex,
    });

    const rootSrc = build(ast);
    wires.push({
      id: getUniqueId(`wire_expr_${exprIndex}`),
      from: rootSrc,
      to: { componentId: outId, pinIndex: 0 },
      points: [],
      value: 0,
    });
  });

  return { components, wires };
}
