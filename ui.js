(function (global) {
  'use strict';

  var app = global.CalculatorApp;
  var core = global.CalculatorCore;

  var expressionEl = document.getElementById('expression');
  var resultEl = document.getElementById('result');
  var historyListEl = document.getElementById('historyList');
  var historyEmptyEl = document.getElementById('historyEmpty');
  var clearHistoryBtn = document.getElementById('clearHistory');

  function render(state) {
    expressionEl.textContent = state.expression || '';

    resultEl.className = 'result';
    if (state.error) {
      resultEl.classList.add('error');
      resultEl.textContent = state.error;
    } else if (state.result !== null) {
      resultEl.textContent = state.result;
    } else if (!state.expression) {
      resultEl.classList.add('placeholder');
      resultEl.textContent = '0';
    } else {
      var preview = core.evaluateExpression(state.expression);
      if (preview.ok) {
        resultEl.classList.add('preview');
        resultEl.textContent = '= ' + preview.formatted;
      } else {
        resultEl.classList.add('placeholder');
        resultEl.textContent = '0';
      }
    }

    historyListEl.innerHTML = '';
    if (state.history.length === 0) {
      historyEmptyEl.hidden = false;
      clearHistoryBtn.disabled = true;
    } else {
      historyEmptyEl.hidden = true;
      clearHistoryBtn.disabled = false;
      state.history.forEach(function (entry) {
        var li = document.createElement('li');
        li.className = 'history-item';
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'history-btn';
        button.setAttribute('aria-label', 'Restore ' + entry.expression + ' equals ' + entry.result);
        var exprSpan = document.createElement('span');
        exprSpan.className = 'history-expr';
        exprSpan.textContent = entry.expression + ' =';
        var resSpan = document.createElement('span');
        resSpan.className = 'history-result';
        resSpan.textContent = entry.result;
        button.appendChild(exprSpan);
        button.appendChild(resSpan);
        button.addEventListener('click', function () {
          app.dispatch({ type: 'restoreHistory', expression: entry.expression, result: entry.result });
        });
        li.appendChild(button);
        historyListEl.appendChild(li);
      });
    }
  }

  document.querySelectorAll('button.key').forEach(function (button) {
    button.addEventListener('click', function () {
      app.handleAction(button.getAttribute('data-action'), button.getAttribute('data-value'));
    });
  });

  clearHistoryBtn.addEventListener('click', function () {
    app.dispatch({ type: 'clearHistory' });
  });

  document.addEventListener('keydown', function (event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var target = event.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;

    var key = event.key;
    if (/^[0-9]$/.test(key)) {
      event.preventDefault();
      app.handleAction('digit', key);
      return;
    }

    switch (key) {
      case '.': case ',': event.preventDefault(); app.handleAction('decimal'); break;
      case '+': event.preventDefault(); app.handleAction('operator', '+'); break;
      case '-': event.preventDefault(); app.handleAction('operator', '−'); break;
      case '*': case 'x': case 'X': event.preventDefault(); app.handleAction('operator', '×'); break;
      case '/': event.preventDefault(); app.handleAction('operator', '÷'); break;
      case '^': event.preventDefault(); app.handleAction('caret'); break;
      case '%': event.preventDefault(); app.handleAction('percent'); break;
      case '(': event.preventDefault(); app.handleAction('openParen'); break;
      case ')': event.preventDefault(); app.handleAction('closeParen'); break;
      case 'r': case 'R': event.preventDefault(); app.handleAction('sqrt'); break;
      case 'q': case 'Q': event.preventDefault(); app.handleAction('square'); break;
      case 'n': case 'N': event.preventDefault(); app.handleAction('toggleSign'); break;
      case 'Enter': case '=':
        if (target && target.tagName === 'BUTTON') return;
        event.preventDefault();
        app.handleAction('equals');
        break;
      case 'Backspace': event.preventDefault(); app.handleAction('backspace'); break;
      case 'Delete': case 'Escape': case 'c': case 'C': event.preventDefault(); app.handleAction('clear'); break;
    }
  });

  app.onChange(render);
  render(app.getState());
})(window);
