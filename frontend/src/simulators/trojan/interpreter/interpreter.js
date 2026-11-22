/**
 * interpreter.js
 * Safe tree-walking AST interpreter for SimScript.
 * ZERO eval, ZERO new Function, ZERO access to browser DOM or host machine.
 */

import { tokenize } from './tokenizer.js';
import { parse } from './parser.js';

class ReturnValue {
  constructor(value) {
    this.value = value;
  }
}

class Scope {
  constructor(parent = null) {
    this.parent = parent;
    this.variables = new Map();
  }

  get(name) {
    if (this.variables.has(name)) {
      return this.variables.get(name);
    }
    if (this.parent) {
      return this.parent.get(name);
    }
    return undefined;
  }

  set(name, value) {
    if (this.variables.has(name)) {
      this.variables.set(name, value);
      return;
    }
    if (this.parent && this.parent.has(name)) {
      this.parent.set(name, value);
      return;
    }
    this.variables.set(name, value);
  }

  has(name) {
    return this.variables.has(name) || (this.parent && this.parent.has(name));
  }
}

const FORBIDDEN_IDENTIFIERS = new Set([
  'eval', 'Function', 'fetch', 'window', 'document', 'global', 'globalThis',
  'process', 'import', 'require', 'XMLHttpRequest', 'WebSocket',
  'localStorage', 'sessionStorage', 'cookie', '__proto__', 'constructor', 'prototype'
]);

export class Interpreter {
  constructor(machine = null, options = {}) {
    this.machine = machine;
    this.maxSteps = options.maxSteps || 10000;
    this.timeoutMs = options.timeoutMs || 2000;
    this.steps = 0;
    this.startTime = 0;
    this.stdout = [];
    this.globalScope = new Scope();

    this._initBuiltins();
    if (this.machine) {
      this._initLabApi();
    }
  }

  _initBuiltins() {
    this.globalScope.set('print', (...args) => {
      const line = args.map(a => this._stringify(a)).join(' ');
      this.stdout.push(line);
      return null;
    });

    this.globalScope.set('len', (x) => {
      if (Array.isArray(x) || typeof x === 'string') return x.length;
      if (x && typeof x === 'object') return Object.keys(x).length;
      throw new Error(`TypeError: object of type "${typeof x}" has no len()`);
    });

    this.globalScope.set('sum', (x) => {
      if (!Array.isArray(x)) throw new Error('TypeError: sum() requires a list');
      return x.reduce((acc, v) => acc + (typeof v === 'number' ? v : 0), 0);
    });

    this.globalScope.set('min', (...args) => {
      const items = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
      if (items.length === 0) throw new Error('ValueError: min() arg is an empty sequence');
      return Math.min(...items);
    });

    this.globalScope.set('max', (...args) => {
      const items = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
      if (items.length === 0) throw new Error('ValueError: max() arg is an empty sequence');
      return Math.max(...items);
    });

    this.globalScope.set('sorted', (x, reverse = false) => {
      if (!Array.isArray(x)) throw new Error('TypeError: sorted() requires a list');
      const copy = [...x];
      copy.sort((a, b) => {
        if (typeof a === 'number' && typeof b === 'number') return reverse ? b - a : a - b;
        return reverse ? String(b).localeCompare(String(a)) : String(a).localeCompare(String(b));
      });
      return copy;
    });

    this.globalScope.set('range', (start, stop, step = 1) => {
      if (stop === undefined) {
        stop = start;
        start = 0;
      }
      const res = [];
      if (step > 0) {
        for (let i = start; i < stop; i += step) res.push(i);
      } else if (step < 0) {
        for (let i = start; i > stop; i += step) res.push(i);
      }
      return res;
    });

    this.globalScope.set('int', (x) => parseInt(x, 10) || 0);
    this.globalScope.set('float', (x) => parseFloat(x) || 0.0);
    this.globalScope.set('str', (x) => this._stringify(x));
    this.globalScope.set('abs', (x) => Math.abs(x));
    this.globalScope.set('round', (x, n = 0) => {
      const factor = Math.pow(10, n);
      return Math.round(x * factor) / factor;
    });
  }

  _initLabApi() {
    const lab = {
      processes: () => {
        return this.machine.processes.map(p => ({
          pid: p.pid,
          name: p.name,
          user: p.user,
          parent: p.parent,
          cpu: p.cpu,
          path: p.path
        }));
      },
      connections: () => {
        return this.machine.connections.map(c => ({
          proto: c.proto,
          local: c.local,
          remote: c.remote,
          state: c.state,
          process: c.process,
          bytes: c.bytes
        }));
      },
      flows: () => {
        return this.machine.flows.map(f => ({
          t: f.t,
          src: f.src,
          dst: f.dst,
          remote: f.remote,
          bytes: f.bytes,
          proto: f.proto
        }));
      },
      read_log: (name = 'Security') => {
        const key = Object.keys(this.machine.files).find(k => k.toLowerCase().includes(name.toLowerCase()));
        if (!key) return [];
        return this.machine.files[key].content.split('\n');
      },
      tasks: () => {
        return this.machine.tasks.map(t => ({
          name: t.name,
          nextRun: t.nextRun,
          status: t.status,
          action: t.action
        }));
      },
      startup: () => {
        return this.machine.startup.map(s => ({
          location: s.location,
          name: s.name,
          value: s.value
        }));
      },
      hash: (path) => {
        const norm = path.replace(/\\/g, '/').toLowerCase();
        const found = Object.keys(this.machine.files).find(k => k.replace(/\\/g, '/').toLowerCase() === norm);
        return found ? this.machine.files[found].hash : '0000000000000000000000000000000000000000000000000000000000000000';
      },
      kill: (pid) => {
        const res = this.machine.killProcess(pid);
        return res.success;
      },
      quarantine: (path) => {
        const res = this.machine.quarantineFile(path);
        return res.success;
      },
      remove_task: (taskName) => {
        const res = this.machine.deleteTask(taskName);
        return res.success;
      },
      remove_startup: (valName, keyPath) => {
        const key = keyPath || this.machine.registryKey;
        const res = this.machine.deleteRegistryValue(key, valName);
        return res.success;
      },
      block: (remoteAddr, port) => {
        let ip = remoteAddr;
        let p = port;
        if (typeof remoteAddr === 'string' && remoteAddr.includes(':')) {
          const parts = remoteAddr.split(':');
          ip = parts[0];
          p = parts[1];
        }
        const res = this.machine.addFirewallDeny(ip, p);
        return res.success;
      },
      flag: (evidence) => {
        const res = this.machine.flagEvidence(evidence);
        return res.success;
      }
    };

    this.globalScope.set('lab', lab);
  }

  run(source) {
    this.steps = 0;
    this.startTime = Date.now();
    this.stdout = [];

    const tokens = tokenize(source);
    const ast = parse(tokens);

    try {
      this.execute(ast, this.globalScope);
      return {
        success: true,
        stdout: this.stdout.join('\n'),
        steps: this.steps
      };
    } catch (err) {
      return {
        success: false,
        error: err.message,
        stdout: this.stdout.join('\n'),
        steps: this.steps
      };
    }
  }

  _tickStep(node) {
    this.steps++;
    if (this.steps > this.maxSteps) {
      throw new Error(`RuntimeError: Maximum execution step limit (${this.maxSteps.toLocaleString()}) exceeded. Infinite loop detected at line ${node ? node.line : 'unknown'}.`);
    }
    if (Date.now() - this.startTime > this.timeoutMs) {
      throw new Error(`TimeoutError: Execution timed out (${(this.timeoutMs / 1000).toFixed(1)}s limit exceeded) at line ${node ? node.line : 'unknown'}.`);
    }
  }

  execute(node, scope) {
    this._tickStep(node);

    switch (node.type) {
      case 'Program': {
        for (const stmt of node.body) {
          const res = this.execute(stmt, scope);
          if (res instanceof ReturnValue) return res.value;
        }
        return null;
      }

      case 'DefStatement': {
        const fn = (...args) => {
          const localScope = new Scope(scope);
          for (let i = 0; i < node.params.length; i++) {
            localScope.set(node.params[i], args[i]);
          }
          for (const s of node.body) {
            const res = this.execute(s, localScope);
            if (res instanceof ReturnValue) return res.value;
          }
          return null;
        };
        scope.set(node.name, fn);
        return null;
      }

      case 'ReturnStatement': {
        const val = node.value ? this.evaluate(node.value, scope) : null;
        return new ReturnValue(val);
      }

      case 'IfStatement': {
        const cond = this.evaluate(node.test, scope);
        if (this._isTruthy(cond)) {
          for (const s of node.consequent) {
            const res = this.execute(s, scope);
            if (res instanceof ReturnValue) return res;
          }
        } else if (node.alternate) {
          for (const s of node.alternate) {
            const res = this.execute(s, scope);
            if (res instanceof ReturnValue) return res;
          }
        }
        return null;
      }

      case 'ForStatement': {
        const iterVal = this.evaluate(node.iter, scope);
        let items = [];
        if (Array.isArray(iterVal)) items = iterVal;
        else if (typeof iterVal === 'string') items = iterVal.split('');
        else if (iterVal && typeof iterVal === 'object') items = Object.keys(iterVal);
        else throw new Error(`TypeError: "${typeof iterVal}" object is not iterable at line ${node.line}`);

        for (const item of items) {
          this._tickStep(node);
          scope.set(node.target, item);
          for (const s of node.body) {
            const res = this.execute(s, scope);
            if (res instanceof ReturnValue) return res;
          }
        }
        return null;
      }

      case 'WhileStatement': {
        while (this._isTruthy(this.evaluate(node.test, scope))) {
          this._tickStep(node);
          for (const s of node.body) {
            const res = this.execute(s, scope);
            if (res instanceof ReturnValue) return res;
          }
        }
        return null;
      }

      case 'AssignStatement': {
        const val = this.evaluate(node.value, scope);
        const target = node.target;

        if (target.type === 'Identifier') {
          if (FORBIDDEN_IDENTIFIERS.has(target.name)) {
            throw new Error(`SecurityError: Cannot overwrite reserved security identifier "${target.name}"`);
          }
          if (node.operator === '=') {
            scope.set(target.name, val);
          } else {
            const cur = scope.get(target.name);
            scope.set(target.name, this._applyAssignOp(node.operator, cur, val));
          }
        } else if (target.type === 'MemberExpression') {
          const obj = this.evaluate(target.object, scope);
          const prop = target.computed ? this.evaluate(target.property, scope) : target.property;
          if (node.operator === '=') {
            obj[prop] = val;
          } else {
            obj[prop] = this._applyAssignOp(node.operator, obj[prop], val);
          }
        } else {
          throw new Error(`SyntaxError: Invalid assignment target at line ${node.line}`);
        }
        return null;
      }

      case 'ExpressionStatement': {
        this.evaluate(node.expression, scope);
        return null;
      }

      case 'PassStatement':
        return null;

      default:
        throw new Error(`InterpreterError: Unknown statement type "${node.type}" at line ${node.line}`);
    }
  }

  evaluate(node, scope) {
    this._tickStep(node);

    switch (node.type) {
      case 'Literal':
        return node.value;

      case 'StringLiteral': {
        if (!node.isFString) return node.value;
        // Interpolate f-string {expression}
        return node.value.replace(/\{([^}]+)\}/g, (_, exprText) => {
          try {
            const tokens = tokenize(exprText);
            const ast = parse(tokens);
            if (ast.body.length > 0 && ast.body[0].type === 'ExpressionStatement') {
              const res = this.evaluate(ast.body[0].expression, scope);
              return this._stringify(res);
            }
          } catch (e) {
            return `{${exprText}}`;
          }
          return `{${exprText}}`;
        });
      }

      case 'Identifier': {
        if (FORBIDDEN_IDENTIFIERS.has(node.name)) {
          throw new Error(`SecurityError: Access to "${node.name}" is forbidden in sandbox range at line ${node.line}`);
        }
        const val = scope.get(node.name);
        if (val === undefined) {
          throw new Error(`NameError: name "${node.name}" is not defined at line ${node.line}`);
        }
        return val;
      }

      case 'ListLiteral': {
        return node.elements.map(e => this.evaluate(e, scope));
      }

      case 'DictLiteral': {
        const obj = {};
        for (const entry of node.entries) {
          const k = this.evaluate(entry.key, scope);
          const v = this.evaluate(entry.value, scope);
          obj[String(k)] = v;
        }
        return obj;
      }

      case 'BinaryExpression': {
        if (node.operator === 'and') {
          const left = this.evaluate(node.left, scope);
          return this._isTruthy(left) ? this.evaluate(node.right, scope) : left;
        }
        if (node.operator === 'or') {
          const left = this.evaluate(node.left, scope);
          return this._isTruthy(left) ? left : this.evaluate(node.right, scope);
        }

        const left = this.evaluate(node.left, scope);
        const right = this.evaluate(node.right, scope);

        switch (node.operator) {
          case '+': return left + right;
          case '-': return left - right;
          case '*': return left * right;
          case '/': return right !== 0 ? left / right : 0;
          case '%': return left % right;
          case '==': return left === right;
          case '!=': return left !== right;
          case '<': return left < right;
          case '<=': return left <= right;
          case '>': return left > right;
          case '>=': return left >= right;
          case 'in':
            if (Array.isArray(right) || typeof right === 'string') return right.includes(left);
            if (right && typeof right === 'object') return Object.prototype.hasOwnProperty.call(right, left);
            return false;
          case 'not in':
            if (Array.isArray(right) || typeof right === 'string') return !right.includes(left);
            if (right && typeof right === 'object') return !Object.prototype.hasOwnProperty.call(right, left);
            return true;
          default:
            throw new Error(`Unknown operator "${node.operator}" at line ${node.line}`);
        }
      }

      case 'UnaryExpression': {
        const arg = this.evaluate(node.argument, scope);
        if (node.operator === 'not') return !this._isTruthy(arg);
        if (node.operator === '-') return -arg;
        if (node.operator === '+') return +arg;
        throw new Error(`Unknown unary operator "${node.operator}" at line ${node.line}`);
      }

      case 'MemberExpression': {
        const obj = this.evaluate(node.object, scope);
        if (obj === null || obj === undefined) {
          throw new Error(`AttributeError: "${obj}" has no attribute at line ${node.line}`);
        }
        const prop = node.computed ? this.evaluate(node.property, scope) : node.property;
        if (typeof prop === 'string' && FORBIDDEN_IDENTIFIERS.has(prop)) {
          throw new Error(`SecurityError: Access to property "${prop}" is forbidden in sandbox range.`);
        }

        // Support built-in methods on lists and strings
        if (Array.isArray(obj)) {
          if (prop === 'append') return (item) => obj.push(item);
          if (prop === 'pop') return (idx = -1) => idx === -1 ? obj.pop() : obj.splice(idx, 1)[0];
          if (prop === 'extend') return (items) => obj.push(...items);
          if (prop === 'index') return (item) => obj.indexOf(item);
          if (prop === 'count') return (item) => obj.filter(x => x === item).length;
        } else if (typeof obj === 'string') {
          if (prop === 'endswith') return (suffix) => obj.endsWith(suffix);
          if (prop === 'startswith') return (prefix) => obj.startsWith(prefix);
          if (prop === 'split') return (sep = ' ') => obj.split(sep);
          if (prop === 'lower') return () => obj.toLowerCase();
          if (prop === 'upper') return () => obj.toUpperCase();
          if (prop === 'strip') return () => obj.trim();
          if (prop === 'find') return (sub) => obj.indexOf(sub);
        } else if (obj && typeof obj === 'object') {
          if (prop === 'keys') return () => Object.keys(obj);
          if (prop === 'values') return () => Object.values(obj);
          if (prop === 'items') return () => Object.entries(obj);
          if (prop === 'get') return (k, def = null) => obj[k] !== undefined ? obj[k] : def;
        }

        return obj[prop];
      }

      case 'CallExpression': {
        const fn = this.evaluate(node.callee, scope);
        if (typeof fn !== 'function') {
          throw new Error(`TypeError: "${typeof fn}" is not callable at line ${node.line}`);
        }
        const args = node.arguments.map(a => this.evaluate(a, scope));
        return fn(...args);
      }

      default:
        throw new Error(`InterpreterError: Unknown expression node "${node.type}" at line ${node.line}`);
    }
  }

  _isTruthy(v) {
    if (v === false || v === null || v === undefined || v === 0 || v === '' || (Array.isArray(v) && v.length === 0)) {
      return false;
    }
    return true;
  }

  _applyAssignOp(op, a, b) {
    switch (op) {
      case '+=': return a + b;
      case '-=': return a - b;
      case '*=': return a * b;
      case '/=': return b !== 0 ? a / b : 0;
      default: return b;
    }
  }

  _stringify(val) {
    if (val === null) return 'None';
    if (val === true) return 'True';
    if (val === false) return 'False';
    if (Array.isArray(val)) return `[${val.map(x => this._stringify(x)).join(', ')}]`;
    if (typeof val === 'object') {
      const entries = Object.entries(val).map(([k, v]) => `'${k}': ${this._stringify(v)}`);
      return `{${entries.join(', ')}}`;
    }
    return String(val);
  }
}

export function runSimScript(source, machine = null, options = {}) {
  const interp = new Interpreter(machine, options);
  return interp.run(source);
}
