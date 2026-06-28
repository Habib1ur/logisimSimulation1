import type { ASTNode } from '../ast/types';

// Self-contained AST evaluator for truth table generation
export function evaluateAST(node: ASTNode, inputs: Record<string, boolean>): boolean {
  switch (node.type) {
    case 'variable':
      return !!inputs[node.name];
    case 'constant':
      return node.value;
    case 'not':
      return !evaluateAST(node.child, inputs);
    case 'and':
      return evaluateAST(node.left, inputs) && evaluateAST(node.right, inputs);
    case 'or':
      return evaluateAST(node.left, inputs) || evaluateAST(node.right, inputs);
    case 'xor':
      return evaluateAST(node.left, inputs) !== evaluateAST(node.right, inputs);
    case 'nand':
      return !(evaluateAST(node.left, inputs) && evaluateAST(node.right, inputs));
    case 'nor':
      return !(evaluateAST(node.left, inputs) || evaluateAST(node.right, inputs));
    case 'xnor':
      return evaluateAST(node.left, inputs) === evaluateAST(node.right, inputs);
    default:
      return false;
  }
}

// Find all unique variables in the AST
export function getASTVariables(node: ASTNode): string[] {
  const vars = new Set<string>();
  function collect(n: ASTNode) {
    if (n.type === 'variable') {
      vars.add(n.name);
    } else if (n.type === 'not') {
      collect(n.child);
    } else if (n.type !== 'constant') {
      collect(n.left);
      collect(n.right);
    }
  }
  collect(node);
  return Array.from(vars).sort();
}

// Convert AST Node back to string for display
export function astToString(node: ASTNode): string {
  switch (node.type) {
    case 'variable':
      return node.name;
    case 'constant':
      return node.value ? '1' : '0';
    case 'not':
      // If child is variable, we can write A', otherwise NOT (expression)
      if (node.child.type === 'variable') {
        return `${node.child.name}'`;
      }
      return `NOT(${astToString(node.child)})`;
    case 'and':
      return `(${astToString(node.left)} . ${astToString(node.right)})`;
    case 'or':
      return `(${astToString(node.left)} + ${astToString(node.right)})`;
    case 'xor':
      return `(${astToString(node.left)} ^ ${astToString(node.right)})`;
    case 'nand':
      return `(${astToString(node.left)} NAND ${astToString(node.right)})`;
    case 'nor':
      return `(${astToString(node.left)} NOR ${astToString(node.right)})`;
    case 'xnor':
      return `(${astToString(node.left)} XNOR ${astToString(node.right)})`;
    default:
      return '';
  }
}

interface Implicant {
  mask: string; // e.g. "10-1"
  minterms: number[]; // minterms covered
  used: boolean;
}

// Quine-McCluskey boolean simplifier
export function simplifyAST(ast: ASTNode): { simplifiedAst: ASTNode; simplifiedExpression: string } {
  const vars = getASTVariables(ast);
  const n = vars.length;

  if (n === 0) {
    return { simplifiedAst: ast, simplifiedExpression: astToString(ast) };
  }

  if (n > 5) {
    throw new Error('Expressions with more than 5 variables cannot be simplified.');
  }

  // 1. Generate truth table to collect minterms
  const minterms: number[] = [];
  const numRows = Math.pow(2, n);
  for (let i = 0; i < numRows; i++) {
    const inputs: Record<string, boolean> = {};
    for (let v = 0; v < n; v++) {
      // MSB represents first variable, LSB represents last variable
      inputs[vars[v]] = ((i >> (n - 1 - v)) & 1) === 1;
    }
    if (evaluateAST(ast, inputs)) {
      minterms.push(i);
    }
  }

  // 2. Handle constant cases
  if (minterms.length === 0) {
    const constantNode: ASTNode = { type: 'constant', value: false };
    return { simplifiedAst: constantNode, simplifiedExpression: '0' };
  }
  if (minterms.length === numRows) {
    const constantNode: ASTNode = { type: 'constant', value: true };
    return { simplifiedAst: constantNode, simplifiedExpression: '1' };
  }

  // Helper to convert index to binary string representation
  function toBinaryString(val: number): string {
    let str = val.toString(2);
    while (str.length < n) {
      str = '0' + str;
    }
    return str;
  }

  // 3. Quine-McCluskey Tabulation
  let currentGroup: Implicant[] = minterms.map((m) => ({
    mask: toBinaryString(m),
    minterms: [m],
    used: false,
  }));

  const primeImplicants: Implicant[] = [];

  while (currentGroup.length > 0) {
    const nextGroup: Implicant[] = [];
    const mergedPairs = new Set<string>();

    for (let i = 0; i < currentGroup.length; i++) {
      for (let j = i + 1; j < currentGroup.length; j++) {
        const t1 = currentGroup[i];
        const t2 = currentGroup[j];

        // Check if they differ by exactly one character
        let diffCount = 0;
        let diffIdx = -1;
        for (let k = 0; k < n; k++) {
          if (t1.mask[k] !== t2.mask[k]) {
            diffCount++;
            diffIdx = k;
          }
        }

        if (diffCount === 1) {
          t1.used = true;
          t2.used = true;

          const newMask = t1.mask.substring(0, diffIdx) + '-' + t1.mask.substring(diffIdx + 1);
          const newMinterms = Array.from(new Set([...t1.minterms, ...t2.minterms])).sort((a, b) => a - b);
          const key = newMask;

          if (!mergedPairs.has(key)) {
            mergedPairs.add(key);
            nextGroup.push({
              mask: newMask,
              minterms: newMinterms,
              used: false,
            });
          }
        }
      }
    }

    // Save unused implicants as Prime Implicants
    for (const implicant of currentGroup) {
      if (!implicant.used) {
        // Prevent duplicate prime implicants
        if (!primeImplicants.some((p) => p.mask === implicant.mask)) {
          primeImplicants.push(implicant);
        }
      }
    }

    currentGroup = nextGroup;
  }

  // 4. Prime Implicant Chart Solver (Greedy set cover for <= 5 variables)
  const remainingMinterms = new Set<number>(minterms);
  const selectedImplicants: Implicant[] = [];

  // Find Essential Prime Implicants first
  let essentialFound = true;
  while (essentialFound && remainingMinterms.size > 0) {
    essentialFound = false;
    const coverageCount: Record<number, Implicant[]> = {};
    for (const m of remainingMinterms) {
      coverageCount[m] = [];
    }

    for (const pi of primeImplicants) {
      for (const m of pi.minterms) {
        if (remainingMinterms.has(m)) {
          coverageCount[m].push(pi);
        }
      }
    }

    // Check if there is any minterm covered by exactly 1 prime implicant
    for (const m of remainingMinterms) {
      if (coverageCount[m].length === 1) {
        const epi = coverageCount[m][0];
        selectedImplicants.push(epi);
        epi.minterms.forEach((mt) => remainingMinterms.delete(mt));
        essentialFound = true;
        break; // Re-evaluate covers
      }
    }
  }

  // If there are still uncovered minterms, run a simple backtracking solver to find the minimal additional set of prime implicants
  if (remainingMinterms.size > 0) {
    const remainingPIs = primeImplicants.filter((pi) =>
      pi.minterms.some((m) => remainingMinterms.has(m))
    );

    const mintermArr = Array.from(remainingMinterms);
    let bestCover: Implicant[] = [];
    let bestCoverSize = Infinity;

    function search(index: number, currentCover: Implicant[], covered: Set<number>) {
      if (covered.size === mintermArr.length) {
        if (currentCover.length < bestCoverSize) {
          bestCover = [...currentCover];
          bestCoverSize = currentCover.length;
        }
        return;
      }
      if (index >= remainingPIs.length) return;
      if (currentCover.length >= bestCoverSize) return;

      const pi = remainingPIs[index];
      // Option 1: Include this prime implicant
      const nextCovered = new Set(covered);
      let coversNewMinterm = false;
      pi.minterms.forEach((m) => {
        if (remainingMinterms.has(m)) {
          if (!nextCovered.has(m)) {
            nextCovered.add(m);
            coversNewMinterm = true;
          }
        }
      });

      if (coversNewMinterm) {
        search(index + 1, [...currentCover, pi], nextCovered);
      }

      // Option 2: Exclude this prime implicant
      search(index + 1, currentCover, covered);
    }

    search(0, [], new Set<number>());

    if (bestCoverSize !== Infinity) {
      selectedImplicants.push(...bestCover);
    }
  }

  // 5. Build simplified AST from the selected covers
  // We represent the cover as a sum-of-products (OR of AND terms)
  const productNodes: ASTNode[] = [];

  for (const pi of selectedImplicants) {
    const literalNodes: ASTNode[] = [];
    for (let k = 0; k < n; k++) {
      const char = pi.mask[k];
      if (char === '1') {
        literalNodes.push({ type: 'variable', name: vars[k] });
      } else if (char === '0') {
        literalNodes.push({
          type: 'not',
          child: { type: 'variable', name: vars[k] },
        });
      }
    }

    // Chain literals with AND nodes
    if (literalNodes.length === 0) {
      productNodes.push({ type: 'constant', value: true });
    } else {
      let product = literalNodes[0];
      for (let i = 1; i < literalNodes.length; i++) {
        product = { type: 'and', left: product, right: literalNodes[i] };
      }
      productNodes.push(product);
    }
  }

  // Chain products with OR nodes
  let simplifiedAst = productNodes[0];
  for (let i = 1; i < productNodes.length; i++) {
    simplifiedAst = { type: 'or', left: simplifiedAst, right: productNodes[i] };
  }

  // Generate a clean string representation of the simplified expression
  const simplifiedExpression = astToString(simplifiedAst);

  return { simplifiedAst, simplifiedExpression };
}
