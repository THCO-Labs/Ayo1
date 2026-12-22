(function (global) {
  'use strict';

  var BINARY_OPERATORS = ['+', '−', '×', '÷', '^'];

  function CalculatorError(message) {
    this.name = 'CalculatorError';
    this.message = message;
  }
  CalculatorError.prototype = Object.create(Error.prototype);

  function tokenize(expression) {
    var tokens = [];
    var index = 0;
    while (index < expression.length) {
      var ch = expression[index];
      if (/\s/.test(ch)) { index += 1; continue; }
      if (ch === '√') { tokens.push({ type: 'sqrt' }); index += 1; continue; }
      if (/[0-9.]/.test(ch)) {
        var match = expression.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
        if (!match) throw new CalculatorError('Invalid number');
        var raw = match[0];
        var value = Number(raw);
        if (!isFinite(value)) throw new CalculatorError('Invalid number');
        index += raw.length;
        if (expression[index] === '.') throw new CalculatorError('Invalid number');
        tokens.push({ type: 'number', value: value });
        continue;
      }
      if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
        tokens.push({ type: 'operator', value: ch }); index += 1; continue;
      }
      if (ch === '(') { tokens.push({ type: 'lparen' }); index += 1; continue; }
      if (ch === ')') { tokens.push({ type: 'rparen' }); index += 1; continue; }
      if (ch === '%') { tokens.push({ type: 'percent' }); index += 1; continue; }
      throw new CalculatorError('Invalid character');
    }
    if (tokens.length === 0) throw new CalculatorError('Enter an expression');
    return tokens;
  }

  function withImplicitMultiplication(tokens) {
    var result = [];
    tokens.forEach(function (token) {
      var previous = result[result.length - 1];
      var previousEndsValue = previous && (previous.type === 'number' || previous.type === 'rparen' || previous.type === 'percent');
      var currentStartsValue = token.type === 'number' || token.type === 'lparen' || token.type === 'sqrt';
      if (previousEndsValue && currentStartsValue) {
        if (previous.type === 'number' && token.type === 'number') throw new CalculatorError('Invalid number');
        result.push({ type: 'operator', value: '*' });
      }
      result.push(token);
    });
    return result;
  }

  function Parser(tokens) { this.index = 0; this.tokens = tokens; }
  Parser.prototype.peek = function () { return this.tokens[this.index]; };
  Parser.prototype.peekOperator = function () {
    var token = this.peek();
    return token && token.type === 'operator' ? token.value : null;
  };
  Parser.prototype.consume = function () {
    var token = this.tokens[this.index];
    if (!token) throw new CalculatorError('Incomplete expression');
    this.index += 1;
    return token;
  };
  Parser.prototype.parse = function () {
    var node = this.parseAdditive();
    if (this.index < this.tokens.length) throw new CalculatorError('Check your expression');
    return node;
  };
  Parser.prototype.parseAdditive = function () {
    var left = this.parseMultiplicative();
    var op = this.peekOperator();
    while (op === '+' || op === '-') {
      this.consume();
      var right = this.parseMultiplicative();
      left = { type: 'binary', operator: op, left: left, right: right };
      op = this.peekOperator();
    }
    return left;
  };
  Parser.prototype.parseMultiplicative = function () {
    var left = this.parseUnary();
    var op = this.peekOperator();
    while (op === '*' || op === '/') {
      this.consume();
      var right = this.parseUnary();
      left = { type: 'binary', operator: op, left: left, right: right };
      op = this.peekOperator();
    }
    return left;
  };
  Parser.prototype.parseUnary = function () {
    var op = this.peekOperator();
    if (op === '+' || op === '-') {
      this.consume();
      return { type: 'unary', operator: op, operand: this.parseUnary() };
    }
    return this.parsePower();
  };
  Parser.prototype.parsePower = function () {
    var base = this.parsePostfix();
    if (this.peekOperator() === '^') {
      this.consume();
      var exponent = this.parseUnary();
      base = { type: 'binary', operator: '^', left: base, right: exponent };
    }
    return base;
  };
  Parser.prototype.parsePostfix = function () {
    var node = this.parsePrimary();
    while (this.peek() && this.peek().type === 'percent') {
      this.consume();
      node = { type: 'percent', operand: node };
    }
    return node;
  };
  Parser.prototype.parsePrimary = function () {
    var token = this.peek();
    if (!token) throw new CalculatorError('Incomplete expression');
    if (token.type === 'number') { this.consume(); return { type: 'number', value: token.value }; }
    if (token.type === 'lparen') {
      this.consume();
      var node = this.parseAdditive();
      if (!this.peek() || this.peek().type !== 'rparen') throw new CalculatorError('Missing closing parenthesis');
      this.consume();
      return node;
    }
    if (token.type === 'sqrt') {
      this.consume();
      if (!this.peek() || this.peek().type !== 'lparen') throw new CalculatorError('Expected ( after √');
      this.consume();
      var inner = this.parseAdditive();
      if (!this.peek() || this.peek().type !== 'rparen') throw new CalculatorError('Missing closing parenthesis');
      this.consume();
      return { type: 'sqrt', operand: inner };
    }
    throw new CalculatorError('Check your expression');
  };

  function evaluateNode(node) {
    switch (node.type) {
      case 'number': return node.value;
      case 'unary': {
        var value = evaluateNode(node.operand);
        return node.operator === '-' ? -value : value;
      }
      case 'percent': return evaluateNode(node.operand) / 100;
      case 'sqrt': {
        var v = evaluateNode(node.operand);
        if (v < 0) throw new CalculatorError('Cannot take the square root of a negative number');
        return Math.sqrt(v);
      }
      case 'binary': {
        if (node.operator === '+' || node.operator === '-') {
          var left = evaluateNode(node.left);
          var right = node.right.type === 'percent'
            ? left * (evaluateNode(node.right.operand) / 100)
            : evaluateNode(node.right);
          return node.operator === '+' ? left + right : left - right;
        }
        var l = evaluateNode(node.left);
        var r = evaluateNode(node.right);
        if (node.operator === '*') return l * r;
        if (node.operator === '/') {
          if (r === 0) throw new CalculatorError('Cannot divide by zero');
          return l / r;
        }
        if (node.operator === '^') return Math.pow(l, r);
        throw new CalculatorError('Check your expression');
      }
    }
    throw new CalculatorError('Check your expression');
  }

  function formatResult(value) {
    if (!isFinite(value)) throw new CalculatorError('Result is too large');
    var normalized = Object.is(value, -0) ? 0 : value;
    var rounded = parseFloat(normalized.toPrecision(12));
    if (rounded === 0) return '0';
    var absolute = Math.abs(rounded);
    if (absolute >= 1e12 || absolute < 1e-6) {
      return rounded.toExponential(8).replace(/\.?0+e/, 'e').replace('e+', 'e');
    }
    return String(rounded);
  }

  function evaluateExpression(expression) {
    try {
      var normalized = expression
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/[−–—]/g, '-')
        .trim();
      var tokens = withImplicitMultiplication(tokenize(normalized));
      var tree = new Parser(tokens).parse();
      var value = evaluateNode(tree);
      if (!isFinite(value)) throw new CalculatorError('Result is too large');
      return { ok: true, value: value, formatted: formatResult(value) };
    } catch (error) {
      if (error instanceof CalculatorError) return { ok: false, error: error.message };
      return { ok: false, error: 'Check your expression' };
    }
  }

  function appendDigit(expression, digit) {
    if (!expression) return digit;
    if (expression === '0') return digit;
    if (expression === '−0') return '−' + digit;
    var last = expression.slice(-1);
    if (last === ')' || last === '%') return expression + '×' + digit;
    return expression + digit;
  }

  function appendDecimal(expression) {
    if (!expression) return '0.';
    var trailing = expression.match(/(\d*\.?\d*)$/);
    trailing = trailing ? trailing[0] : '';
    if (trailing.indexOf('.') !== -1) return expression;
    var last = expression.slice(-1);
    if (last === ')' || last === '%') return expression + '×0.';
    if (BINARY_OPERATORS.indexOf(last) !== -1 || last === '(') return expression + '0.';
    return expression + '.';
  }

  function appendOperator(expression, operator) {
    if (!expression) return operator === '−' ? '−' : '';
    if (expression === '−') return operator === '−' ? '−' : '';
    var last = expression.slice(-1);
    if (BINARY_OPERATORS.indexOf(last) !== -1) return expression.slice(0, -1) + operator;
    if (last === '(') return operator === '−' ? expression + '−' : expression;
    return expression + operator;
  }

  function appendOpenParen(expression) {
    if (!expression) return '(';
    var last = expression.slice(-1);
    if (/\d/.test(last) || last === ')' || last === '%') return expression + '×(';
    return expression + '(';
  }

  function appendCloseParen(expression) {
    if (!expression) return expression;
    var open = (expression.match(/\(/g) || []).length;
    var close = (expression.match(/\)/g) || []).length;
    if (close >= open) return expression;
    var last = expression.slice(-1);
    if (BINARY_OPERATORS.indexOf(last) !== -1 || last === '(') return expression;
    return expression + ')';
  }

  function appendSqrt(expression) {
    if (!expression) return '√(';
    var last = expression.slice(-1);
    if (/\d/.test(last) || last === ')' || last === '%') return expression + '×√(';
    return expression + '√(';
  }

  function appendSquare(expression) {
    if (!expression) return expression;
    var last = expression.slice(-1);
    if (BINARY_OPERATORS.indexOf(last) !== -1 || last === '(') return expression;
    return expression + '^2';
  }

  function appendPercent(expression) {
    if (!expression) return expression;
    var last = expression.slice(-1);
    if (BINARY_OPERATORS.indexOf(last) !== -1 || last === '(' || last === '%') return expression;
    return expression + '%';
  }

  function removeLastToken(expression) {
    if (expression.slice(-2) === '√(') return expression.slice(0, -2);
    return expression.slice(0, -1);
  }

  function toggleSign(expression) {
    if (!expression) return '−';
    if (expression === '−') return '';
    var negatedGroup = expression.match(/\(−(\d*\.?\d+)\)$/);
    if (negatedGroup && negatedGroup.index !== undefined) {
      var before = negatedGroup.index > 0 ? expression[negatedGroup.index - 1] : '';
      var replacement = before === '√' ? '(' + negatedGroup[1] + ')' : negatedGroup[1];
      return expression.slice(0, negatedGroup.index) + replacement;
    }
    if (/^−\d*\.?\d+$/.test(expression)) return expression.slice(1);
    var trailing = expression.match(/(\d*\.?\d+)$/);
    if (!trailing || trailing.index === undefined) return expression;
    var start = trailing.index;
    var prev = start > 0 ? expression[start - 1] : '';
    if (prev === '−' && (start === 1 || /[+\-×÷^(]/.test(expression[start - 2] || ''))) {
      return expression.slice(0, start - 1) + expression.slice(start);
    }
    if (start === 0) return '−' + trailing[0];
    return expression.slice(0, start) + '(−' + trailing[0] + ')';
  }

  function normalizeDisplayMinus(value) {
    return value.replace(/^-/, '−');
  }

  global.CalculatorCore = {
    evaluateExpression: evaluateExpression,
    formatResult: formatResult,
    appendDigit: appendDigit,
    appendDecimal: appendDecimal,
    appendOperator: appendOperator,
    appendOpenParen: appendOpenParen,
    appendCloseParen: appendCloseParen,
    appendSqrt: appendSqrt,
    appendSquare: appendSquare,
    appendPercent: appendPercent,
    removeLastToken: removeLastToken,
    toggleSign: toggleSign,
    normalizeDisplayMinus: normalizeDisplayMinus
  };
})(window);
