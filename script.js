(function(){
  const expressionEl = document.getElementById('expression');
  const resultEl = document.getElementById('result');
  const sciKeysEl = document.getElementById('sciKeys');
  const modeBasicBtn = document.getElementById('modeBasic');
  const modeSciBtn = document.getElementById('modeSci');
  const angleToggleBtn = document.getElementById('angleToggle');

  let expression = '';
  let justEvaluated = false;
  let angleMode = 'deg'; // 'deg' | 'rad'
  let lastAnswer = 0;

  const OPERATORS = ['+', '-', '*', '/', '^'];
  const FUNC_TOKENS = ['sin(', 'cos(', 'tan(', 'ln(', 'log(', '√('];

  function setSciMode(on){
    sciKeysEl.classList.toggle('open', on);
    modeSciBtn.classList.toggle('active', on);
    modeBasicBtn.classList.toggle('active', !on);
  }
  modeBasicBtn.addEventListener('click', () => setSciMode(false));
  modeSciBtn.addEventListener('click', () => setSciMode(true));

  angleToggleBtn.addEventListener('click', () => {
    angleMode = angleMode === 'deg' ? 'rad' : 'deg';
    angleToggleBtn.textContent = angleMode.toUpperCase();
  });

  function lastNumberSegment(expr){
    const match = expr.match(/(-?\d*\.?\d*)$/);
    return match ? match[0] : '';
  }

  function endsWithValue(expr){
    if (expr === '') return false;
    const last = expr[expr.length - 1];
    return /[0-9)πe!%]/.test(last);
  }

  function simpleDisplay(expr){
    let out = '';
    for (let i = 0; i < expr.length; i++){
      const c = expr[i];
      if (c === '*') out += '×';
      else if (c === '/') out += '÷';
      else if (c === '-') out += '−';
      else out += c;
    }
    return out;
  }

  function formatNumber(numStr){
    if (numStr === '' || numStr === undefined) return '0';
    if (numStr === 'Infinity' || numStr === '-Infinity') return 'Error';
    let [intPart, decPart] = numStr.split('.');
    const negative = intPart.startsWith('-');
    if (negative) intPart = intPart.slice(1);
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    let out = (negative ? '-' : '') + intPart;
    if (decPart !== undefined) out += '.' + decPart;
    return out;
  }

  function render(){
    if (expression === ''){
      expressionEl.innerHTML = '&nbsp;';
      resultEl.textContent = '0';
      resultEl.classList.remove('error');
      return;
    }

    expressionEl.textContent = simpleDisplay(expression);
    resultEl.classList.remove('error');

    const trailingOp = OPERATORS.includes(expression[expression.length - 1]);
    if (trailingOp){
      const segment = expression.slice(0, -1);
      const lastNum = lastNumberSegment(segment) || segment;
      resultEl.textContent = formatNumber(lastNum);
      return;
    }

    const current = lastNumberSegment(expression);
    resultEl.textContent = formatNumber(current || '0');
  }

  function toRad(x){ return angleMode === 'deg' ? (x * Math.PI / 180) : x; }
  function _sin(x){ return Math.sin(toRad(x)); }
  function _cos(x){ return Math.cos(toRad(x)); }
  function _tan(x){ return Math.tan(toRad(x)); }

  // Lanczos approximation for Gamma, so factorial works beyond whole numbers too
  function gamma(n){
    const g = 7;
    const p = [
      0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    if (n < 0.5){
      return Math.PI / (Math.sin(Math.PI * n) * gamma(1 - n));
    }
    n -= 1;
    let x = p[0];
    for (let i = 1; i < g + 2; i++) x += p[i] / (n + i);
    const t = n + g + 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, n + 0.5) * Math.exp(-t) * x;
  }

  function factorial(n){
    if (Number.isInteger(n) && n >= 0){
      let result = 1;
      for (let i = 2; i <= n; i++) result *= i;
      return result;
    }
    return gamma(n + 1);
  }

  function safeEvaluate(expr){
    let clean = expr.trim();
    while (clean.length && OPERATORS.includes(clean[clean.length - 1])){
      clean = clean.slice(0, -1);
    }
    if (clean === '') throw new Error('Invalid');

    const openCount = (clean.match(/\(/g) || []).length;
    const closeCount = (clean.match(/\)/g) || []).length;
    if (closeCount < openCount){
      clean += ')'.repeat(openCount - closeCount);
    }

    if (!/^[0-9πe.\s()+\-*/^%a-z√]*$/i.test(clean)){
      throw new Error('Invalid');
    }

    let js = clean
      .replace(/√\(/g, 'Math.sqrt(')
      .replace(/ln\(/g, 'Math.log(')
      .replace(/log\(/g, 'Math.log10(')
      .replace(/sin\(/g, '_sin(')
      .replace(/cos\(/g, '_cos(')
      .replace(/tan\(/g, '_tan(')
      .replace(/π/g, 'Math.PI')
      .replace(/e/g, 'Math.E')
      .replace(/\^/g, '**');

    // eslint-disable-next-line no-new-func
    const fn = new Function('_sin', '_cos', '_tan', '"use strict"; return (' + js + ')');
    const value = fn(_sin, _cos, _tan);
    if (typeof value !== 'number' || !isFinite(value)){
      throw new Error('Invalid');
    }
    return value;
  }

  function pressFeedback(btn){
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 90);
  }

  function inputDigit(d){
    if (justEvaluated){ expression = ''; justEvaluated = false; }
    const current = lastNumberSegment(expression);
    if (d === '.' && current.includes('.')) return;
    if (d === '0' && current === '0') return;
    if (current === '0' && d !== '.'){
      expression = expression.slice(0, -1) + d;
    } else {
      expression += d;
    }
    render();
  }

  function inputOperator(op){
    if (justEvaluated){ justEvaluated = false; }
    if (expression === '' && op !== '-') return;

    if (expression === '' && op === '-'){
      expression = '-';
      render();
      return;
    }

    const last = expression[expression.length - 1];
    if (OPERATORS.includes(last)){
      expression = expression.slice(0, -1) + op;
    } else {
      expression += op;
    }
    render();
  }

  function insertToken(token){
    if (justEvaluated){
      const isFuncOrConst = /^(sin\(|cos\(|tan\(|ln\(|log\(|√\(|π|e|\()/.test(token);
      expression = isFuncOrConst ? '' : String(lastAnswer);
      justEvaluated = false;
    }
    if (endsWithValue(expression) && token !== ')'){
      expression += '*';
    }
    expression += token;
    render();
  }

  function backspace(){
    justEvaluated = false;
    const found = FUNC_TOKENS.find(tok => expression.endsWith(tok));
    if (found){
      expression = expression.slice(0, -found.length);
    } else {
      expression = expression.slice(0, -1);
    }
    render();
  }

  function clearAll(){
    expression = '';
    justEvaluated = false;
    render();
  }

  function percent(){
    const current = lastNumberSegment(expression);
    if (!current || current === '-') return;
    const num = parseFloat(current) / 100;
    expression = expression.slice(0, expression.length - current.length) + num;
    render();
  }

  function reciprocal(){
    const current = lastNumberSegment(expression);
    if (!current || current === '-' || parseFloat(current) === 0) return;
    const num = 1 / parseFloat(current);
    expression = expression.slice(0, expression.length - current.length) + num;
    render();
  }

  function square(){
    const current = lastNumberSegment(expression);
    if (!current || current === '-') return;
    const num = Math.pow(parseFloat(current), 2);
    expression = expression.slice(0, expression.length - current.length) + num;
    render();
  }

  function applyFactorial(){
    const current = lastNumberSegment(expression);
    if (!current || current === '-') return;
    const n = parseFloat(current);
    if (n < 0){
      resultEl.textContent = 'Error';
      resultEl.classList.add('error');
      return;
    }
    const value = factorial(n);
    if (!isFinite(value)){
      resultEl.textContent = 'Error';
      resultEl.classList.add('error');
      return;
    }
    const rounded = Math.round((value + Number.EPSILON) * 1e8) / 1e8;
    expression = expression.slice(0, expression.length - current.length) + rounded;
    render();
  }

  function insertAns(){
    insertToken(String(lastAnswer));
  }

  function equals(){
    if (expression === '') return;
    try{
      const value = safeEvaluate(expression);
      const rounded = Math.round((value + Number.EPSILON) * 1e10) / 1e10;
      expressionEl.textContent = simpleDisplay(expression) + ' =';
      resultEl.textContent = formatNumber(String(rounded));
      resultEl.classList.remove('error');
      expression = String(rounded);
      lastAnswer = rounded;
      justEvaluated = true;
    } catch (e){
      resultEl.textContent = 'Error';
      resultEl.classList.add('error');
      expression = '';
      justEvaluated = true;
    }
  }

  document.querySelectorAll('.key').forEach(btn => {
    btn.addEventListener('click', () => {
      pressFeedback(btn);
      const value = btn.getAttribute('data-value');
      const insert = btn.getAttribute('data-insert');
      const action = btn.getAttribute('data-action');

      if (value){
        if (OPERATORS.includes(value)) inputOperator(value);
        else inputDigit(value);
      } else if (insert){
        insertToken(insert);
      } else if (action === 'clear') clearAll();
      else if (action === 'backspace') backspace();
      else if (action === 'percent') percent();
      else if (action === 'reciprocal') reciprocal();
      else if (action === 'square') square();
      else if (action === 'factorial') applyFactorial();
      else if (action === 'ans') insertAns();
      else if (action === 'equals') equals();
    });
  });

  window.addEventListener('keydown', (e) => {
    const key = e.key;
    if (/^[0-9]$/.test(key)) inputDigit(key);
    else if (key === '.') inputDigit('.');
    else if (['+', '-', '*', '/'].includes(key)) inputOperator(key);
    else if (key === '^') inputOperator('^');
    else if (key === '(' || key === ')') insertToken(key);
    else if (key === 'Enter' || key === '=') { e.preventDefault(); equals(); }
    else if (key === 'Backspace') backspace();
    else if (key === 'Escape') clearAll();
    else if (key === '%') percent();

    const selector = {
      '+': '[data-value="+"]', '-': '[data-value="-"]',
      '*': '[data-value="*"]', '/': '[data-value="/"]',
      '^': '[data-value="^"]',
      '(': '[data-insert="("]', ')': '[data-insert=")"]',
      'Enter': '.equals', '=': '.equals',
      'Backspace': '[data-action="backspace"]',
      'Escape': '[data-action="clear"]',
      '%': '[data-action="percent"]'
    }[key] || (/^[0-9.]$/.test(key) ? `[data-value="${key}"]` : null);

    if (selector){
      const btn = document.querySelector(selector);
      if (btn) pressFeedback(btn);
    }
  });

  render();
})();
