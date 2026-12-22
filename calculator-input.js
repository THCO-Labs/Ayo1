(function (global) {
  'use strict';

  var core = global.CalculatorCore;
  var MAX_HISTORY = 12;

  var state = {
    expression: '',
    result: null,
    error: null,
    justEvaluated: false,
    history: []
  };

  var listeners = [];

  function notify() {
    listeners.forEach(function (fn) { fn(state); });
  }

  function onChange(fn) {
    listeners.push(fn);
  }

  function getState() {
    return state;
  }

  function cleanState() {
    state.expression = '';
    state.result = null;
    state.error = null;
    state.justEvaluated = false;
  }

  function setExpression(expression) {
    state.expression = expression;
    state.result = null;
    state.error = null;
    state.justEvaluated = false;
  }

  function hydrate(history) {
    if (Array.isArray(history)) {
      state.history = history.slice(0, MAX_HISTORY);
    }
  }

  function dispatch(action) {
    if (state.error && ['clear', 'backspace', 'equals', 'clearHistory'].indexOf(action.type) === -1) {
      cleanState();
    }

    switch (action.type) {
      case 'digit': {
        if (state.justEvaluated) cleanState();
        setExpression(core.appendDigit(state.expression, action.digit));
        break;
      }
      case 'decimal': {
        if (state.justEvaluated) cleanState();
        setExpression(core.appendDecimal(state.expression));
        break;
      }
      case 'operator': {
        var base = state.justEvaluated && state.result !== null
          ? core.normalizeDisplayMinus(state.result)
          : state.expression;
        var next = core.appendOperator(base, action.operator);
        if (!next) break;
        state.expression = next;
        state.result = null;
        state.error = null;
        state.justEvaluated = false;
        break;
      }
      case 'openParen': {
        if (state.justEvaluated) cleanState();
        setExpression(core.appendOpenParen(state.expression));
        break;
      }
      case 'closeParen': {
        if (state.justEvaluated) break;
        var closed = core.appendCloseParen(state.expression);
        if (closed !== state.expression) setExpression(closed);
        break;
      }
      case 'sqrt': {
        var sqrtExpr = state.justEvaluated && state.result !== null
          ? '√(' + core.normalizeDisplayMinus(state.result) + ')'
          : core.appendSqrt(state.expression);
        if (sqrtExpr !== state.expression) setExpression(sqrtExpr);
        break;
      }
      case 'square': {
        var sqExpr = state.justEvaluated && state.result !== null
          ? core.normalizeDisplayMinus(state.result) + '^2'
          : core.appendSquare(state.expression);
        if (sqExpr !== state.expression) setExpression(sqExpr);
        break;
      }
      case 'percent': {
        var pctExpr = state.justEvaluated && state.result !== null
          ? core.normalizeDisplayMinus(state.result) + '%'
          : core.appendPercent(state.expression);
        if (pctExpr !== state.expression) setExpression(pctExpr);
        break;
      }
      case 'caret': {
        var baseCaret = state.justEvaluated && state.result !== null
          ? core.normalizeDisplayMinus(state.result)
          : state.expression;
        var caretExpr = core.appendOperator(baseCaret, '^');
        if (!caretExpr || caretExpr === baseCaret) break;
        state.expression = caretExpr;
        state.result = null;
        state.error = null;
        state.justEvaluated = false;
        break;
      }
      case 'toggleSign': {
        if (state.justEvaluated && state.result !== null) {
          var value = Number(state.result);
          if (!isFinite(value)) break;
          setExpression(core.normalizeDisplayMinus(core.formatResult(-value)));
          break;
        }
        var toggled = core.toggleSign(state.expression);
        if (toggled !== state.expression) setExpression(toggled);
        break;
      }
      case 'backspace': {
        if (state.justEvaluated) { cleanState(); break; }
        setExpression(core.removeLastToken(state.expression));
        break;
      }
      case 'clear': {
        cleanState();
        break;
      }
      case 'equals': {
        if (!state.expression || state.justEvaluated) break;
        var evaluation = core.evaluateExpression(state.expression);
        if (!evaluation.ok) {
          state.result = null;
          state.error = evaluation.error;
          state.justEvaluated = false;
          break;
        }
        var entry = { expression: state.expression, result: evaluation.formatted };
        state.history = [entry].concat(state.history.filter(function (item) {
          return !(item.expression === entry.expression && item.result === entry.result);
        })).slice(0, MAX_HISTORY);
        state.result = evaluation.formatted;
        state.error = null;
        state.justEvaluated = true;
        break;
      }
      case 'clearHistory': {
        state.history = [];
        break;
      }
      case 'restoreHistory': {
        state.expression = action.expression;
        state.result = action.result;
        state.error = null;
        state.justEvaluated = true;
        break;
      }
    }

    notify();
  }

  global.CalculatorInput = {
    MAX_HISTORY: MAX_HISTORY,
    dispatch: dispatch,
    getState: getState,
    hydrate: hydrate,
    onChange: onChange
  };
})(window);
