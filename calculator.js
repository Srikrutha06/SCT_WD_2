/**
 * calculator.js
 * Task 02 — Calculator Web Application
 * Handles: DOM manipulation, event listeners, input parsing,
 *          arithmetic operations, error handling, keyboard input
 */

// ── State ──────────────────────────────────────────────────────────────────
const state = {
  current:        '0',     // current input / result shown
  previous:       null,    // stored operand
  operator:       null,    // pending operator
  expression:     '',      // full expression string shown above display
  justEvaled:     false,   // true right after pressing =
  hasDecimal:     false,   // prevent double decimal
  waitingForNext: false,   // true after operator pressed — next digit replaces display
};

// ── DOM refs ───────────────────────────────────────────────────────────────
const displayEl    = document.getElementById('display');
const expressionEl = document.getElementById('expression');
const calcStatusEl = document.getElementById('calcStatus');
const clearBtn     = document.getElementById('clearBtn');
const displayShell = document.querySelector('.display-shell');

// ── Operator map (display symbol → JS operator) ────────────────────────────
const OP_MAP = { '÷': '/', '×': '*', '−': '-', '+': '+' };

// ── Utilities ──────────────────────────────────────────────────────────────

/** Format a number for display (max 10 significant digits, no ugly floats) */
function formatNumber(num) {
  if (!isFinite(num)) return 'Error';
  // Avoid floating-point noise
  const str = parseFloat(num.toPrecision(10)).toString();
  // Switch to exponential if too long
  if (str.replace('-', '').replace('.', '').length > 10) {
    return parseFloat(num.toExponential(4)).toString();
  }
  return str;
}

/** Adjust font-size class based on length */
function adjustFontSize(str) {
  displayEl.classList.remove('small', 'xsmall', 'error');
  if (str.length > 12) displayEl.classList.add('xsmall');
  else if (str.length > 8) displayEl.classList.add('small');
}

/** Update the main display */
function updateDisplay(value, isError = false) {
  displayEl.textContent = value;
  if (isError) displayEl.classList.add('error');
  adjustFontSize(value);
}

/** Update expression line */
function updateExpression(text) {
  expressionEl.textContent = text || '\u00A0';
}

/** Set status badge text */
function setStatus(text) {
  calcStatusEl.textContent = text;
}

/** Shake display on error */
function shakeDisplay() {
  displayShell.classList.remove('shake');
  void displayShell.offsetWidth; // reflow
  displayShell.classList.add('shake');
  displayShell.addEventListener('animationend', () => {
    displayShell.classList.remove('shake');
  }, { once: true });
}

/** Flash visual on keyboard press */
function flashButton(selector) {
  const btn = document.querySelector(selector);
  if (!btn) return;
  btn.classList.add('flash');
  btn.addEventListener('animationend', () => btn.classList.remove('flash'), { once: true });
}

/** Highlight the active operator button */
function highlightOperator(symbol) {
  document.querySelectorAll('.btn--op').forEach(b => b.classList.remove('active'));
  if (!symbol) return;
  document.querySelectorAll('.btn--op').forEach(b => {
    if (b.dataset.value === symbol) b.classList.add('active');
  });
}

// ── Core logic ─────────────────────────────────────────────────────────────

/** Perform the arithmetic */
function calculate(a, b, op) {
  const x = parseFloat(a);
  const y = parseFloat(b);
  if (isNaN(x) || isNaN(y)) return NaN;

  switch (op) {
    case '+': return x + y;
    case '-': return x - y;
    case '*': return x * y;
    case '/':
      if (y === 0) return null; // signal division by zero
      return x / y;
    default:  return NaN;
  }
}

/** Handle a digit press */
function handleDigit(digit) {
  clearBtn.textContent = 'C';

  if (state.justEvaled) {
    state.current        = digit;
    state.expression     = '';
    state.justEvaled     = false;
    state.hasDecimal     = false;
    state.waitingForNext = false;
  } else if (state.waitingForNext) {
    // Operator was just pressed — wipe first number, show second
    state.current        = digit === '0' ? '0' : digit;
    state.hasDecimal     = false;
    state.waitingForNext = false;
  } else if (state.current === '0' && digit !== '0') {
    state.current = digit;
  } else if (state.current.length < 12) {
    state.current += digit;
  }

  updateDisplay(state.current);
  setStatus('INPUT');
}

/** Handle decimal point */
function handleDecimal() {
  clearBtn.textContent = 'C';

  if (state.justEvaled || state.waitingForNext) {
    state.current        = '0.';
    state.expression     = state.justEvaled ? '' : state.expression;
    state.justEvaled     = false;
    state.waitingForNext = false;
    state.hasDecimal     = true;
    updateDisplay(state.current);
    return;
  }
  if (state.hasDecimal) return;
  state.current += '.';
  state.hasDecimal = true;
  updateDisplay(state.current);
}

/** Handle operator press */
function handleOperator(symbol) {
  highlightOperator(symbol);
  const jsOp = OP_MAP[symbol];

  // If we already have a pending calc, evaluate it first (chaining)
  if (state.operator && !state.justEvaled) {
    const result = calculate(state.previous, state.current, OP_MAP[state.operator]);
    if (result === null) { handleError('DIV BY ZERO'); return; }
    if (isNaN(result))   { handleError('ERROR');       return; }

    const formatted  = formatNumber(result);
    state.previous   = formatted;
    state.current    = formatted;
    updateDisplay(formatted);
  } else {
    state.previous = state.current;
  }

  state.operator      = symbol;
  state.justEvaled    = false;
  state.hasDecimal    = false;
  state.waitingForNext = true;

  updateExpression(`${state.previous} ${symbol}`);
  setStatus('OPERATOR');
  clearBtn.textContent = 'C';
}

/** Handle equals */
function handleEquals() {
  if (!state.operator || state.previous === null) return;
  highlightOperator(null);

  const jsOp   = OP_MAP[state.operator];
  const result = calculate(state.previous, state.current, jsOp);

  const expr = `${state.previous} ${state.operator} ${state.current} =`;

  if (result === null) { updateExpression(expr); handleError('DIV BY ZERO'); return; }
  if (isNaN(result))   { updateExpression(expr); handleError('ERROR');       return; }

  const formatted = formatNumber(result);

  updateExpression(expr);
  updateDisplay(formatted);
  setStatus('RESULT');

  state.current    = formatted;
  state.previous   = null;
  state.operator   = null;
  state.justEvaled = true;
  state.hasDecimal = formatted.includes('.');
  clearBtn.textContent = 'AC';
}

/** Handle AC / C */
function handleClear() {
  if (clearBtn.textContent === 'C' && state.current !== '0') {
    // C: clear only current entry
    state.current    = '0';
    state.hasDecimal = false;
    updateDisplay('0');
    setStatus('CLEARED');
    clearBtn.textContent = 'AC';
  } else {
    // AC: full reset
    state.current    = '0';
    state.previous   = null;
    state.operator   = null;
    state.expression = '';
    state.justEvaled     = false;
    state.hasDecimal     = false;
    state.waitingForNext = false;
    updateDisplay('0');
    updateExpression('');
    setStatus('READY');
    highlightOperator(null);
    clearBtn.textContent = 'AC';
  }
}

/** Toggle sign */
function handleSign() {
  if (state.current === '0' || state.current === 'Error') return;
  state.current = state.current.startsWith('-')
    ? state.current.slice(1)
    : '-' + state.current;
  updateDisplay(state.current);
}

/** Percent */
function handlePercent() {
  if (state.current === 'Error') return;
  const val = parseFloat(state.current);
  if (isNaN(val)) return;
  const result    = formatNumber(val / 100);
  state.current   = result;
  state.hasDecimal = result.includes('.');
  updateDisplay(result);
}

/** Show error state */
function handleError(msg) {
  shakeDisplay();
  updateDisplay(msg, true);
  setStatus('ERROR');
  state.current    = '0';
  state.previous   = null;
  state.operator   = null;
  state.justEvaled = false;
  state.hasDecimal = false;
  highlightOperator(null);
  clearBtn.textContent = 'AC';

  // Auto-clear error display after 1.5s
  setTimeout(() => {
    if (displayEl.classList.contains('error')) {
      updateDisplay('0');
      updateExpression('');
      setStatus('READY');
    }
  }, 1500);
}

// ── Event delegation on button grid ───────────────────────────────────────
document.querySelector('.btn-grid').addEventListener('click', (e) => {
  const btn = e.target.closest('.btn');
  if (!btn) return;

  const action = btn.dataset.action;
  const value  = btn.dataset.value;

  switch (action) {
    case 'digit':    handleDigit(value);    break;
    case 'decimal':  handleDecimal();       break;
    case 'operator': handleOperator(value); break;
    case 'equals':   handleEquals();        break;
    case 'clear':    handleClear();         break;
    case 'sign':     handleSign();          break;
    case 'percent':  handlePercent();       break;
  }
});

// ── Keyboard support ───────────────────────────────────────────────────────
const KEY_MAP = {
  '0': () => handleDigit('0'),
  '1': () => handleDigit('1'),
  '2': () => handleDigit('2'),
  '3': () => handleDigit('3'),
  '4': () => handleDigit('4'),
  '5': () => handleDigit('5'),
  '6': () => handleDigit('6'),
  '7': () => handleDigit('7'),
  '8': () => handleDigit('8'),
  '9': () => handleDigit('9'),
  '.': () => handleDecimal(),
  ',': () => handleDecimal(),
  '+': () => { handleOperator('+'); flashButton('[data-value="+"]'); },
  '-': () => { handleOperator('−'); flashButton('[data-value="−"]'); },
  '*': () => { handleOperator('×'); flashButton('[data-value="×"]'); },
  '/': () => { handleOperator('÷'); flashButton('[data-value="÷"]'); },
  'Enter':     () => { handleEquals(); flashButton('[data-action="equals"]'); },
  '=':         () => { handleEquals(); flashButton('[data-action="equals"]'); },
  'Escape':    () => { handleClear();  flashButton('[data-action="clear"]'); },
  'Backspace': () => {
    if (state.justEvaled || state.current.length <= 1) {
      state.current    = '0';
      state.hasDecimal = false;
    } else {
      const removed    = state.current.slice(-1);
      state.current    = state.current.slice(0, -1);
      if (removed === '.') state.hasDecimal = false;
    }
    updateDisplay(state.current);
  },
  '%': () => { handlePercent(); flashButton('[data-action="percent"]'); },
};

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const handler = KEY_MAP[e.key];
  if (handler) {
    e.preventDefault();
    handler();
  }
});

// ── Init ───────────────────────────────────────────────────────────────────
updateDisplay('0');
updateExpression('');