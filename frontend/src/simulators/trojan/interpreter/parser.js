/**
 * parser.js
 * Recursive-descent AST parser for SimScript.
 */

import { TokenType } from './tokenizer.js';

export class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }

  current() {
    return this.tokens[this.pos] || { type: TokenType.EOF, line: 0, col: 0 };
  }

  peek(offset = 1) {
    return this.tokens[this.pos + offset] || { type: TokenType.EOF, line: 0, col: 0 };
  }

  match(...expectedValues) {
    const cur = this.current();
    if (expectedValues.includes(cur.value) || expectedValues.includes(cur.type)) {
      this.pos++;
      return cur;
    }
    return null;
  }

  expect(expected, message = null) {
    const cur = this.current();
    if (cur.value === expected || cur.type === expected) {
      this.pos++;
      return cur;
    }
    const msg = message || `SyntaxError: Expected "${expected}" but found "${cur.value || cur.type}" at line ${cur.line}`;
    throw new Error(msg);
  }

  skipNewlines() {
    while (this.current().type === TokenType.NEWLINE) {
      this.pos++;
    }
  }

  parse() {
    const statements = [];
    this.skipNewlines();

    while (this.current().type !== TokenType.EOF) {
      statements.push(this.statement());
      this.skipNewlines();
    }

    return { type: 'Program', body: statements };
  }

  statement() {
    const cur = this.current();

    if (cur.value === 'def') return this.defStatement();
    if (cur.value === 'return') return this.returnStatement();
    if (cur.value === 'if') return this.ifStatement();
    if (cur.value === 'for') return this.forStatement();
    if (cur.value === 'while') return this.whileStatement();
    if (cur.value === 'pass') {
      this.pos++;
      return { type: 'PassStatement', line: cur.line };
    }

    return this.expressionOrAssignStatement();
  }

  block() {
    this.expect(':');
    this.skipNewlines();
    this.expect(TokenType.INDENT, 'SyntaxError: Expected indented block');

    const body = [];
    while (this.current().type !== TokenType.DEDENT && this.current().type !== TokenType.EOF) {
      body.push(this.statement());
      this.skipNewlines();
    }

    this.expect(TokenType.DEDENT);
    return body;
  }

  defStatement() {
    const line = this.current().line;
    this.expect('def');
    const nameToken = this.expect(TokenType.IDENTIFIER, 'Expected function name');
    this.expect('(');
    const params = [];

    if (this.current().value !== ')') {
      do {
        params.push(this.expect(TokenType.IDENTIFIER).value);
      } while (this.match(','));
    }
    this.expect(')');
    const body = this.block();

    return {
      type: 'DefStatement',
      name: nameToken.value,
      params,
      body,
      line
    };
  }

  returnStatement() {
    const line = this.current().line;
    this.expect('return');
    let value = null;
    if (this.current().type !== TokenType.NEWLINE && this.current().type !== TokenType.EOF) {
      value = this.expression();
    }
    return { type: 'ReturnStatement', value, line };
  }

  ifStatement() {
    const line = this.current().line;
    this.expect('if');
    const test = this.expression();
    const consequent = this.block();
    let alternate = null;

    this.skipNewlines();
    if (this.current().value === 'elif') {
      // Treat elif as nested if in alternate
      alternate = [this.elifStatement()];
    } else if (this.current().value === 'else') {
      this.expect('else');
      alternate = this.block();
    }

    return {
      type: 'IfStatement',
      test,
      consequent,
      alternate,
      line
    };
  }

  elifStatement() {
    const line = this.current().line;
    this.expect('elif');
    const test = this.expression();
    const consequent = this.block();
    let alternate = null;

    this.skipNewlines();
    if (this.current().value === 'elif') {
      alternate = [this.elifStatement()];
    } else if (this.current().value === 'else') {
      this.expect('else');
      alternate = this.block();
    }

    return {
      type: 'IfStatement',
      test,
      consequent,
      alternate,
      line
    };
  }

  forStatement() {
    const line = this.current().line;
    this.expect('for');
    const targetToken = this.expect(TokenType.IDENTIFIER, 'Expected loop variable');
    this.expect('in');
    const iter = this.expression();
    const body = this.block();

    return {
      type: 'ForStatement',
      target: targetToken.value,
      iter,
      body,
      line
    };
  }

  whileStatement() {
    const line = this.current().line;
    this.expect('while');
    const test = this.expression();
    const body = this.block();

    return {
      type: 'WhileStatement',
      test,
      body,
      line
    };
  }

  expressionOrAssignStatement() {
    const line = this.current().line;
    const expr = this.expression();

    // Check for assignment: target = expr or target += expr
    if (['=', '+=', '-=', '*=', '/='].includes(this.current().value)) {
      const op = this.current().value;
      this.pos++;
      const val = this.expression();
      return {
        type: 'AssignStatement',
        target: expr,
        operator: op,
        value: val,
        line
      };
    }

    return {
      type: 'ExpressionStatement',
      expression: expr,
      line
    };
  }

  expression() {
    return this.logicOr();
  }

  logicOr() {
    let left = this.logicAnd();
    while (this.current().value === 'or') {
      const op = this.current().value;
      this.pos++;
      const right = this.logicAnd();
      left = { type: 'BinaryExpression', operator: op, left, right };
    }
    return left;
  }

  logicAnd() {
    let left = this.logicNot();
    while (this.current().value === 'and') {
      const op = this.current().value;
      this.pos++;
      const right = this.logicNot();
      left = { type: 'BinaryExpression', operator: op, left, right };
    }
    return left;
  }

  logicNot() {
    if (this.current().value === 'not') {
      const line = this.current().line;
      this.pos++;
      return { type: 'UnaryExpression', operator: 'not', argument: this.logicNot(), line };
    }
    return this.comparison();
  }

  comparison() {
    let left = this.addition();
    while (true) {
      if (this.current().value === 'not' && this.peek().value === 'in') {
        this.pos += 2;
        const right = this.addition();
        left = { type: 'BinaryExpression', operator: 'not in', left, right };
        continue;
      }
      if (['==', '!=', '<', '<=', '>', '>=', 'in'].includes(this.current().value)) {
        const op = this.current().value;
        this.pos++;
        const right = this.addition();
        left = { type: 'BinaryExpression', operator: op, left, right };
        continue;
      }
      break;
    }
    return left;
  }

  addition() {
    let left = this.multiplication();
    while (['+', '-'].includes(this.current().value)) {
      const op = this.current().value;
      this.pos++;
      const right = this.multiplication();
      left = { type: 'BinaryExpression', operator: op, left, right };
    }
    return left;
  }

  multiplication() {
    let left = this.unary();
    while (['*', '/', '%'].includes(this.current().value)) {
      const op = this.current().value;
      this.pos++;
      const right = this.unary();
      left = { type: 'BinaryExpression', operator: op, left, right };
    }
    return left;
  }

  unary() {
    if (['+', '-'].includes(this.current().value)) {
      const op = this.current().value;
      const line = this.current().line;
      this.pos++;
      return { type: 'UnaryExpression', operator: op, argument: this.unary(), line };
    }
    return this.callOrMember();
  }

  callOrMember() {
    let expr = this.primary();

    while (true) {
      if (this.match('.')) {
        const propToken = this.expect(TokenType.IDENTIFIER, 'Expected property identifier after dot');
        expr = {
          type: 'MemberExpression',
          object: expr,
          property: propToken.value,
          computed: false
        };
      } else if (this.match('[')) {
        const indexExpr = this.expression();
        this.expect(']');
        expr = {
          type: 'MemberExpression',
          object: expr,
          property: indexExpr,
          computed: true
        };
      } else if (this.match('(')) {
        const args = [];
        if (this.current().value !== ')') {
          do {
            args.push(this.expression());
          } while (this.match(','));
        }
        this.expect(')');
        expr = {
          type: 'CallExpression',
          callee: expr,
          arguments: args
        };
      } else {
        break;
      }
    }

    return expr;
  }

  primary() {
    const cur = this.current();

    if (cur.type === TokenType.NUMBER) {
      this.pos++;
      return { type: 'Literal', value: cur.value, line: cur.line };
    }

    if (cur.type === TokenType.STRING) {
      this.pos++;
      return {
        type: 'StringLiteral',
        value: cur.value,
        isFString: cur.isFString,
        line: cur.line
      };
    }

    if (cur.value === 'True') {
      this.pos++;
      return { type: 'Literal', value: true, line: cur.line };
    }

    if (cur.value === 'False') {
      this.pos++;
      return { type: 'Literal', value: false, line: cur.line };
    }

    if (cur.value === 'None') {
      this.pos++;
      return { type: 'Literal', value: null, line: cur.line };
    }

    if (cur.type === TokenType.IDENTIFIER) {
      this.pos++;
      return { type: 'Identifier', name: cur.value, line: cur.line };
    }

    if (this.match('(')) {
      const expr = this.expression();
      this.expect(')');
      return expr;
    }

    // List Literal: [elem1, elem2]
    if (this.match('[')) {
      const elements = [];
      if (this.current().value !== ']') {
        do {
          this.skipNewlines();
          if (this.current().value === ']') break;
          elements.push(this.expression());
          this.skipNewlines();
        } while (this.match(','));
      }
      this.expect(']');
      return { type: 'ListLiteral', elements, line: cur.line };
    }

    // Dict Literal: {key: val}
    if (this.match('{')) {
      const entries = [];
      if (this.current().value !== '}') {
        do {
          this.skipNewlines();
          if (this.current().value === '}') break;
          const key = this.expression();
          this.expect(':');
          const val = this.expression();
          entries.push({ key, value: val });
          this.skipNewlines();
        } while (this.match(','));
      }
      this.expect('}');
      return { type: 'DictLiteral', entries, line: cur.line };
    }

    throw new Error(`SyntaxError: Unexpected token "${cur.value || cur.type}" at line ${cur.line}, col ${cur.col}`);
  }
}

export function parse(tokens) {
  const parser = new Parser(tokens);
  return parser.parse();
}
