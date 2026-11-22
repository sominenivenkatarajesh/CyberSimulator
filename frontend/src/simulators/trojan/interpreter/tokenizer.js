/**
 * tokenizer.js
 * Python-style indentation-aware lexer for SimScript.
 */

export const TokenType = {
  IDENTIFIER: 'IDENTIFIER',
  KEYWORD: 'KEYWORD',
  NUMBER: 'NUMBER',
  STRING: 'STRING',
  OPERATOR: 'OPERATOR',
  PUNCTUATION: 'PUNCTUATION',
  NEWLINE: 'NEWLINE',
  INDENT: 'INDENT',
  DEDENT: 'DEDENT',
  EOF: 'EOF'
};

const KEYWORDS = new Set([
  'def', 'return', 'if', 'elif', 'else', 'for', 'in', 'while',
  'and', 'or', 'not', 'True', 'False', 'None', 'pass', 'break', 'continue'
]);

export function tokenize(source) {
  const tokens = [];
  const lines = source.split(/\r?\n/);
  const indentStack = [0];

  for (let lineNum = 0; lineNum < lines.length; lineNum++) {
    const rawLine = lines[lineNum];
    let col = 0;

    // Check indentation for non-empty lines
    const trimmed = rawLine.trim();
    if (trimmed.length === 0 || trimmed.startsWith('#')) {
      continue; // Skip blank lines and full-line comments
    }

    // Count leading spaces
    let indent = 0;
    while (col < rawLine.length && (rawLine[col] === ' ' || rawLine[col] === '\t')) {
      indent += rawLine[col] === '\t' ? 4 : 1;
      col++;
    }

    const currentIndent = indentStack[indentStack.length - 1];
    if (indent > currentIndent) {
      indentStack.push(indent);
      tokens.push({ type: TokenType.INDENT, line: lineNum + 1, col: 1 });
    } else if (indent < currentIndent) {
      while (indentStack.length > 1 && indent < indentStack[indentStack.length - 1]) {
        indentStack.pop();
        tokens.push({ type: TokenType.DEDENT, line: lineNum + 1, col: 1 });
      }
      if (indent !== indentStack[indentStack.length - 1]) {
        throw new Error(`IndentationError: unindent does not match any outer indentation level at line ${lineNum + 1}`);
      }
    }

    // Tokenize line content
    while (col < rawLine.length) {
      const ch = rawLine[col];

      // Skip whitespace
      if (ch === ' ' || ch === '\t') {
        col++;
        continue;
      }

      // Inline comments
      if (ch === '#') {
        break;
      }

      // Numbers
      if (/[0-9]/.test(ch)) {
        let numStr = '';
        const startCol = col + 1;
        while (col < rawLine.length && /[0-9.]/.test(rawLine[col])) {
          numStr += rawLine[col];
          col++;
        }
        const val = numStr.includes('.') ? parseFloat(numStr) : parseInt(numStr, 10);
        tokens.push({ type: TokenType.NUMBER, value: val, line: lineNum + 1, col: startCol });
        continue;
      }

      // Strings (including f-strings: f"..." or f'...')
      let isFString = false;
      if ((ch === 'f' || ch === 'F') && (rawLine[col + 1] === '"' || rawLine[col + 1] === "'")) {
        isFString = true;
        col++;
      }

      if (rawLine[col] === '"' || rawLine[col] === "'") {
        const quote = rawLine[col];
        const startCol = col + 1;
        col++;
        let strVal = '';
        while (col < rawLine.length && rawLine[col] !== quote) {
          if (rawLine[col] === '\\' && col + 1 < rawLine.length) {
            const next = rawLine[col + 1];
            if (next === 'n') {
              strVal += '\n';
              col += 2;
            } else if (next === 't') {
              strVal += '\t';
              col += 2;
            } else if (next === '\\') {
              strVal += '\\';
              col += 2;
            } else if (next === '"' || next === "'") {
              strVal += next;
              col += 2;
            } else {
              // Preserve literal backslash for Windows paths (e.g. C:\Users)
              strVal += '\\';
              col++;
            }
          } else {
            strVal += rawLine[col];
            col++;
          }
        }
        col++; // consume closing quote
        tokens.push({
          type: TokenType.STRING,
          value: strVal,
          isFString,
          line: lineNum + 1,
          col: startCol
        });
        continue;
      }

      // Identifiers & Keywords
      if (/[a-zA-Z_]/.test(ch)) {
        let ident = '';
        const startCol = col + 1;
        while (col < rawLine.length && /[a-zA-Z0-9_]/.test(rawLine[col])) {
          ident += rawLine[col];
          col++;
        }
        if (KEYWORDS.has(ident)) {
          tokens.push({ type: TokenType.KEYWORD, value: ident, line: lineNum + 1, col: startCol });
        } else {
          tokens.push({ type: TokenType.IDENTIFIER, value: ident, line: lineNum + 1, col: startCol });
        }
        continue;
      }

      // Two-character operators
      const twoChar = rawLine.slice(col, col + 2);
      if (['==', '!=', '<=', '>=', '+=', '-=', '*=', '/='].includes(twoChar)) {
        tokens.push({ type: TokenType.OPERATOR, value: twoChar, line: lineNum + 1, col: col + 1 });
        col += 2;
        continue;
      }

      // One-character operators & punctuation
      if (['+', '-', '*', '/', '%', '<', '>', '='].includes(ch)) {
        tokens.push({ type: TokenType.OPERATOR, value: ch, line: lineNum + 1, col: col + 1 });
        col++;
        continue;
      }

      if (['(', ')', '[', ']', '{', '}', ':', ',', '.'].includes(ch)) {
        tokens.push({ type: TokenType.PUNCTUATION, value: ch, line: lineNum + 1, col: col + 1 });
        col++;
        continue;
      }

      throw new Error(`SyntaxError: Unknown character "${ch}" at line ${lineNum + 1}, col ${col + 1}`);
    }

    // End of line
    tokens.push({ type: TokenType.NEWLINE, line: lineNum + 1, col: rawLine.length });
  }

  // Clear remaining indentation
  while (indentStack.length > 1) {
    indentStack.pop();
    tokens.push({ type: TokenType.DEDENT, line: lines.length, col: 1 });
  }

  tokens.push({ type: TokenType.EOF, line: lines.length, col: 1 });
  return tokens;
}
