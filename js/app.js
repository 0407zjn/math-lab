/* ============================================================
   数学实验平台 · 页面交互
   ============================================================ */
(function () {
  'use strict';

  const M = window.MathLab;
  const $ = (id) => document.getElementById(id) || document.querySelector(id);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));
  const charts = new Map();
  const activeAnimations = new Map();
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fmt(v, digits) {
    return M.formatNumber(v, digits === undefined ? 12 : digits);
  }

  function fmtInt(v) {
    return M.formatInteger(v);
  }

  function setText(id, text) {
    const el = $(id);
    if (el) el.textContent = text;
  }

  function setHTML(id, html) {
    const el = $(id);
    if (el) el.innerHTML = html;
  }

  let toastTimer = null;
  function toast(message) {
    const el = $('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2100);
  }

  function chart(id, config) {
    const canvas = $(id);
    if (!canvas) return null;
    const p = new MathPlot(canvas, config);
    charts.set(id, p);
    p.draw();
    return p;
  }

  function refreshPanel(panel) {
    if (!panel) return;
    requestAnimationFrame(() => {
      $$('canvas', panel).forEach(c => {
        const p = charts.get(c.id);
        if (p) p.draw();
      });
    });
  }

  function stopAnimation(key) {
    const id = activeAnimations.get(key);
    if (id) {
      cancelAnimationFrame(id);
      activeAnimations.delete(key);
    }
  }

  function animate(key, from, to, duration, onFrame, onDone) {
    stopAnimation(key);
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      onFrame(from + (to - from) * eased);
      if (p < 1) {
        activeAnimations.set(key, requestAnimationFrame(tick));
      } else {
        activeAnimations.delete(key);
        if (onDone) onDone();
      }
    };
    activeAnimations.set(key, requestAnimationFrame(tick));
  }

  /* ------------------------------------------------------------
     导航 / 标签页 / 通用交互
     ------------------------------------------------------------ */
  function initNavigation() {
    const menuBtn = $('menuBtn');
    const backdrop = $('sidebarBackdrop');
    const body = document.body;

    function closeNav() {
      body.classList.remove('nav-open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }

    if (menuBtn) {
      menuBtn.addEventListener('click', () => {
        const open = body.classList.toggle('nav-open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
    }
    if (backdrop) backdrop.addEventListener('click', closeNav);
    $$('.nav-link').forEach(a => a.addEventListener('click', closeNav));

    const navIds = ['home', 'exp1', 'exp2', 'exp3', 'report'];
    let ticking = false;
    function updateNav() {
      let current = 'home';
      for (const id of navIds) {
        const el = $(id);
        if (el && el.getBoundingClientRect().top <= 300) current = id;
      }
      $$('.nav-link').forEach(a => {
        a.classList.toggle('active', a.dataset.nav === current);
      });
      ticking = false;
    }
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateNav);
      }
    }, { passive: true });
    updateNav();

    $$('[data-copy]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const block = btn.closest('.code-block');
        const code = block ? block.querySelector('code') : null;
        const text = code ? code.innerText : '';
        try {
          await navigator.clipboard.writeText(text);
          toast('代码已复制');
        } catch (e) {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); toast('代码已复制'); }
          catch (err) { toast('复制失败，请手动选择代码'); }
          ta.remove();
        }
      });
    });
  }

  function activateTab(panelId, options) {
    const panel = $(panelId);
    if (!panel) return;
    const shell = panel.closest('.tab-shell');
    if (!shell) return;
    $$('.tab-btn', shell).forEach(btn => {
      const active = btn.dataset.tab === panelId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    $$('.tab-panel', shell).forEach(p => p.classList.toggle('active', p === panel));
    refreshPanel(panel);
    if (!options || options.scroll !== false) {
      const section = panel.closest('.experiment-section');
      if (section) {
        const y = section.getBoundingClientRect().top + window.scrollY - 78;
        window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
      }
    }
  }

  function initTabs() {
    $$('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => activateTab(btn.dataset.tab));
    });
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (tab && $(tab)) {
      activateTab(tab, { scroll: false });
    }
  }

  /* ------------------------------------------------------------
     首页动态图表
     ------------------------------------------------------------ */
  function initHero() {
    let n = 50;
    function pointsFor(value) {
      const arr = [];
      for (let i = 1; i <= value; i++) arr.push({ x: i, y: i * Math.sin(1 / i) });
      return arr;
    }
    const hero = chart('heroPlot', {
      xMin: 0, xMax: 50, yMin: 0.82, yMax: 1.02,
      left: 42, right: 12, top: 8, bottom: 27,
      ticks: true, grid: true, legend: false, xLabel: 'n', yLabel: '',
      series: [
        { type: 'hline', y: 1, color: '#60a5fa', dash: [5, 5], lineWidth: 1.2 },
        { type: 'dots', color: '#2563eb', radius: 2.6, points: pointsFor(n) }
      ]
    });
    if (!hero) return;
    if (REDUCED) return;

    let started = false;
    function loop() {
      animate('hero', 1, 50, 4200, (v) => {
        const current = Math.max(1, Math.round(v));
        hero.update({
          series: [
            { type: 'hline', y: 1, color: '#60a5fa', dash: [5, 5], lineWidth: 1.2 },
            { type: 'dots', color: '#2563eb', radius: 2.6, points: pointsFor(current) }
          ]
        });
      }, () => {
        setTimeout(() => {
          if (!document.hidden) {
            hero.update({
              series: [
                { type: 'hline', y: 1, color: '#60a5fa', dash: [5, 5], lineWidth: 1.2 },
                { type: 'dots', color: '#2563eb', radius: 2.6, points: pointsFor(1) }
              ]
            });
            loop();
          }
        }, 1800);
      });
    }
    setTimeout(() => {
      if (!started) { started = true; loop(); }
    }, 900);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !started) { started = true; loop(); }
    });
  }

  /* ------------------------------------------------------------
     实验一
     ------------------------------------------------------------ */
  function initExp1() {
    // 例 1：n sin(1/n)
    const ex1Slider = $('exp1Ex1N');
    let ex1N = 50;
    let ex1Playing = false;
    const ex1PlayBtn = $('exp1Ex1Play');

    function ex1Series(n) {
      const pts = [];
      for (let i = 1; i <= n; i++) pts.push({ x: i, y: i * Math.sin(1 / i) });
      return pts;
    }
    function drawEx1(n) {
      const plot = charts.get('exp1Ex1Plot');
      if (!plot) return;
      plot.update({
        xMin: 0, xMax: Math.max(10, n), yMin: 0.82, yMax: 1.02,
        series: [
          { type: 'hline', y: 1, color: '#60a5fa', dash: [5, 5], lineWidth: 1.25 },
          { type: 'dots', color: '#2563eb', radius: 3, points: ex1Series(n) }
        ]
      });
    }
    function setEx1(n) {
      ex1N = Math.max(1, Math.min(50, n));
      if (ex1Slider) ex1Slider.value = String(ex1N);
      setText('exp1Ex1NValue', String(ex1N));
      const a = ex1N * Math.sin(1 / ex1N);
      setText('exp1Ex1ReadN', String(ex1N));
      setText('exp1Ex1ReadA', fmt(a, 12));
      setText('exp1Ex1ReadErr', fmt(Math.abs(a - 1), 4));
      drawEx1(ex1N);
    }
    chart('exp1Ex1Plot', {
      xMin: 0, xMax: 50, yMin: 0.82, yMax: 1.02,
      xLabel: 'n', yLabel: 'aₙ', legend: false,
      series: [
        { type: 'hline', y: 1, color: '#60a5fa', dash: [5, 5], lineWidth: 1.25 },
        { type: 'dots', color: '#2563eb', radius: 3, points: ex1Series(50) }
      ]
    });
    if (ex1Slider) {
      ex1Slider.addEventListener('input', () => {
        stopAnimation('exp1ex1');
        ex1Playing = false;
        if (ex1PlayBtn) ex1PlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放收敛过程';
        setEx1(Number(ex1Slider.value));
      });
    }
    if (ex1PlayBtn) {
      ex1PlayBtn.addEventListener('click', () => {
        if (ex1Playing) {
          stopAnimation('exp1ex1');
          ex1Playing = false;
          ex1PlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放收敛过程';
          return;
        }
        const start = ex1N >= 50 ? 1 : ex1N;
        ex1Playing = true;
        ex1PlayBtn.innerHTML = '<span class="play-icon">⏸</span> 暂停';
        animate('exp1ex1', start, 50, 3400, (v) => setEx1(Math.round(v)), () => {
          ex1Playing = false;
          ex1PlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放收敛过程';
        });
      });
    }
    const ex1Reset = $('exp1Ex1Reset');
    if (ex1Reset) {
      ex1Reset.addEventListener('click', () => {
        stopAnimation('exp1ex1');
        ex1Playing = false;
        if (ex1PlayBtn) ex1PlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放收敛过程';
        setEx1(50);
      });
    }

    // 例 1 表
    (function buildEx1Table() {
      const tbody = $('#exp1Ex1Table tbody');
      if (!tbody) return;
      let html = '';
      for (let n = 1; n <= 10; n++) {
        const a = n * Math.sin(1 / n);
        html += `<tr><td>${n}</td><td>${fmt(a, 12)}</td><td>${fmt(Math.abs(a - 1), 5)}</td></tr>`;
      }
      tbody.innerHTML = html;
    })();

    // 例 2：割圆术
    const ex2Slider = $('exp1Ex2N');
    let ex2N = 20;
    function polygonPoints(sides) {
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const t = -Math.PI / 2 + 2 * Math.PI * i / sides;
        pts.push({ x: Math.cos(t), y: Math.sin(t) });
      }
      return pts;
    }
    function circlePoints(count) {
      const pts = [];
      for (let i = 0; i < count; i++) {
        const t = 2 * Math.PI * i / count;
        pts.push({ x: Math.cos(t), y: Math.sin(t) });
      }
      return pts;
    }
    function drawPolygonLab(n) {
      const sides = M.exp1.polygonSides(n);
      const drawn = Math.min(sides, 1440);
      const plot = charts.get('exp1Ex2Plot');
      if (!plot) return;
      plot.update({
        xMin: -1.15, xMax: 1.15, yMin: -1.15, yMax: 1.15, equal: true,
        series: [
          { name: '单位圆', type: 'line', color: '#94a3b8', lineWidth: 1.1, closed: true, points: circlePoints(220), breakOnJump: false },
          {
            name: '正' + fmtInt(sides) + '边形', type: 'line', color: '#2563eb', lineWidth: 1.5,
            closed: true, fill: 'rgba(37,99,235,.10)', points: polygonPoints(drawn), breakOnJump: false
          }
        ]
      });
    }
    function setEx2(n) {
      ex2N = Math.max(1, Math.min(20, n));
      if (ex2Slider) ex2Slider.value = String(ex2N);
      setText('exp1Ex2NValue', String(ex2N));
      const sides = M.exp1.polygonSides(ex2N);
      const area = M.exp1.polygonArea(ex2N);
      const err = Math.abs(Math.PI - area);
      setText('exp1Ex2Sides', fmtInt(sides));
      setText('exp1Ex2ReadSides', fmtInt(sides));
      setText('exp1Ex2ReadArea', fmt(area, 16));
      setText('exp1Ex2ReadErr', fmt(err, 4));
      const cap = $('exp1Ex2Cap');
      if (cap) {
        cap.textContent = sides > 1440
          ? '边数已超过 1440，图形按 1440 边形绘制；面积与误差仍按真实边数 ' + fmtInt(sides) + ' 计算。'
          : '圆内接正 ' + fmtInt(sides) + ' 边形；边数越多，面积越接近 π。';
      }
      drawPolygonLab(ex2N);
    }
    chart('exp1Ex2Plot', {
      xMin: -1.15, xMax: 1.15, yMin: -1.15, yMax: 1.15, equal: true,
      xLabel: '', yLabel: '', legend: true, xStep: 0.5, yStep: 0.5,
      series: [
        { name: '单位圆', type: 'line', color: '#94a3b8', lineWidth: 1.1, closed: true, points: circlePoints(220), breakOnJump: false },
        { name: '正3,145,728边形', type: 'line', color: '#2563eb', lineWidth: 1.5, closed: true, fill: 'rgba(37,99,235,.10)', points: polygonPoints(1440), breakOnJump: false }
      ]
    });
    if (ex2Slider) {
      ex2Slider.addEventListener('input', () => setEx2(Number(ex2Slider.value)));
    }
    function miniPolygon(id, sides) {
      chart(id, {
        xMin: -1.06, xMax: 1.06, yMin: -1.06, yMax: 1.06, equal: true,
        ticks: false, grid: false, legend: false, left: 2, right: 2, top: 2, bottom: 2,
        series: [
          { type: 'line', color: '#cbd5e1', lineWidth: 1, closed: true, points: circlePoints(140), breakOnJump: false },
          { type: 'line', color: '#2563eb', lineWidth: 1.5, closed: true, fill: 'rgba(37,99,235,.12)', points: polygonPoints(sides), breakOnJump: false }
        ]
      });
    }
    [['poly6', 6], ['poly12', 12], ['poly18', 18], ['poly24', 24]].forEach(pair => miniPolygon(pair[0], pair[1]));
    setEx2(20);

    // 例 2 完整表格
    (function buildEx2Table() {
      const tbody = $('#exp1Ex2Table tbody');
      if (!tbody) return;
      let html = '';
      for (let n = 1; n <= 20; n++) {
        const sides = M.exp1.polygonSides(n);
        const area = M.exp1.polygonArea(n);
        html += `<tr><td>${n}</td><td>${fmtInt(sides)}</td><td>${fmt(area, 16)}</td><td>${fmt(Math.abs(Math.PI - area), 4)}</td></tr>`;
      }
      tbody.innerHTML = html;
    })();

    // 例 3：AGM
    const ex3Slider = $('exp1Ex3N');
    let ex3N = 10;
    let ex3Playing = false;
    const ex3PlayBtn = $('exp1Ex3Play');
    function agmSeries(n) {
      const xs = [], ys = [];
      let x = 1, y = 2;
      for (let i = 1; i <= n; i++) {
        xs.push({ x: i, y: x });
        ys.push({ x: i, y: y });
        const nx = Math.sqrt(x * y);
        const ny = (x + y) / 2;
        x = nx; y = ny;
      }
      return { xs, ys };
    }
    function setEx3(n) {
      ex3N = Math.max(1, Math.min(10, n));
      if (ex3Slider) ex3Slider.value = String(ex3N);
      setText('exp1Ex3NValue', String(ex3N));
      const pair = M.exp1.agm(ex3N);
      setText('exp1Ex3ReadX', fmt(pair.x, 16));
      setText('exp1Ex3ReadY', fmt(pair.y, 16));
      setText('exp1Ex3ReadDiff', fmt(Math.abs(pair.x - pair.y), 4));
      const plot = charts.get('exp1Ex3Plot');
      if (plot) {
        const s = agmSeries(ex3N);
        plot.update({
          series: [
            { type: 'hline', y: 1.4567910310469068, color: '#0d9488', dash: [5, 5], lineWidth: 1.2 },
            { name: 'xₙ', type: 'line', color: '#2563eb', lineWidth: 2, showPoints: true, radius: 2.6, points: s.xs },
            { name: 'yₙ', type: 'line', color: '#d97706', lineWidth: 2, showPoints: true, radius: 2.6, points: s.ys }
          ]
        });
      }
    }
    chart('exp1Ex3Plot', {
      xMin: 0, xMax: 10, yMin: 0.95, yMax: 2.05,
      xLabel: 'n', yLabel: '', legend: true, xStep: 1, yStep: 0.2,
      series: [
        { type: 'hline', y: 1.4567910310469068, color: '#0d9488', dash: [5, 5], lineWidth: 1.2 },
        { name: 'xₙ', type: 'line', color: '#2563eb', lineWidth: 2, showPoints: true, radius: 2.6, points: agmSeries(10).xs },
        { name: 'yₙ', type: 'line', color: '#d97706', lineWidth: 2, showPoints: true, radius: 2.6, points: agmSeries(10).ys }
      ]
    });
    if (ex3Slider) {
      ex3Slider.addEventListener('input', () => {
        stopAnimation('exp1ex3');
        ex3Playing = false;
        if (ex3PlayBtn) ex3PlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放';
        setEx3(Number(ex3Slider.value));
      });
    }
    if (ex3PlayBtn) {
      ex3PlayBtn.addEventListener('click', () => {
        if (ex3Playing) {
          stopAnimation('exp1ex3');
          ex3Playing = false;
          ex3PlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放';
          return;
        }
        const start = ex3N >= 10 ? 1 : ex3N;
        ex3Playing = true;
        ex3PlayBtn.innerHTML = '<span class="play-icon">⏸</span> 暂停';
        animate('exp1ex3', start, 10, 1800, (v) => setEx3(Math.round(v)), () => {
          ex3Playing = false;
          ex3PlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放';
        });
      });
    }
    const ex3Reset = $('exp1Ex3Reset');
    if (ex3Reset) {
      ex3Reset.addEventListener('click', () => {
        stopAnimation('exp1ex3');
        ex3Playing = false;
        if (ex3PlayBtn) ex3PlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放';
        setEx3(10);
      });
    }
    (function buildEx3Table() {
      const tbody = $('#exp1Ex3Table tbody');
      if (!tbody) return;
      let html = '';
      for (let n = 1; n <= 10; n++) {
        const pair = M.exp1.agm(n);
        html += `<tr><td>${n}</td><td>${fmt(pair.x, 17)}</td><td>${fmt(pair.y, 17)}</td><td>${fmt(Math.abs(pair.x - pair.y), 4)}</td></tr>`;
      }
      tbody.innerHTML = html;
    })();
    setEx3(10);

    // 习题 1：重要极限
    const limitSlider = $('exp1ExLimitN');
    let limitN = 50;
    let limitChartN = 50;
    let limitSnapshot = false;
    function drawLimit(n) {
      const plot = charts.get('exp1ExLimitPlot');
      if (!plot) return;
      const pts = [];
      for (let i = 1; i <= n; i++) pts.push({ x: i, y: M.exp1.limitE(i) });
      plot.update({
        xMin: 0, xMax: Math.max(10, n), yMin: 1.95, yMax: 2.75,
        series: [
          { type: 'hline', y: Math.E, color: '#0d9488', dash: [5, 5], lineWidth: 1.2 },
          { type: 'line', color: '#2563eb', lineWidth: 2, showPoints: true, radius: 2.2, points: pts }
        ]
      });
    }
    function setLimit(n, options) {
      const opts = options || {};
      limitN = Math.max(1, Math.min(1e9, n));
      limitSnapshot = !!opts.snapshot;
      if (!opts.keepChart) {
        limitChartN = Math.min(200, limitN);
        if (limitSlider) limitSlider.value = String(limitChartN);
        setText('exp1ExLimitNValue', limitSnapshot ? fmtInt(limitN) : String(limitChartN));
        drawLimit(limitChartN);
      }
      const value = M.exp1.limitE(limitN);
      setText('exp1ExLimitReadN', fmtInt(limitN));
      setText('exp1ExLimitReadA', fmt(value, 12));
      setText('exp1ExLimitReadErr', fmt(value - Math.E, 4));
      const note = $('exp1ExLimitNote');
      if (note) {
        note.textContent = limitSnapshot
          ? '图形最多显示前 200 项；当前读数是 n = ' + fmtInt(limitN) + ' 的数值快照。'
          : '数列从下方趋近于 e。n 越大，误差约按 1/(2n) 的速度减小。';
      }
    }
    chart('exp1ExLimitPlot', {
      xMin: 0, xMax: 50, yMin: 1.95, yMax: 2.75,
      xLabel: 'n', yLabel: 'aₙ', legend: false,
      series: [
        { type: 'hline', y: Math.E, color: '#0d9488', dash: [5, 5], lineWidth: 1.2 },
        { type: 'line', color: '#2563eb', lineWidth: 2, showPoints: true, radius: 2.2, points: [] }
      ]
    });
    if (limitSlider) {
      limitSlider.addEventListener('input', () => setLimit(Number(limitSlider.value)));
    }
    $$('[data-ex1-limit]').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.ex1Limit);
        if (n > 200) {
          setLimit(n, { snapshot: true });
          toast('n = ' + fmtInt(n) + ' 的数值快照已更新');
        } else {
          setLimit(n);
        }
      });
    });
    (function buildLimitTable() {
      const tbody = $('#exp1ExLimitTable tbody');
      if (!tbody) return;
      const ns = [1, 2, 5, 10, 100, 1000, 1e6, 1e9];
      let html = '<tr><td>aₙ</td>';
      ns.forEach(n => {
        html += `<td>${fmt(M.exp1.limitE(n), 10)}</td>`;
      });
      html += '</tr>';
      tbody.innerHTML = html;
    })();
    setLimit(50);

    // 习题 2：递推数列
    const seqSlider = $('exp1Ex2SeqN');
    let seqN = 10;
    const seqRows = M.exp1.ySeries(10);
    function setSeq(n) {
      seqN = Math.max(1, Math.min(10, n));
      if (seqSlider) seqSlider.value = String(seqN);
      setText('exp1Ex2SeqNValue', String(seqN));
      const row = seqRows[seqN - 1];
      setText('exp1Ex2SeqReadX', fmt(row.x, 10));
      setText('exp1Ex2SeqReadY', fmt(row.y, 16));
      setText('exp1Ex2SeqReadClosed', fmt(row.closed, 16));
      const yPlot = charts.get('exp1Ex2SeqPlot');
      if (yPlot) {
        yPlot.update({
          series: [
            { type: 'hline', y: 2, color: '#0d9488', dash: [5, 5], lineWidth: 1.2 },
            { type: 'line', color: '#2563eb', lineWidth: 2, showPoints: true, radius: 2.6, points: seqRows.slice(0, seqN).map(r => ({ x: r.n, y: r.y })) }
          ]
        });
      }
      const xPlot = charts.get('exp1Ex2XPlot');
      if (xPlot) {
        xPlot.update({
          series: [{
            type: 'line', color: '#d97706', lineWidth: 2, showPoints: true, radius: 2.6,
            points: seqRows.slice(0, seqN).map(r => ({ x: r.n, y: Math.log10(r.x) }))
          }]
        });
      }
    }
    chart('exp1Ex2SeqPlot', {
      xMin: 1, xMax: 10, yMin: 0.6, yMax: 2.05,
      xLabel: 'n', yLabel: 'yₙ', legend: false, xStep: 1, yStep: 0.2,
      series: [
        { type: 'hline', y: 2, color: '#0d9488', dash: [5, 5], lineWidth: 1.2 },
        { type: 'line', color: '#2563eb', lineWidth: 2, showPoints: true, radius: 2.6, points: seqRows.map(r => ({ x: r.n, y: r.y })) }
      ]
    });
    chart('exp1Ex2XPlot', {
      xMin: 1, xMax: 10, yMin: -1, yMax: 40,
      xLabel: 'n', yLabel: 'log₁₀ xₙ', legend: false, xStep: 1,
      series: [{
        type: 'line', color: '#d97706', lineWidth: 2, showPoints: true, radius: 2.6,
        points: seqRows.map(r => ({ x: r.n, y: Math.log10(r.x) }))
      }]
    });
    if (seqSlider) seqSlider.addEventListener('input', () => setSeq(Number(seqSlider.value)));
    (function buildSeqTable() {
      const tbody = $('#exp1Ex2SeqTable tbody');
      if (!tbody) return;
      let rowX = '<tr><td><b>xₙ</b></td>';
      let rowY = '<tr><td><b>yₙ</b></td>';
      seqRows.forEach(r => {
        rowX += `<td>${fmt(r.x, 6)}</td>`;
        rowY += `<td>${fmt(r.y, 12)}</td>`;
      });
      rowX += '</tr>';
      rowY += '</tr>';
      tbody.innerHTML = rowX + rowY;
    })();
    setSeq(10);
  }

  /* ------------------------------------------------------------
     实验二
     ------------------------------------------------------------ */
  function initExp2() {
    // 例 1：三类图形
    const paramPoints = (() => {
      const pts = [];
      for (let i = 0; i <= 900; i++) {
        const t = 2 * Math.PI * i / 900;
        pts.push({ x: Math.cos(t) * Math.sin(2 * t), y: Math.sin(t) * Math.cos(3 * t) });
      }
      return pts;
    })();
    function exp2PlotView(view) {
      const series = [];
      const common = { xLabel: 'x', yLabel: 'y', legend: true, xStep: 0.5, yStep: 0.5 };
      if (view === 'f') {
        series.push({ name: 'f(x)', type: 'line', color: '#2563eb', lineWidth: 2.2, fn: M.exp2.f1, breakOnJump: false });
        return Object.assign({}, common, { xMin: -2, xMax: 2, yMin: -1, yMax: 5, legend: false, series });
      }
      if (view === 'param') {
        series.push({ name: '参数曲线', type: 'line', color: '#e11d48', lineWidth: 2.1, points: paramPoints, closed: true, breakOnJump: false });
        return Object.assign({}, common, { xMin: -1.2, xMax: 1.2, yMin: -1.2, yMax: 1.2, equal: true, xStep: 0.4, yStep: 0.4, legend: false, series });
      }
      if (view === 'g') {
        series.push({ name: 'g(x)', type: 'line', color: '#0d9488', lineWidth: 2.2, fn: M.exp2.g1, breakOnJump: false });
        return Object.assign({}, common, { xMin: -2, xMax: 2, yMin: -1, yMax: 1, legend: false, series });
      }
      series.push({ name: 'f(x)', type: 'line', color: '#2563eb', lineWidth: 2.1, fn: M.exp2.f1, breakOnJump: false });
      series.push({ name: '参数曲线', type: 'line', color: '#e11d48', lineWidth: 2.1, points: paramPoints, closed: true, breakOnJump: false });
      series.push({ name: 'g(x)', type: 'line', color: '#0d9488', lineWidth: 2.1, fn: M.exp2.g1, breakOnJump: false });
      return Object.assign({}, common, { xMin: -2, xMax: 2, yMin: -1.2, yMax: 1.2, series });
    }
    const exp1Chart = chart('exp2Ex1Plot', exp2PlotView('all'));
    function setExp2View(view) {
      if (exp1Chart) exp1Chart.update(exp2PlotView(view));
      $$('#exp2ViewSwitch .view-btn').forEach(b => b.classList.toggle('active', b.dataset.exp2View === view));
      const note = $('exp2Ex1Note');
      if (note) {
        if (view === 'all') note.textContent = '合并图采用与原题一致的纵轴范围 [-1.2, 1.2]，便于观察曲线交会与对称性。';
        else if (view === 'param') note.textContent = '参数曲线：x = cos t sin 2t，y = sin t cos 3t，t ∈ [0, 2π]。图形关于原点中心对称。';
        else if (view === 'f') note.textContent = 'f(x) 的定义域为全体实数；曲线经过 (0,0) 与 (−1,0)。';
        else note.textContent = 'g(x) 在 x = 0 处补充定义为 0；当 x → 0 时 sin(x²)/x ∼ x → 0，因此函数连续。';
      }
    }
    $$('#exp2ViewSwitch .view-btn').forEach(btn => {
      btn.addEventListener('click', () => setExp2View(btn.dataset.exp2View));
    });

    // 例 2：y = x^p
    const pSlider = $('exp2Ex2P');
    let exp2P = 2;
    let pPlaying = false;
    const pPlayBtn = $('exp2Ex2Play');
    function pType(p) {
      if (Math.abs(p - 1) < 1e-9) return '直线';
      if (Math.abs(p - 2) < 1e-9) return '抛物线';
      if (p < 1.5) return '低次幂曲线';
      if (p < 2) return '下凸曲线';
      if (p < 2.5) return '三次趋势曲线';
      return '更高次幂曲线';
    }
    function setExp2P(p) {
      exp2P = Math.max(1, Math.min(3, p));
      if (pSlider) pSlider.value = String(exp2P);
      setText('exp2Ex2PValue', exp2P.toFixed(2));
      setText('exp2Ex2PShow', exp2P.toFixed(2));
      setText('exp2Ex2ReadP', exp2P.toFixed(3));
      setText('exp2Ex2ReadType', pType(exp2P));
      setText('exp2Ex2ReadY', fmt(Math.pow(2, exp2P), 8));
      const plot = charts.get('exp2Ex2Plot');
      if (plot) {
        plot.update({
          series: [{ type: 'line', color: '#2563eb', lineWidth: 2.3, fn: x => Math.pow(x, exp2P), breakOnJump: false }]
        });
      }
    }
    chart('exp2Ex2Plot', {
      xMin: 0, xMax: 3, yMin: 0, yMax: 10,
      xLabel: 'x', yLabel: 'y', legend: false, xStep: 0.5, yStep: 2,
      series: [{ type: 'line', color: '#2563eb', lineWidth: 2.3, fn: x => Math.pow(x, 2), breakOnJump: false }]
    });
    if (pSlider) {
      pSlider.addEventListener('input', () => {
        stopAnimation('exp2p');
        pPlaying = false;
        if (pPlayBtn) pPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放 p 的变化';
        setExp2P(Number(pSlider.value));
      });
    }
    if (pPlayBtn) {
      pPlayBtn.addEventListener('click', () => {
        if (pPlaying) {
          stopAnimation('exp2p');
          pPlaying = false;
          pPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放 p 的变化';
          return;
        }
        const start = exp2P >= 3 ? 1 : exp2P;
        pPlaying = true;
        pPlayBtn.innerHTML = '<span class="play-icon">⏸</span> 暂停';
        animate('exp2p', start, 3, 3000, (v) => setExp2P(v), () => {
          pPlaying = false;
          pPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放 p 的变化';
        });
      });
    }
    const pReset = $('exp2Ex2Reset');
    if (pReset) pReset.addEventListener('click', () => { stopAnimation('exp2p'); pPlaying = false; if (pPlayBtn) pPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放 p 的变化'; setExp2P(2); });
    $$('[data-exp2-p]').forEach(btn => btn.addEventListener('click', () => {
      stopAnimation('exp2p');
      pPlaying = false;
      if (pPlayBtn) pPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放 p 的变化';
      setExp2P(Number(btn.dataset.exp2P));
    }));
    setExp2P(2);

    // 例 3：导数与性态
    const statRoots = [-2, -0.8, 1];
    const infRoots = [(-8 - 3 * Math.sqrt(6)) / 10, (-8 + 3 * Math.sqrt(6)) / 10, 1];
    chart('exp2Ex3F', {
      xMin: -3, xMax: 3, yMin: -40, yMax: 40,
      xLabel: 'x', yLabel: 'f(x)', legend: false, xStep: 1, yStep: 10,
      series: [{ type: 'line', color: '#2563eb', lineWidth: 2.2, fn: M.exp2.f3, breakOnJump: false }],
      markers: [
        { x: -2, y: 0, color: '#d97706', label: '极大', dy: -4 },
        { x: -0.8, y: -8.39808, color: '#d97706', label: '极小', dy: -4 },
        { x: 1, y: 0, color: '#7c3aed', label: '驻点', dy: -4 },
        { x: infRoots[0], y: M.exp2.f3(infRoots[0]), color: '#7c3aed' },
        { x: infRoots[1], y: M.exp2.f3(infRoots[1]), color: '#7c3aed' }
      ]
    });
    chart('exp2Ex3Fp', {
      xMin: -3, xMax: 3, yMin: -40, yMax: 400,
      xLabel: 'x', yLabel: 'f′(x)', legend: false, xStep: 1, yStep: 50,
      series: [{ type: 'line', color: '#d97706', lineWidth: 2, fn: M.exp2.f3p, breakOnJump: false }],
      markers: statRoots.map(x => ({ x, y: 0, color: '#2563eb', radius: 3.5 }))
    });
    chart('exp2Ex3Fpp', {
      xMin: -3, xMax: 3, yMin: -330, yMax: 330,
      xLabel: 'x', yLabel: 'f″(x)', legend: false, xStep: 1, yStep: 50,
      series: [{ type: 'line', color: '#7c3aed', lineWidth: 2, fn: M.exp2.f3pp, breakOnJump: false }],
      markers: infRoots.map(x => ({ x, y: 0, color: '#2563eb', radius: 3.5 }))
    });
    (function buildEx3Tables() {
      const statBody = $('#exp2Ex3StatTable tbody');
      if (statBody) {
        let html = '';
        const labels = ['极大值点', '极小值点', '驻点（非极值）'];
        statRoots.forEach((x, i) => {
          html += `<tr><td>${fmt(x, 6)}</td><td>${fmt(M.exp2.f3(x), 8)}</td><td>${fmt(M.exp2.f3p(x), 6)}</td><td>${labels[i]}</td></tr>`;
        });
        statBody.innerHTML = html;
      }
      const infBody = $('#exp2Ex3InfTable tbody');
      if (infBody) {
        let html = '';
        infRoots.forEach(x => {
          html += `<tr><td>${fmt(x, 10)}</td><td>${fmt(M.exp2.f3pp(x), 6)}</td><td>${fmt(M.exp2.f3(x), 9)}</td><td>拐点</td></tr>`;
        });
        infBody.innerHTML = html;
      }
    })();

    // 习题 1：sin(cx)
    const cSlider = $('exp2SinC');
    let exp2C = 1;
    let cPlaying = false;
    const cPlayBtn = $('exp2SinPlay');
    function periodText(c) {
      if (c === 0) return '∞';
      const a = Math.abs(c);
      if (Math.abs(a - 1) < 1e-9) return '2π ≈ 6.283';
      if (Math.abs(a - 2) < 1e-9) return 'π ≈ 3.142';
      if (Math.abs(a - 0.5) < 1e-9) return '4π ≈ 12.566';
      return '2π/' + fmt(a, 3) + ' ≈ ' + fmt(2 * Math.PI / a, 5);
    }
    function setExp2C(c) {
      exp2C = Math.max(-3, Math.min(3, c));
      if (cSlider) cSlider.value = String(exp2C);
      setText('exp2SinCValue', exp2C.toFixed(1));
      setText('exp2SinCShow', exp2C.toFixed(1));
      setText('exp2SinReadC', exp2C.toFixed(1));
      setText('exp2SinReadT', periodText(exp2C));
      setText('exp2SinReadAmp', exp2C === 0 ? '0' : '1');
      const plot = charts.get('exp2SinPlot');
      if (plot) {
        plot.update({
          series: [{ type: 'line', color: '#2563eb', lineWidth: 2.2, fn: x => Math.sin(exp2C * x), breakOnJump: false }]
        });
      }
    }
    chart('exp2SinPlot', {
      xMin: -2 * Math.PI, xMax: 2 * Math.PI, yMin: -1.25, yMax: 1.25,
      xLabel: 'x', yLabel: 'y', legend: false, xStep: Math.PI / 2, yStep: 0.5,
      series: [{ type: 'line', color: '#2563eb', lineWidth: 2.2, fn: x => Math.sin(x), breakOnJump: false }]
    });
    if (cSlider) {
      cSlider.addEventListener('input', () => {
        stopAnimation('exp2c');
        cPlaying = false;
        if (cPlayBtn) cPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放';
        setExp2C(Number(cSlider.value));
      });
    }
    if (cPlayBtn) {
      cPlayBtn.addEventListener('click', () => {
        if (cPlaying) {
          stopAnimation('exp2c');
          cPlaying = false;
          cPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放';
          return;
        }
        const direction = exp2C >= 3 ? -1 : 1;
        cPlaying = true;
        cPlayBtn.innerHTML = '<span class="play-icon">⏸</span> 暂停';
        animate('exp2c', exp2C, direction > 0 ? 3 : -3, 5200, (v) => setExp2C(v), () => {
          cPlaying = false;
          cPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放';
        });
      });
    }
    const cReset = $('exp2SinReset');
    if (cReset) cReset.addEventListener('click', () => { stopAnimation('exp2c'); cPlaying = false; if (cPlayBtn) cPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放'; setExp2C(1); });
    $$('[data-exp2-c]').forEach(btn => btn.addEventListener('click', () => {
      stopAnimation('exp2c');
      cPlaying = false;
      if (cPlayBtn) cPlayBtn.innerHTML = '<span class="play-icon">▶</span> 播放';
      setExp2C(Number(btn.dataset.exp2C));
    }));
    setExp2C(1);

    // 习题 2：参数 c 的五种情况
    const paramState = { c: -1 };
    function paramSeries(c) {
      const series = [
        { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1.1 },
        { type: 'line', color: '#2563eb', lineWidth: 2.2, fn: x => M.exp2.h(x, c), breakOnJump: true, samples: 1000 }
      ];
      const stats = M.exp2.hStats(c);
      stats.vertical.forEach(x => series.push({ type: 'vline', x, color: '#e11d48', dash: [4, 4], lineWidth: 1.1 }));
      return series;
    }
    function paramMarkers(c) {
      const st = M.exp2.hStats(c);
      const markers = [];
      if (st.stationary !== null) {
        markers.push({ x: -1, y: st.extremum, color: '#d97706', label: st.kind === 'max' ? '极大' : '', radius: 4 });
      }
      st.points.forEach(p => markers.push({ x: p.x, y: p.y, color: '#7c3aed', radius: 3.5 }));
      return markers;
    }
    const paramChart = chart('exp2ParamPlot', {
      xMin: -5, xMax: 4, yMin: -4, yMax: 4,
      xLabel: 'x', yLabel: 'f(x)', legend: false, xStep: 1, yStep: 1,
      series: paramSeries(-1), markers: paramMarkers(-1)
    });
    function paramStatsHTML(c) {
      const st = M.exp2.hStats(c);
      const a = c - 1;
      let domain, asym, stationary, extremum, monotonic, concavity, inflection;
      if (c > 1) {
        domain = '全体实数（分母恒正）';
        asym = '水平 y = 0；无铅直渐近线';
        stationary = 'x = −1';
        extremum = '极大值 f(−1) = ' + fmt(1 / a, 8);
        monotonic = '(−∞, −1) 单调递增；(−1, +∞) 单调递减';
        const t = Math.sqrt(a / 3);
        concavity = '|x + 1| < √((c−1)/3) 时凹向下；外侧凹向上';
        inflection = '两个拐点：x = −1 ± ' + fmt(t, 6) + '，y = ' + fmt(3 / (4 * a), 8);
      } else if (c === 1) {
        domain = 'x ≠ −1';
        asym = '水平 y = 0；铅直 x = −1';
        stationary = '无';
        extremum = '无（函数在 x = −1 处无定义）';
        monotonic = '(−∞, −1) 单调递增；(−1, +∞) 单调递减';
        concavity = '两个分支均凹向上';
        inflection = '无拐点';
      } else {
        const d = Math.sqrt(1 - c);
        domain = 'x ≠ ' + fmt(-1 - d, 6) + '，x ≠ ' + fmt(-1 + d, 6);
        asym = '水平 y = 0；铅直 x = ' + fmt(-1 - d, 6) + ', ' + fmt(-1 + d, 6);
        stationary = 'x = −1';
        extremum = '极大值 f(−1) = ' + fmt(1 / a, 8);
        monotonic = '(−∞, −1−√(1−c)) 增；(−1−√(1−c), −1) 增；(−1, −1+√(1−c)) 减；(−1+√(1−c), +∞) 减';
        concavity = '两条渐近线外侧凹向上；中间区间凹向下';
        inflection = '无拐点';
      }
      const data = [
        ['定义域', domain], ['渐近线', asym], ['驻点', stationary],
        ['极值', extremum], ['单调性', monotonic], ['凹凸性', concavity],
        ['拐点', inflection]
      ];
      return data.map(item => `<div class="param-stat"><span>${item[0]}</span><b>${item[1]}</b></div>`).join('');
    }
    function paramTableHTML() {
      const rows = [
        ['−1', 'x = −1 ± √2；y = 0', 'x = −1，极大值 −1/2', '(−∞,−1−√2) ↑，(−1−√2,−1) ↑；(−1,−1+√2) ↓，(0.414,∞) ↓', '外侧凹向上，中间凹向下；无拐点'],
        ['0', 'x = −2, 0；y = 0', 'x = −1，极大值 −1', '(−∞,−2) ↑，(−2,−1) ↑；(−1,0) ↓，(0,∞) ↓', '外侧凹向上，中间凹向下；无拐点'],
        ['1', 'x = −1（二重）；y = 0', '无驻点、无有限极值', '(−∞,−1) ↑；(−1,∞) ↓', '两分支均凹向上；无拐点'],
        ['2', '无铅直渐近线；y = 0', 'x = −1，极大值 1', '(−∞,−1) ↑；(−1,∞) ↓', '凹向下 (−1−1/√3, −1+1/√3)，外侧凹向上；拐点 (−1±1/√3, 3/4)'],
        ['3', '无铅直渐近线；y = 0', 'x = −1，极大值 1/2', '(−∞,−1) ↑；(−1,∞) ↓', '凹向下 (−1−√(2/3), −1+√(2/3))，外侧凹向上；拐点 (−1±√(2/3), 3/8)']
      ];
      return rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join('');
    }
    function setParamC(c) {
      paramState.c = c;
      if (paramChart) {
        paramChart.update({
          series: paramSeries(c),
          markers: paramMarkers(c)
        });
      }
      setHTML('exp2ParamStats', paramStatsHTML(c));
      $$('#exp2ParamButtons .view-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.exp2Param) === c));
    }
    $$('#exp2ParamButtons .view-btn').forEach(btn => {
      btn.addEventListener('click', () => setParamC(Number(btn.dataset.exp2Param)));
    });
    function miniParam(id, c) {
      chart(id, {
        xMin: -5, xMax: 4, yMin: -4, yMax: 4,
        ticks: false, grid: false, legend: false,
        left: 3, right: 3, top: 3, bottom: 3,
        series: paramSeries(c),
        markers: paramMarkers(c)
      });
    }
    miniParam('exp2ParamMini-m1', -1);
    miniParam('exp2ParamMini-0', 0);
    miniParam('exp2ParamMini-1', 1);
    miniParam('exp2ParamMini-2', 2);
    miniParam('exp2ParamMini-3', 3);
    const paramBody = $('#exp2ParamTable tbody');
    if (paramBody) paramBody.innerHTML = paramTableHTML();
    setParamC(-1);
  }

  /* ------------------------------------------------------------
     实验三
     ------------------------------------------------------------ */
  function initExp3() {
    // 例 1：图形法
    const ex1Stages = [
      { a: 1, b: 2 }, { a: 1.2, b: 1.3 }, { a: 1.22, b: 1.23 },
      { a: 1.221, b: 1.222 }, { a: 1.2211, b: 1.2212 }
    ];
    const exStages = [
      { a: -1, b: 4 }, { a: -1, b: 0 }, { a: 2, b: 3 },
      { a: 2.35, b: 2.36 }, { a: 2.356, b: 2.357 }
    ];
    let graphMode = 'ex1';
    let graphStage = 0;
    function stageSet() { return graphMode === 'ex1' ? ex1Stages : exStages; }
    function stageFn() { return graphMode === 'ex1' ? M.exp3.f : M.exp3.trig; }
    function stageRoots() {
      return graphMode === 'ex1'
        ? [M.exp3.root]
        : [-Math.PI / 4, 3 * Math.PI / 4];
    }
    function drawGraphStage() {
      const stages = stageSet();
      const stage = stages[graphStage];
      const fn = stageFn();
      const roots = stageRoots();
      const plot = charts.get('exp3GraphPlot');
      if (!plot) return;
      const markers = roots.map((r, i) => ({
        x: r, y: 0, color: '#e11d48', label: roots.length > 1 ? 'x' + (i + 1) : '根', radius: 4.4, dy: -5
      })).filter(m => m.x >= stage.a && m.x <= stage.b);
      plot.update({
        xMin: stage.a, xMax: stage.b,
        yMin: undefined, yMax: undefined,
        series: [
          { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1.1 },
          { type: 'line', color: '#2563eb', lineWidth: 2.2, fn, breakOnJump: false, samples: 700 }
        ],
        markers
      });
      const fa = fn(stage.a), fb = fn(stage.b);
      const within = roots.filter(r => r > stage.a && r < stage.b).length;
      const intervalText = '[' + fmt(stage.a, 10) + ', ' + fmt(stage.b, 10) + ']';
      setText('exp3GraphStageValue', '第 ' + (graphStage + 1) + ' 层');
      setText('exp3GraphReadFa', fmt(fa, 8));
      setText('exp3GraphReadFb', fmt(fb, 8));
      setText('exp3GraphReadSign', within > 0 ? '区间内有根' : (fa * fb < 0 ? '端点异号' : '端点同号'));
      const title = $('exp3GraphTitle');
      if (title) {
        title.textContent = graphMode === 'ex1'
          ? 'f(x) 在 ' + intervalText + ' 上的图形'
          : 'y = sin x + cos x 在 ' + intervalText + ' 上';
      }
      const note = $('exp3GraphNote');
      if (note) {
        note.innerHTML = '当前区间：<b>' + intervalText + '</b>。' +
          (graphMode === 'exercise' && graphStage === 0
            ? '端点同号，但图像显示区间内有两个根。'
            : (within > 1 ? '区间内有 ' + within + ' 个根。' : '区间内有根。'));
      }
      // 放大记录表
      (function buildStageTable() {
        const tbody = $('#exp3GraphTable tbody');
        if (!tbody) return;
        let html = '';
        stages.forEach((s, i) => {
          html += `<tr><td>第 ${i + 1} 层</td><td>[${fmt(s.a, 8)}, ${fmt(s.b, 8)}]</td><td>${fmt(s.b - s.a, 4)}</td><td>${fmt(fn(s.a), 8)}</td><td>${fmt(fn(s.b), 8)}</td></tr>`;
        });
        tbody.innerHTML = html;
      })();
    }
    chart('exp3GraphPlot', {
      xMin: 1, xMax: 2, yMin: undefined, yMax: undefined,
      xLabel: 'x', yLabel: 'f(x)', legend: false,
      series: [{ type: 'line', color: '#2563eb', lineWidth: 2.2, fn: M.exp3.f, breakOnJump: false }],
      markers: [{ x: M.exp3.root, y: 0, color: '#e11d48', label: '根', radius: 4.4 }]
    });
    function setGraphStage(n) {
      graphStage = Math.max(0, Math.min(4, n));
      const slider = $('exp3GraphStage');
      if (slider) slider.value = String(graphStage);
      drawGraphStage();
    }
    const stageSlider = $('exp3GraphStage');
    if (stageSlider) stageSlider.addEventListener('input', () => setGraphStage(Number(stageSlider.value)));
    const graphNext = $('exp3GraphNext');
    if (graphNext) {
      graphNext.addEventListener('click', () => {
        if (graphStage >= 4) { toast('已经是最后一层，根被限制在小区间内'); return; }
        setGraphStage(graphStage + 1);
      });
    }
    const graphReset = $('exp3GraphReset');
    if (graphReset) graphReset.addEventListener('click', () => setGraphStage(0));
    $$('#exp3GraphModes .view-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        graphMode = btn.dataset.exp3Mode;
        $$('#exp3GraphModes .view-btn').forEach(b => b.classList.toggle('active', b === btn));
        graphStage = 0;
        setGraphStage(0);
      });
    });
    drawGraphStage();

    // 例 2：二分法
    const bisectInputs = ['exp3BisectF', 'exp3BisectA', 'exp3BisectB', 'exp3BisectTol'];
    function readBisect() {
      const fText = $(bisectInputs[0]).value.trim();
      const a = Number($(bisectInputs[1]).value);
      const b = Number($(bisectInputs[2]).value);
      const tol = Number($(bisectInputs[3]).value);
      if (!fText) throw new Error('请填写 f(x)');
      if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('区间端点必须是数字');
      if (!(b > a)) throw new Error('右端点 b 必须大于左端点 a');
      if (!Number.isFinite(tol) || tol <= 0) throw new Error('容差必须是正数');
      const fn = M.compile(fText);
      return { fn, a, b, tol, fText };
    }
    function drawBisectChart(fn, a, b, roots, text) {
      const plot = charts.get('exp3BisectPlot');
      if (!plot) return;
      plot.update({
        xMin: a, xMax: b, yMin: undefined, yMax: undefined,
        xLabel: 'x', yLabel: 'f(x)', legend: false,
        series: [
          { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1.1 },
          { type: 'line', color: '#2563eb', lineWidth: 2.2, fn, breakOnJump: true, samples: 700 }
        ],
        markers: (roots || []).map(r => ({ x: r, y: 0, color: '#e11d48', label: '根', radius: 4.2 }))
      });
      const note = $('exp3BisectChartNote');
      if (note) note.textContent = text || '红点为当前找到的根。';
    }
    function setBisectMessage(text, kind) {
      const el = $('exp3BisectMessage');
      if (!el) return;
      el.textContent = text;
      el.classList.remove('error', 'success');
      if (kind) el.classList.add(kind);
    }
    function clearBisectTable() {
      const tbody = $('#exp3BisectTable tbody');
      if (tbody) tbody.innerHTML = '';
    }
    function renderBisectRows(rows) {
      const tbody = $('#exp3BisectTable tbody');
      if (!tbody) return;
      tbody.innerHTML = rows.map(r => `<tr><td>${r.k}</td><td>${fmt(r.p, 12)}</td><td>${fmt(r.fp, 5)}</td><td>${fmt(r.width, 4)}</td></tr>`).join('');
    }
    function runBisection() {
      try {
        const { fn, a, b, tol } = readBisect();
        const res = M.bisection(fn, a, b, tol, 100);
        const cards = $('exp3BisectCards');
        if (cards) cards.innerHTML = '';
        if (!res.ok) {
          setBisectMessage(res.reason + ' 可点击“扫描区间内全部根”。', 'error');
          setText('exp3BisectRoot', '—');
          setText('exp3BisectIter', '—');
          setText('exp3BisectWidth', '—');
          clearBisectTable();
          drawBisectChart(fn, a, b, [], '端点函数值同号，图中没有标记出根；请使用扫描。');
          return;
        }
        setBisectMessage('成功：' + res.reason + '，共 ' + res.iterations + ' 次。', 'success');
        setText('exp3BisectRoot', fmt(res.root, 15));
        setText('exp3BisectIter', String(res.iterations));
        setText('exp3BisectWidth', fmt(res.width, 4));
        renderBisectRows(res.rows);
        drawBisectChart(fn, a, b, [res.root], '红点为二分法得到的近似根；区间宽度 ' + fmt(res.width, 4) + '。');
      } catch (err) {
        setBisectMessage(err.message || '输入有误', 'error');
      }
    }
    function runBisectScan() {
      try {
        const { fn, a, b } = readBisect();
        const scan = M.scanRoots(fn, a, b, 6000, 1e-11);
        const cards = $('exp3BisectCards');
        if (!scan.roots.length) {
          setBisectMessage('没有在区间内扫描到异号子区间或零点。', 'error');
          if (cards) cards.innerHTML = '';
          clearBisectTable();
          drawBisectChart(fn, a, b, [], '未扫描到根。');
          return;
        }
        setBisectMessage('扫描到 ' + scan.roots.length + ' 个根，可查看下方卡片，或点击“用此区间二分”。', 'success');
        setText('exp3BisectRoot', scan.roots.length === 1 ? fmt(scan.roots[0], 15) : '多个根');
        setText('exp3BisectIter', '—');
        setText('exp3BisectWidth', '—');
        clearBisectTable();
        if (cards) {
          cards.innerHTML = scan.roots.map((r, i) => {
            const br = scan.brackets[i] || null;
            const label = scan.roots.length > 1 ? '根 ' + (i + 1) : '根';
            const bracketText = br ? '[' + fmt(br.a, 8) + ', ' + fmt(br.b, 8) + ']' : '精确端点';
            return `<div class="root-card"><div><span>${label}</span><b>${fmt(r, 14)}</b><small>${bracketText}</small></div>${br ? `<button class="mini-btn" data-bisect-bracket="${br.a},${br.b}">二分此区间</button>` : ''}</div>`;
          }).join('');
        }
        drawBisectChart(fn, a, b, scan.roots, '红点为扫描找到的全部根。粗扫描区间可用于继续二分。');
      } catch (err) {
        setBisectMessage(err.message || '输入有误', 'error');
      }
    }
    chart('exp3BisectPlot', {
      xMin: 0, xMax: 2, yMin: undefined, yMax: undefined,
      xLabel: 'x', yLabel: 'f(x)', legend: false,
      series: [{ type: 'line', color: '#2563eb', lineWidth: 2.2, fn: M.exp3.f, breakOnJump: false }],
      markers: []
    });
    function setBisectPreset(name, run) {
      const fEl = $(bisectInputs[0]), aEl = $(bisectInputs[1]), bEl = $(bisectInputs[2]), tEl = $(bisectInputs[3]);
      if (name === 'ex2') {
        fEl.value = '4x^3-6x^2+3x-2'; aEl.value = '0'; bEl.value = '2'; tEl.value = '1e-6';
      } else if (name === 'ex1') {
        fEl.value = 'sin(x)+cos(x)'; aEl.value = '-1'; bEl.value = '4'; tEl.value = '1e-6';
      } else if (name === 'ex2ex') {
        fEl.value = 'x^2+sqrt(x)-3'; aEl.value = '1'; bEl.value = '3'; tEl.value = '1e-6';
      }
      if (run === 'scan') runBisectScan();
      else if (run !== false) runBisection();
    }
    $$('[data-bisect-preset]').forEach(btn => {
      btn.addEventListener('click', () => setBisectPreset(btn.dataset.bisectPreset, btn.dataset.bisectPreset === 'ex1' ? 'scan' : true));
    });
    const bisectRun = $('exp3BisectRun');
    if (bisectRun) bisectRun.addEventListener('click', runBisection);
    const bisectScan = $('exp3BisectScan');
    if (bisectScan) bisectScan.addEventListener('click', runBisectScan);
    const bisectCards = $('exp3BisectCards');
    if (bisectCards) {
      bisectCards.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-bisect-bracket]');
        if (!btn) return;
        const parts = btn.dataset.bisectBracket.split(',');
        $(bisectInputs[1]).value = parts[0];
        $(bisectInputs[2]).value = parts[1];
        runBisection();
      });
    }
    setBisectPreset('ex2', true);

    // 例 3：Newton 法
    const newtonInputs = ['exp3NewtonF', 'exp3NewtonDF', 'exp3NewtonA', 'exp3NewtonB', 'exp3NewtonX0', 'exp3NewtonTol'];
    function runNewton() {
      try {
        const fText = $(newtonInputs[0]).value.trim();
        const dfText = $(newtonInputs[1]).value.trim();
        if (!fText || !dfText) throw new Error('请同时填写 f(x) 与 f′(x)');
        const a = Number($(newtonInputs[2]).value);
        const b = Number($(newtonInputs[3]).value);
        const x0 = Number($(newtonInputs[4]).value);
        const tol = Number($(newtonInputs[5]).value);
        if (![a, b, x0, tol].every(Number.isFinite)) throw new Error('a、b、x0 与容差必须是数字');
        if (!(b > a)) throw new Error('右端点 b 必须大于左端点 a');
        if (!(tol > 0)) throw new Error('容差必须是正数');
        const fn = M.compile(fText), dfn = M.compile(dfText);
        const res = M.newton(fn, dfn, x0, a, b, tol, 50);
        const msg = $('exp3NewtonMessage');
        if (!res.ok) {
          if (msg) { msg.textContent = res.reason; msg.classList.add('error'); }
          setText('exp3NewtonRoot', '—');
          setText('exp3NewtonIter', '—');
          setText('exp3NewtonErr', '—');
          return;
        }
        if (msg) {
          msg.textContent = '成功：' + res.reason + '，共 ' + res.iterations + ' 次。';
          msg.classList.remove('error'); msg.classList.add('success');
        }
        setText('exp3NewtonRoot', fmt(res.root, 15));
        setText('exp3NewtonIter', String(res.iterations));
        setText('exp3NewtonErr', 'mδ = ' + fmt(res.m * tol, 4));
        const tbody = $('#exp3NewtonTable tbody');
        if (tbody) {
          tbody.innerHTML = res.rows.map(r => `<tr><td>${r.k}</td><td>${fmt(r.x, 14)}</td><td>${fmt(r.fx, 5)}</td><td>${fmt(r.step, 4)}</td></tr>`).join('');
        }
        const plot = charts.get('exp3NewtonPlot');
        if (plot) {
          plot.update({
            xMin: a, xMax: b, yMin: undefined, yMax: undefined,
            series: [
              { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1.1 },
              { type: 'line', color: '#2563eb', lineWidth: 2.2, fn, breakOnJump: false },
              { type: 'dots', color: '#d97706', radius: 2.2, points: res.rows.map(r => ({ x: r.x, y: 0 })) }
            ],
            markers: [{ x: res.root, y: 0, color: '#e11d48', label: '根', radius: 4.3 }]
          });
        }
        setText('exp3NewtonBadge', 'x₀ = ' + fmt(x0, 6));
      } catch (err) {
        const msg = $('exp3NewtonMessage');
        if (msg) {
          msg.textContent = err.message || '输入有误';
          msg.classList.remove('success'); msg.classList.add('error');
        }
      }
    }
    chart('exp3NewtonPlot', {
      xMin: 1, xMax: 2, yMin: undefined, yMax: undefined,
      xLabel: 'x', yLabel: 'y', legend: false,
      series: [
        { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1.1 },
        { type: 'line', color: '#2563eb', lineWidth: 2.2, fn: M.exp3.f, breakOnJump: false }
      ],
      markers: []
    });
    function setNewtonPreset(name, run) {
      if (name === 'ex3') {
        $(newtonInputs[0]).value = '4x^3-6x^2+3x-2';
        $(newtonInputs[1]).value = '12x^2-12x+3';
        $(newtonInputs[2]).value = '1';
        $(newtonInputs[3]).value = '2';
        $(newtonInputs[4]).value = '2';
        $(newtonInputs[5]).value = '1e-6';
      } else if (name === 'ex2') {
        $(newtonInputs[0]).value = 'x^2+sqrt(x)-3';
        $(newtonInputs[1]).value = '2x+1/(2sqrt(x))';
        $(newtonInputs[2]).value = '1';
        $(newtonInputs[3]).value = '2';
        $(newtonInputs[4]).value = '1';
        $(newtonInputs[5]).value = '1e-6';
      }
      if (run !== false) runNewton();
    }
    $$('[data-newton-preset]').forEach(btn => {
      btn.addEventListener('click', () => setNewtonPreset(btn.dataset.newtonPreset, true));
    });
    const newtonRun = $('exp3NewtonRun');
    if (newtonRun) newtonRun.addEventListener('click', runNewton);
    const newtonReset = $('exp3NewtonReset');
    if (newtonReset) newtonReset.addEventListener('click', () => setNewtonPreset('ex3', true));
    setNewtonPreset('ex3', true);

    // 习题答案图
    const bisectLeft = M.bisection(M.exp3.trig, -1, 0, 1e-6, 100);
    const bisectRight = M.bisection(M.exp3.trig, 0, 4, 1e-6, 100);
    function renderBisectAnswers() {
      const tbody = $('#exp3Ex1BisectTable tbody');
      if (tbody) {
        const rows = [
          ['左根', '[-1, 0]', bisectLeft.iterations, bisectLeft.root, bisectLeft.width],
          ['右根', '[0, 4]', bisectRight.iterations, bisectRight.root, bisectRight.width]
        ];
        tbody.innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td><td>${fmt(r[3], 12)}</td><td>${fmt(r[4], 4)}</td></tr>`).join('');
      }
    }
    chart('exp3Ex1AnswerPlot', {
      xMin: -1, xMax: 4, yMin: -1.55, yMax: 1.55,
      xLabel: 'x', yLabel: 'y', legend: false,
      series: [
        { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1.1 },
        { type: 'line', color: '#2563eb', lineWidth: 2.2, fn: M.exp3.trig, breakOnJump: false }
      ],
      markers: [
        { x: -Math.PI / 4, y: 0, color: '#e11d48', label: 'x₁', radius: 4.2 },
        { x: 3 * Math.PI / 4, y: 0, color: '#e11d48', label: 'x₂', radius: 4.2 }
      ]
    });
    const newtonEx2 = M.newton(M.exp3.h, M.exp3.hp, 1, 1, 2, 1e-6, 50);
    chart('exp3Ex2AnswerPlot', {
      xMin: 1, xMax: 2, yMin: undefined, yMax: undefined,
      xLabel: 'x', yLabel: 'f(x)', legend: false,
      series: [
        { type: 'hline', y: 0, color: '#94a3b8', dash: [5, 5], lineWidth: 1.1 },
        { type: 'line', color: '#2563eb', lineWidth: 2.2, fn: M.exp3.h, breakOnJump: false }
      ],
      markers: newtonEx2.ok ? [{ x: newtonEx2.root, y: 0, color: '#e11d48', label: '根', radius: 4.2 }] : []
    });
    function renderNewtonAnswer() {
      const tbody = $('#exp3Ex2NewtonTable tbody');
      if (tbody) {
        tbody.innerHTML = newtonEx2.rows.map(r => `<tr><td>${r.k}</td><td>${fmt(r.x, 14)}</td><td>${fmt(r.fx, 5)}</td><td>${fmt(r.step, 4)}</td></tr>`).join('');
      }
    }
    renderBisectAnswers();
    renderNewtonAnswer();

    // 打开实验并应用预设
    $$('[data-open-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.openPreset;
        if (preset === 'bisect-ex1') {
          activateTab('exp3-bisect');
          setBisectPreset('ex1', 'scan');
        } else if (preset === 'newton-ex2') {
          activateTab('exp3-newton');
          setNewtonPreset('ex2', true);
        }
      });
    });
  }

  /* ------------------------------------------------------------
     初始化
     ------------------------------------------------------------ */
  function init() {
    initNavigation();
    initTabs();
    initHero();
    initExp1();
    initExp2();
    initExp3();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        $$('.tab-panel.active').forEach(refreshPanel);
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
