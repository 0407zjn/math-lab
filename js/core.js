/* ============================================================
   数学实验平台 · 核心计算模块
   纯原生 JavaScript，无外部依赖；可在 file:// 下直接运行。
   ============================================================ */
(function (global) {
  'use strict';

  const PI = Math.PI;
  const E = Math.E;

  const FUNCTIONS = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    sqrt: Math.sqrt,
    abs: Math.abs,
    exp: Math.exp,
    ln: Math.log,
    log: Math.log,
    log10: Math.log10,
    floor: Math.floor,
    ceil: Math.ceil,
    round: Math.round
  };

  const CONSTANTS = { pi: PI, PI: PI, e: E, E: E };

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function isFiniteNumber(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function formatNumber(v, digits = 12) {
    if (!Number.isFinite(v)) return v > 0 ? '∞' : (v < 0 ? '−∞' : 'NaN');
    if (v === 0) return '0';
    const abs = Math.abs(v);
    if (abs >= 1e7 || abs < 1e-5) {
      let s = v.toExponential(Math.max(0, digits - 1));
      return s.replace('e+', '×10^').replace('e-', '×10^−');
    }
    let s = Number(v.toPrecision(digits)).toString();
    return s;
  }

  function formatFixed(v, digits = 6) {
    if (!Number.isFinite(v)) return formatNumber(v);
    return v.toFixed(digits);
  }

  function formatInteger(n) {
    return Number(n).toLocaleString('zh-CN');
  }

  /* ------------------------------------------------------------
     表达式解析器
     支持：数字、x、pi/e、+ - * / ^、括号、sin cos tan asin acos atan
          sqrt abs exp ln log log10，以及 2x、x(x+1) 这样的隐式乘法。
     ------------------------------------------------------------ */
  function tokenize(expression) {
    let src = String(expression || '').trim();
    src = src.replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/×/g, '*')
             .replace(/÷/g, '/').replace(/−/g, '-').replace(/，/g, ',');
    if (!src) throw new Error('表达式为空');

    const re = /(\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|[+\-*/^(),]/g;
    const tokens = [];
    let last = 0;
    let m;
    while ((m = re.exec(src)) !== null) {
      if (m.index > last) {
        const gap = src.slice(last, m.index).trim();
        if (gap) throw new Error('无法识别的字符：' + gap);
      }
      const raw = m[0];
      let token;
      if (/^\d/.test(raw) || /^\.\d/.test(raw)) token = { type: 'num', value: Number(raw), raw };
      else if (/^[A-Za-z_]/.test(raw)) token = { type: 'id', value: raw, raw };
      else token = { type: 'op', value: raw, raw };
      tokens.push(token);
      last = re.lastIndex;
    }
    if (last < src.length) {
      const gap = src.slice(last).trim();
      if (gap) throw new Error('无法识别的字符：' + gap);
    }

    // 插入隐式乘法
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const cur = tokens[i];
      const prev = out[out.length - 1];
      if (prev) {
        const prevValueEnd = prev.type === 'num' || prev.type === 'id' || (prev.type === 'op' && prev.value === ')');
        const curValueStart = cur.type === 'num' || cur.type === 'id' || (cur.type === 'op' && cur.value === '(');
        if (prevValueEnd && curValueStart) {
          const isFunctionCall = prev.type === 'id' && Object.prototype.hasOwnProperty.call(FUNCTIONS, prev.value) && cur.value === '(';
          if (!isFunctionCall) out.push({ type: 'op', value: '*', raw: '*' });
        }
      }
      out.push(cur);
    }
    return out;
  }

  function compile(expression) {
    const tokens = tokenize(expression);
    const output = [];
    const ops = [];
    const binaryPrec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
    let expectOperand = true;

    const pushOp = (op) => {
      const info = op.type === 'func' ? { prec: 5, right: true } : { prec: op.prec, right: op.right };
      const top = ops[ops.length - 1];
      if (top && top.type !== '(') {
        const topInfo = top.type === 'func' ? { prec: 5, right: true } : { prec: top.prec, right: top.right };
        while (ops.length && ops[ops.length - 1].type !== '(' &&
               (topInfo.prec > info.prec || (topInfo.prec === info.prec && !info.right))) {
          output.push(ops.pop());
          const t = ops[ops.length - 1];
          if (t && t.type !== '(') {
            const ti = t.type === 'func' ? { prec: 5, right: true } : { prec: t.prec, right: t.right };
            if (!(ti.prec > info.prec || (ti.prec === info.prec && !info.right))) break;
          }
        }
      }
      ops.push(op);
    };

    for (let token of tokens) {
      if (token.type === 'num') {
        output.push(token);
        expectOperand = false;
      } else if (token.type === 'id') {
        if (Object.prototype.hasOwnProperty.call(FUNCTIONS, token.value)) {
          if (expectOperand) {
            ops.push({ type: 'func', value: token.value });
            expectOperand = true;
          } else {
            // 函数名紧跟值：按隐式乘法应已被插入；这里处理 sin(x) 之类的正常调用。
            ops.push({ type: 'func', value: token.value });
            expectOperand = true;
          }
        } else if (Object.prototype.hasOwnProperty.call(CONSTANTS, token.value)) {
          output.push({ type: 'num', value: CONSTANTS[token.value] });
          expectOperand = false;
        } else if (token.value === 'x' || token.value === 'X') {
          output.push({ type: 'var' });
          expectOperand = false;
        } else {
          throw new Error('未知的名称：' + token.value);
        }
      } else if (token.value === '(') {
        ops.push({ type: '(', prec: 0 });
        expectOperand = true;
      } else if (token.value === ')') {
        let found = false;
        while (ops.length) {
          const op = ops.pop();
          if (op.type === '(') { found = true; break; }
          output.push(op);
        }
        if (!found) throw new Error('括号不匹配');
        const top = ops[ops.length - 1];
        if (top && top.type === 'func') output.push(ops.pop());
        expectOperand = false;
      } else if (token.value === ',') {
        throw new Error('当前版本不支持多参数函数');
      } else {
        const value = token.value;
        const isUnary = expectOperand && (value === '-' || value === '+');
        if (isUnary) {
          ops.push({ type: 'unary', value: value, prec: 2.5, right: true });
          expectOperand = true;
        } else {
          const right = value === '^';
          const prec = binaryPrec[value];
          if (!prec) throw new Error('未知运算符：' + value);
          while (ops.length) {
            const top = ops[ops.length - 1];
            if (top.type === '(') break;
            const topInfo = top.type === 'func' ? { prec: 5, right: true } :
                            top.type === 'unary' ? { prec: top.prec, right: true } :
                            { prec: top.prec, right: top.right };
            if (topInfo.prec > prec || (topInfo.prec === prec && !right)) output.push(ops.pop());
            else break;
          }
          ops.push({ type: 'op', value, prec, right });
          expectOperand = true;
        }
      }
    }

    while (ops.length) {
      const op = ops.pop();
      if (op.type === '(') throw new Error('括号不匹配');
      output.push(op);
    }

    const code = output;
    return function evaluate(x) {
      const stack = [];
      for (const item of code) {
        if (item.type === 'num') stack.push(item.value);
        else if (item.type === 'var') stack.push(x);
        else if (item.type === 'func') {
          const a = stack.pop();
          if (a === undefined) return NaN;
          stack.push(FUNCTIONS[item.value](a));
        } else if (item.type === 'unary') {
          const a = stack.pop();
          if (a === undefined) return NaN;
          stack.push(item.value === '-' ? -a : a);
        } else {
          const b = stack.pop();
          const a = stack.pop();
          if (a === undefined || b === undefined) return NaN;
          let r;
          switch (item.value) {
            case '+': r = a + b; break;
            case '-': r = a - b; break;
            case '*': r = a * b; break;
            case '/': r = a / b; break;
            case '^': r = Math.pow(a, b); break;
            default: r = NaN;
          }
          stack.push(r);
        }
      }
      if (stack.length !== 1) return NaN;
      return stack[0];
    };
  }

  /* ------------------------------------------------------------
     数值方法
     ------------------------------------------------------------ */
  function bisection(fn, a, b, tol = 1e-6, maxIter = 100) {
    const rows = [];
    let fa = fn(a), fb = fn(b);
    if (!Number.isFinite(fa) || !Number.isFinite(fb)) {
      return { ok: false, reason: '端点函数值不是有限数，请检查定义域或区间。', rows };
    }
    if (fa === 0) return { ok: true, root: a, iterations: 0, rows, width: 0, reason: '端点恰好是根' };
    if (fb === 0) return { ok: true, root: b, iterations: 0, rows, width: 0, reason: '端点恰好是根' };
    if (fa * fb > 0) {
      return { ok: false, reason: '区间端点函数值同号，二分法不能直接使用。', rows };
    }

    let root = null;
    let reason = '达到最大迭代次数';
    for (let k = 1; k <= maxIter; k++) {
      const p = (a + b) / 2;
      const fp = fn(p);
      if (!Number.isFinite(fp)) {
        return { ok: false, reason: '迭代过程中出现非有限函数值。', rows };
      }
      const widthBefore = Math.abs(b - a);
      if (fp === 0) {
        rows.push({ k, p, fa, fb, fp, width: 0, widthBefore });
        root = p;
        reason = '恰好命中零点';
        break;
      }
      if (fa * fp < 0) {
        b = p; fb = fp;
      } else {
        a = p; fa = fp;
      }
      const width = Math.abs(b - a);
      rows.push({ k, p, fa, fb, fp, width, widthBefore });
      if (width < tol) {
        root = p;
        reason = '区间长度小于容差';
        break;
      }
    }
    if (root === null && rows.length) {
      root = rows[rows.length - 1].p;
    }
    return {
      ok: root !== null,
      root,
      iterations: rows.length,
      rows,
      width: rows.length ? rows[rows.length - 1].width : Math.abs(b - a),
      reason
    };
  }

  function numericDerivative(fn, x) {
    const h = Math.max(1e-7, Math.abs(x) * 1e-7);
    return (fn(x + h) - fn(x - h)) / (2 * h);
  }

  function newton(fn, dfn, x0, a, b, tol = 1e-6, maxIter = 50) {
    const rows = [];
    let x = x0;
    let m = 0;
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const da = Math.abs(dfn(a));
      const db = Math.abs(dfn(b));
      m = Math.min(da, db);
    }
    let root = null;
    let reason = '达到最大迭代次数';
    for (let k = 1; k <= maxIter; k++) {
      const fx = fn(x);
      const dfx = dfn(x);
      if (!Number.isFinite(fx) || !Number.isFinite(dfx) || dfx === 0) {
        reason = '导数为 0 或出现非有限值，迭代中止。';
        break;
      }
      const next = x - fx / dfx;
      if (!Number.isFinite(next)) {
        reason = '迭代值溢出，迭代中止。';
        break;
      }
      const fnext = fn(next);
      rows.push({ k, x: next, fx: fnext, dfx: dfn(next), step: Math.abs(next - x) });
      if ((m > 0 && Math.abs(fnext) <= m * tol) || Math.abs(next - x) < tol) {
        root = next;
        reason = m > 0 && Math.abs(fnext) <= m * tol ? '残差满足精度估计' : '相邻迭代值之差小于容差';
        break;
      }
      x = next;
    }
    if (root === null && rows.length) root = rows[rows.length - 1].x;
    return { ok: root !== null, root, iterations: rows.length, rows, m, reason };
  }

  function scanRoots(fn, a, b, sampleCount = 4000, tol = 1e-10) {
    const n = Math.max(20, sampleCount);
    const step = (b - a) / n;
    const roots = [];
    const brackets = [];
    let prevX = a;
    let prevY = fn(a);
    const pushRoot = (x) => {
      if (roots.some(r => Math.abs(r - x) < 1e-6)) return;
      roots.push(x);
    };
    if (Number.isFinite(prevY) && prevY === 0) pushRoot(a);
    for (let i = 1; i <= n; i++) {
      const x = i === n ? b : a + step * i;
      const y = fn(x);
      if (Number.isFinite(prevY) && Number.isFinite(y)) {
        if (prevY === 0) pushRoot(prevX);
        else if (y === 0) pushRoot(x);
        else if (prevY * y < 0) {
          const lo = prevX, hi = x;
          brackets.push({ a: lo, b: hi });
          const res = bisection(fn, lo, hi, tol, 200);
          if (res.ok) pushRoot(res.root);
        }
      }
      prevX = x;
      prevY = y;
    }
    roots.sort((u, v) => u - v);
    return { roots, brackets };
  }

  /* ------------------------------------------------------------
     三个实验的数据模型
     ------------------------------------------------------------ */
  const exp1 = {
    a: (n) => n * Math.sin(1 / n),
    polygonSides: (n) => 6 * Math.pow(2, n - 1),
    polygonArea: (n) => {
      const sides = exp1.polygonSides(n);
      return sides * 0.5 * Math.sin(2 * Math.PI / sides);
    },
    agm: (n) => {
      let x = 1, y = 2;
      for (let i = 1; i < n; i++) {
        const nx = Math.sqrt(x * y);
        const ny = (x + y) / 2;
        x = nx; y = ny;
      }
      return { x, y };
    },
    // 用 exp(n·log1p(1/n)) 避免 (1+1/n)^n 在 n 很大时的有效数字损失。
    limitE: (n) => Math.exp(n * Math.log1p(1 / n)),
    xs: (n) => {
      let x = 0.5;
      for (let i = 1; i < n; i++) x = x * x + x;
      return x;
    },
    ySeries: (maxN = 12) => {
      const rows = [];
      let x = 0.5;
      let y = 0;
      for (let n = 1; n <= maxN; n++) {
        if (n === 1) {
          x = 0.5;
          y = 1 / (x + 1);
        } else {
          x = Math.pow(x, 2) + x;
          if (Number.isFinite(x)) y += 1 / (x + 1);
        }
        const xNext = Math.pow(x, 2) + x;
        rows.push({ n, x, y, closed: Number.isFinite(xNext) ? 2 - 1 / xNext : 2 });
      }
      return rows;
    }
  };

  const exp2 = {
    f1: (x) => (Math.pow(x, 4) + Math.pow(x, 3) + x * x + x) / (x * x + x + 1),
    g1: (x) => x === 0 ? 0 : Math.sin(x * x) / x,
    parametric: (t) => ({
      x: Math.cos(t) * Math.sin(2 * t),
      y: Math.sin(t) * Math.cos(3 * t)
    }),
    f3: (x) => Math.pow(x, 5) + Math.pow(x, 4) - 5 * Math.pow(x, 3) - x * x + 8 * x - 4,
    f3p: (x) => 5 * Math.pow(x, 4) + 4 * Math.pow(x, 3) - 15 * x * x - 2 * x + 8,
    f3pp: (x) => 20 * Math.pow(x, 3) + 12 * x * x - 30 * x - 2,
    h: (x, c) => 1 / (x * x + 2 * x + c),
    hStats: (c) => {
      const a = c - 1;
      const v = 1 / a;
      if (c > 1) {
        const t = Math.sqrt(a / 3);
        return {
          vertical: [],
          horizontal: 0,
          stationary: -1,
          extremum: v,
          points: [
            { x: -1 - t, y: 1 / (a + a / 3) },
            { x: -1 + t, y: 1 / (a + a / 3) }
          ],
          kind: 'max'
        };
      }
      if (c === 1) {
        return { vertical: [-1], horizontal: 0, stationary: null, extremum: null, points: [], kind: 'none' };
      }
      const d = Math.sqrt(1 - c);
      return {
        vertical: [-1 - d, -1 + d],
        horizontal: 0,
        stationary: -1,
        extremum: v,
        points: [],
        kind: 'max'
      };
    }
  };

  const exp3 = {
    f: (x) => 4 * Math.pow(x, 3) - 6 * x * x + 3 * x - 2,
    fp: (x) => 12 * x * x - 12 * x + 3,
    h: (x) => x * x + Math.sqrt(x) - 3,
    hp: (x) => 2 * x + 0.5 / Math.sqrt(x),
    trig: (x) => Math.sin(x) + Math.cos(x),
    trigp: (x) => Math.cos(x) - Math.sin(x),
    root: 1.2211247851537042
  };

  global.MathLab = {
    PI, E,
    FUNCTIONS, CONSTANTS,
    clamp, isFiniteNumber,
    formatNumber, formatFixed, formatInteger,
    tokenize, compile,
    bisection, newton, numericDerivative, scanRoots,
    exp1, exp2, exp3
  };
})(typeof window !== 'undefined' ? window : globalThis);
