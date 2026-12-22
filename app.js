(function (global) {
  'use strict';

  var input = global.CalculatorInput;
  var STORAGE_KEY = 'bla-calculator-history';

  function loadHistory() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (item) {
        return item && typeof item.expression === 'string' && typeof item.result === 'string';
      });
    } catch (error) {
      return [];
    }
  }

  function saveHistory(history) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch (error) { /* storage unavailable */ }
  }

  input.hydrate(loadHistory());
  input.onChange(function (state) {
    saveHistory(state.history);
  });

  function handleAction(action, value) {
    switch (action) {
      case 'digit': input.dispatch({ type: 'digit', digit: value }); break;
      case 'decimal': input.dispatch({ type: 'decimal' }); break;
      case 'operator': input.dispatch({ type: 'operator', operator: value }); break;
      case 'openParen': input.dispatch({ type: 'openParen' }); break;
      case 'closeParen': input.dispatch({ type: 'closeParen' }); break;
      case 'sqrt': input.dispatch({ type: 'sqrt' }); break;
      case 'square': input.dispatch({ type: 'square' }); break;
      case 'percent': input.dispatch({ type: 'percent' }); break;
      case 'caret': input.dispatch({ type: 'caret' }); break;
      case 'toggleSign': input.dispatch({ type: 'toggleSign' }); break;
      case 'backspace': input.dispatch({ type: 'backspace' }); break;
      case 'clear': input.dispatch({ type: 'clear' }); break;
      case 'equals': input.dispatch({ type: 'equals' }); break;
      case 'clearHistory': input.dispatch({ type: 'clearHistory' }); break;
    }
  }

  global.CalculatorApp = {
    handleAction: handleAction,
    dispatch: input.dispatch,
    getState: input.getState,
    onChange: input.onChange,
    STORAGE_KEY: STORAGE_KEY
  };
})(window);
