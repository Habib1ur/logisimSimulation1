export type TokenType =
  | 'IDENTIFIER'
  | 'CONSTANT'
  | 'NOT'
  | 'POSTFIX_NOT'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'NAND'
  | 'NOR'
  | 'XNOR'
  | 'LPAREN'
  | 'RPAREN'
  | 'EQUALS'
  | 'EOF';

export interface Token {
  type: TokenType;
  value: string;
  position: number;
}

export function tokenize(expression: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = expression.length;

  while (i < len) {
    const char = expression[i];

    // Skip whitespace
    if (/\s/.test(char)) {
      i++;
      continue;
    }

    // Numbers (Constants)
    if (char === '0' || char === '1') {
      tokens.push({ type: 'CONSTANT', value: char, position: i });
      i++;
      continue;
    }

    // Parentheses and Operators
    if (char === '(') {
      tokens.push({ type: 'LPAREN', value: '(', position: i });
      i++;
      continue;
    }
    if (char === ')') {
      tokens.push({ type: 'RPAREN', value: ')', position: i });
      i++;
      continue;
    }
    if (char === '=') {
      tokens.push({ type: 'EQUALS', value: '=', position: i });
      i++;
      continue;
    }
    if (char === '\'') {
      tokens.push({ type: 'POSTFIX_NOT', value: '\'', position: i });
      i++;
      continue;
    }
    if (char === '&' || char === '.') {
      tokens.push({ type: 'AND', value: char, position: i });
      i++;
      continue;
    }
    if (char === '|' || char === '+') {
      tokens.push({ type: 'OR', value: char, position: i });
      i++;
      continue;
    }
    if (char === '!' || char === '~') {
      tokens.push({ type: 'NOT', value: char, position: i });
      i++;
      continue;
    }
    if (char === '^') {
      tokens.push({ type: 'XOR', value: char, position: i });
      i++;
      continue;
    }

    // Identifiers and Multi-character Words (AND, OR, NOT, XOR, NAND, NOR, XNOR)
    if (/[a-zA-Z_][a-zA-Z0-9_]*/.test(expression.substring(i))) {
      const match = expression.substring(i).match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
      if (match) {
        const word = match[0];
        const upperWord = word.toUpperCase();
        const pos = i;
        i += word.length;

        if (upperWord === 'NOT') {
          tokens.push({ type: 'NOT', value: word, position: pos });
        } else if (upperWord === 'AND') {
          tokens.push({ type: 'AND', value: word, position: pos });
        } else if (upperWord === 'OR') {
          tokens.push({ type: 'OR', value: word, position: pos });
        } else if (upperWord === 'XOR') {
          tokens.push({ type: 'XOR', value: word, position: pos });
        } else if (upperWord === 'NAND') {
          tokens.push({ type: 'NAND', value: word, position: pos });
        } else if (upperWord === 'NOR') {
          tokens.push({ type: 'NOR', value: word, position: pos });
        } else if (upperWord === 'XNOR') {
          tokens.push({ type: 'XNOR', value: word, position: pos });
        } else {
          // If it is a known multi-character variable or contains a number, keep it as single IDENTIFIER
          const commonVars = new Set(['IN1', 'IN2', 'IN3', 'IN4', 'DATA', 'CLK', 'RST', 'EN', 'SEL', 'OUT', 'VAL', 'OUT_VAL']);
          if (commonVars.has(upperWord) || /\d/.test(word)) {
            tokens.push({ type: 'IDENTIFIER', value: word, position: pos });
          } else {
            // Split into individual character identifiers (e.g. AB -> A, B)
            for (let cIdx = 0; cIdx < word.length; cIdx++) {
              tokens.push({
                type: 'IDENTIFIER',
                value: word[cIdx],
                position: pos + cIdx,
              });
            }
          }
        }
        continue;
      }
    }

    // Invalid character
    throw new Error(`Unexpected character: "${char}" at position ${i}`);
  }

  tokens.push({ type: 'EOF', value: '', position: i });

  // Now, post-process tokens to inject implicit ANDs
  // Rule: If current token is an operand-like (IDENTIFIER, CONSTANT, RPAREN, POSTFIX_NOT)
  // and the next token is an operand-start-like (IDENTIFIER, CONSTANT, LPAREN, NOT)
  // we insert an implicit AND token between them.
  const processedTokens: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const current = tokens[idx];
    processedTokens.push(current);

    if (idx < tokens.length - 1) {
      const next = tokens[idx + 1];

      const isOperandLike = (t: Token) =>
        t.type === 'IDENTIFIER' ||
        t.type === 'CONSTANT' ||
        t.type === 'RPAREN' ||
        t.type === 'POSTFIX_NOT';

      const isOperandStartLike = (t: Token) =>
        t.type === 'IDENTIFIER' ||
        t.type === 'CONSTANT' ||
        t.type === 'LPAREN' ||
        t.type === 'NOT';

      if (isOperandLike(current) && isOperandStartLike(next)) {
        processedTokens.push({
          type: 'AND',
          value: '.',
          position: current.position + current.value.length,
        });
      }
    }
  }

  return processedTokens;
}
