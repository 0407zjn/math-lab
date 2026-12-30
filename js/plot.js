/* ============================================================
   数学实验平台 · Canvas 绘图引擎
   无第三方依赖；支持函数曲线、参数曲线、散点、多边形、
   参考线、图例、自适应坐标轴与高清屏。
   ============================================================ */
(function (global) {
  'use strict';

  const T = {
    text: '#334155',
    muted: '#64748b',
    grid: '#e8eef7',
    gridStrong: '#d7e2f0',
    axis: '#94a3b8',
    frame: '#d8e2ee',
    bg: '#ffffff',
    blue: '#2563eb',
    cyan: '#0891b2',
    teal: '#0d9488',
    amber: '#d97706',
    rose: '#e11d48',
    violet: '#7c3aed',
    green: '#16a34a',
    slate: '#475569'
  };

  function niceStep(span, target) {
    if (!Number.isFinite(span) || span <= 0) return 1;
    const rough = span / (target || 6);
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const norm = rough / mag;
    let f;
    if (norm <= 1) f = 1;
    else if (norm <= 2) f = 2;
    else if (norm <= 2.5) f = 2.5;
    else if (norm <= 5) f = 5;
    else f = 10;
    return f * mag;
  }

  function tickDecimals(step) {
    if (!Number.isFinite(step) || step === 0) return 0;
    return Math.max(0, Math.min(10, -Math.floor(Math.log10(Math.abs(step)))));
  }

  function formatTick(v, step) {
    if (Math.abs(v) < 1e-12) return '0';
    if (Math.abs(v) >= 1e6 || Math.abs(v) < 1e-4) {
      return v.toExponential(1).replace('e+', 'e').replace('e-', 'e−');
    }
    const d = tickDecimals(step);
    let s = v.toFixed(Math.min(10, d));
    return s.replace('-', '−');
  }

  class MathPlot {
    constructor(canvas, config) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.config = config || {};
      // 用 HTML 中的 height 属性固定显示高度，避免绘图时改变位图尺寸造成反复缩放。
      this.baseHeight = parseFloat(canvas.getAttribute('height')) || 300;
      canvas.style.height = this.baseHeight + 'px';
      this._onResize = () => this.draw();
      window.addEventListener('resize', this._onResize);
      if (window.ResizeObserver) {
        this._ro = new ResizeObserver(() => {
          if (this.canvas.offsetParent !== null) this.draw();
        });
        this._ro.observe(this.canvas);
      }
    }

    update(config) {
      this.config = Object.assign({}, this.config, config || {});
      this.draw();
    }

    destroy() {
      window.removeEventListener('resize', this._onResize);
      if (this._ro) this._ro.disconnect();
    }

    _normalizeSeries() {
      const cfg = this.config;
      return (cfg.series || []).map((s, idx) => {
        const out = Object.assign({
          id: 's' + idx,
          color: T.blue,
          lineWidth: 2.2,
          type: 'line',
          opacity: 1,
          breakOnJump: true,
          samples: 520
        }, s);
        if (out.type === 'hline' || out.type === 'vline') return out;
        if (!out.points && typeof out.fn === 'function') {
          const pts = [];
          const xa = Number.isFinite(out.xMin) ? out.xMin : cfg.xMin;
          const xb = Number.isFinite(out.xMax) ? out.xMax : cfg.xMax;
          const n = out.samples;
          for (let i = 0; i <= n; i++) {
            const x = xa + (xb - xa) * i / n;
            let y;
            try { y = out.fn(x); } catch (e) { y = NaN; }
            pts.push({ x, y });
          }
          out.points = pts;
        }
        out.points = (out.points || []).map(p => {
          if (Array.isArray(p)) return { x: p[0], y: p[1] };
          return p;
        });
        return out;
      });
    }

    _ranges(series) {
      const cfg = this.config;
      let xMin = Number.isFinite(cfg.xMin) ? cfg.xMin : Infinity;
      let xMax = Number.isFinite(cfg.xMax) ? cfg.xMax : -Infinity;
      let yMin = Number.isFinite(cfg.yMin) ? cfg.yMin : Infinity;
      let yMax = Number.isFinite(cfg.yMax) ? cfg.yMax : -Infinity;

      if (!Number.isFinite(cfg.xMin) || !Number.isFinite(cfg.xMax)) {
        series.forEach(s => {
          if (s.type === 'vline' || s.type === 'hline') return;
          (s.points || []).forEach(p => {
            if (Number.isFinite(p.x)) {
              xMin = Math.min(xMin, p.x);
              xMax = Math.max(xMax, p.x);
            }
          });
        });
      }
      if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
        series.forEach(s => {
          if (s.type === 'vline') return;
          if (s.type === 'hline') {
            yMin = Math.min(yMin, s.y);
            yMax = Math.max(yMax, s.y);
            return;
          }
          (s.points || []).forEach(p => {
            if (Number.isFinite(p.y)) {
              const lim = (yMin === Infinity ? 1e9 : 1);
              // 对极端值做截断，防止单个渐近点把纵轴撑到无穷。
              if (Math.abs(p.y) < 1e6) {
                yMin = Math.min(yMin, p.y);
                yMax = Math.max(yMax, p.y);
              }
            }
          });
        });
      }
      if (!Number.isFinite(xMin) || !Number.isFinite(xMax)) { xMin = 0; xMax = 1; }
      if (xMax === xMin) { xMax = xMin + 1; }
      if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
        yMin = Math.min(0, yMin === Infinity ? 0 : yMin);
        yMax = Math.max(1, yMax === -Infinity ? 1 : yMax);
      }
      if (yMax === yMin) { yMax = yMin + 1; }
      if (Number.isFinite(cfg.yMin) && !Number.isFinite(cfg.yMax)) {
        yMax = yMin + (xMax - xMin);
      }
      if (!Number.isFinite(cfg.yMin) && Number.isFinite(cfg.yMax)) {
        yMin = yMax - (xMax - xMin);
      }
      // 自动纵轴留白（仅当配置没有明确指定时）
      const autoY = !Number.isFinite(cfg.yMin) && !Number.isFinite(cfg.yMax);
      if (autoY) {
        const span = yMax - yMin;
        yMin -= span * 0.10;
        yMax += span * 0.10;
      }
      return { xMin, xMax, yMin, yMax };
    }

    _layout(w, h) {
      const cfg = this.config;
      const top = Number.isFinite(cfg.top) ? cfg.top : 18;
      const bottom = Number.isFinite(cfg.bottom) ? cfg.bottom : 38;
      const left = Number.isFinite(cfg.left) ? cfg.left : 58;
      const right = Number.isFinite(cfg.right) ? cfg.right : 18;
      return {
        left, right, top, bottom,
        pw: Math.max(10, w - left - right),
        ph: Math.max(10, h - top - bottom)
      };
    }

    draw() {
      const canvas = this.canvas;
      const ctx = this.ctx;
      if (!canvas || !ctx) return;
      const rect = canvas.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w < 40 || h < 40) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = this.config.background || T.bg;
      ctx.fillRect(0, 0, w, h);

      const cfg = this.config;
      const series = this._normalizeSeries();
      let { xMin, xMax, yMin, yMax } = this._ranges(series);
      const lay = this._layout(w, h);
      const pw = lay.pw, ph = lay.ph;
      const box = { x: lay.left, y: lay.top, w: pw, h: ph };

      if (cfg.equal) {
        const dataRatio = (xMax - xMin) / (yMax - yMin);
        const boxRatio = pw / ph;
        if (dataRatio > boxRatio) {
          const ny = (xMax - xMin) / boxRatio;
          const cy = (yMin + yMax) / 2;
          yMin = cy - ny / 2; yMax = cy + ny / 2;
        } else {
          const nx = (yMax - yMin) * boxRatio;
          const cx = (xMin + xMax) / 2;
          xMin = cx - nx / 2; xMax = cx + nx / 2;
        }
      }

      const X = x => box.x + (x - xMin) / (xMax - xMin) * box.w;
      const Y = y => box.y + box.h - (y - yMin) / (yMax - yMin) * box.h;

      // 网格
      const xStep = Number.isFinite(cfg.xStep) ? cfg.xStep : niceStep(xMax - xMin, 7);
      const yStep = Number.isFinite(cfg.yStep) ? cfg.yStep : niceStep(yMax - yMin, 6);
      const xStart = Math.ceil((xMin - 1e-12) / xStep) * xStep;
      const yStart = Math.ceil((yMin - 1e-12) / yStep) * yStep;

      if (cfg.grid !== false) {
        ctx.save();
        ctx.lineWidth = 1;
        ctx.strokeStyle = T.grid;
        for (let x = xStart; x <= xMax + xStep * 1e-6; x += xStep) {
          const sx = X(x);
          ctx.beginPath();
          ctx.moveTo(Math.round(sx) + 0.5, box.y);
          ctx.lineTo(Math.round(sx) + 0.5, box.y + box.h);
          ctx.stroke();
        }
        for (let y = yStart; y <= yMax + yStep * 1e-6; y += yStep) {
          const sy = Y(y);
          ctx.beginPath();
          ctx.moveTo(box.x, Math.round(sy) + 0.5);
          ctx.lineTo(box.x + box.w, Math.round(sy) + 0.5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 零轴或边框
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = T.frame;
      ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
      if (yMin < 0 && yMax > 0) {
        ctx.strokeStyle = T.axis;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(box.x, Math.round(Y(0)) + 0.5);
        ctx.lineTo(box.x + box.w, Math.round(Y(0)) + 0.5);
        ctx.stroke();
      }
      if (xMin < 0 && xMax > 0) {
        ctx.strokeStyle = T.axis;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(Math.round(X(0)) + 0.5, box.y);
        ctx.lineTo(Math.round(X(0)) + 0.5, box.y + box.h);
        ctx.stroke();
      }

      // 刻度标签
      if (cfg.ticks !== false) {
        ctx.fillStyle = T.muted;
        ctx.font = '11.5px "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (let x = xStart; x <= xMax + xStep * 1e-6; x += xStep) {
          if (Math.abs(x) < xStep * 1e-8) x = 0;
          const sx = X(x);
          const label = formatTick(x, xStep);
          if (sx - box.x < 24) {
            ctx.textAlign = 'left';
            ctx.fillText(label, box.x, box.y + box.h + 8);
          } else if (box.x + box.w - sx < 24) {
            ctx.textAlign = 'right';
            ctx.fillText(label, box.x + box.w, box.y + box.h + 8);
          } else {
            ctx.textAlign = 'center';
            ctx.fillText(label, sx, box.y + box.h + 8);
          }
        }
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (let y = yStart; y <= yMax + yStep * 1e-6; y += yStep) {
          if (Math.abs(y) < yStep * 1e-8) y = 0;
          ctx.fillText(formatTick(y, yStep), box.x - 8, Y(y));
        }
      }

      // 轴标题
      if (cfg.ticks !== false && cfg.xLabel) {
        ctx.fillStyle = T.slate;
        ctx.font = '12px "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(cfg.xLabel, box.x + box.w / 2, h - 1);
      }
      if (cfg.ticks !== false && cfg.yLabel) {
        ctx.save();
        ctx.translate(13, box.y + box.h / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = T.slate;
        ctx.font = '12px "Microsoft YaHei", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(cfg.yLabel, 0, 0);
        ctx.restore();
      }

      // 画布裁剪
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.clip();

      // 参考线
      series.forEach(s => {
        if (s.type === 'hline' && Number.isFinite(s.y) && s.y >= yMin && s.y <= yMax) {
          ctx.save();
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.lineWidth || 1.2;
          ctx.setLineDash(s.dash || [5, 5]);
          ctx.beginPath();
          ctx.moveTo(box.x, Y(s.y));
          ctx.lineTo(box.x + box.w, Y(s.y));
          ctx.stroke();
          ctx.restore();
        }
        if (s.type === 'vline' && Number.isFinite(s.x) && s.x >= xMin && s.x <= xMax) {
          ctx.save();
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.lineWidth || 1.2;
          ctx.setLineDash(s.dash || [5, 5]);
          ctx.beginPath();
          ctx.moveTo(X(s.x), box.y);
          ctx.lineTo(X(s.x), box.y + box.h);
          ctx.stroke();
          ctx.restore();
        }
      });

      // 数据系列
      const spanY = yMax - yMin;
      series.forEach(s => {
        if (s.type === 'hline' || s.type === 'vline') return;
        const pts = (s.points || []).filter(p => Number.isFinite(p.x));
        if (!pts.length) return;

        if (s.type === 'scatter' || s.type === 'dots') {
          ctx.save();
          ctx.globalAlpha = s.opacity;
          ctx.fillStyle = s.color;
          pts.forEach(p => {
            if (!Number.isFinite(p.y)) return;
            const sx = X(p.x), sy = Y(p.y);
            ctx.beginPath();
            ctx.arc(sx, sy, s.radius || 3.2, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
          if (s.labels) {
            ctx.save();
            ctx.fillStyle = s.color;
            ctx.font = '11px "Microsoft YaHei", sans-serif';
            ctx.textAlign = 'center';
            pts.forEach((p, i) => {
              if (!Number.isFinite(p.y)) return;
              const label = Array.isArray(s.labels) ? s.labels[i] : (p.label || s.labels);
              if (label) ctx.fillText(label, X(p.x), Y(p.y) - 8);
            });
            ctx.restore();
          }
          return;
        }

        const draw = () => {
          ctx.save();
          ctx.globalAlpha = s.opacity;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.lineWidth;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.setLineDash(s.dash || []);
          if (s.fill) {
            ctx.beginPath();
            let started = false;
            pts.forEach(p => {
              if (!Number.isFinite(p.y)) { started = false; return; }
              if (!started) { ctx.moveTo(X(p.x), Y(p.y)); started = true; }
              else ctx.lineTo(X(p.x), Y(p.y));
            });
            if (s.closed) ctx.closePath();
            ctx.fillStyle = s.fill;
            ctx.fill();
          }
          ctx.beginPath();
          let started = false;
          let prev = null;
          pts.forEach(p => {
            if (!Number.isFinite(p.y)) { started = false; prev = null; return; }
            if (!started) {
              ctx.moveTo(X(p.x), Y(p.y));
              started = true;
            } else {
              let jump = false;
              if (s.breakOnJump && prev && Number.isFinite(prev.y)) {
                const dy = Math.abs(p.y - prev.y);
                if (dy > spanY * 0.8) jump = true;
              }
              if (jump) ctx.moveTo(X(p.x), Y(p.y));
              else ctx.lineTo(X(p.x), Y(p.y));
            }
            prev = p;
          });
          if (s.closed && started) ctx.closePath();
          ctx.stroke();
          ctx.restore();
        };
        draw();

        if (s.type === 'points' || s.showPoints) {
          ctx.save();
          ctx.fillStyle = s.color;
          pts.forEach(p => {
            if (!Number.isFinite(p.y)) return;
            ctx.beginPath();
            ctx.arc(X(p.x), Y(p.y), s.radius || 2.8, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        }
      });

      // 特殊标记点（在裁剪区内）
      (cfg.markers || []).forEach(m => {
        if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
        if (m.x < xMin || m.x > xMax || m.y < yMin || m.y > yMax) return;
        const sx = X(m.x), sy = Y(m.y);
        ctx.save();
        ctx.fillStyle = m.color || T.amber;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(sx, sy, m.radius || 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (m.label) {
          ctx.fillStyle = m.color || T.amber;
          ctx.font = '11.5px "Microsoft YaHei", sans-serif';
          ctx.textAlign = m.align || 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(m.label, sx + (m.dx || 0), sy - 7 + (m.dy || 0));
        }
        ctx.restore();
      });

      ctx.restore();

      // 图例
      if (cfg.legend !== false) {
        const items = series.filter(s => s.name);
        if (items.length) {
          ctx.save();
          ctx.font = '11.5px "Microsoft YaHei", sans-serif';
          const padding = 9;
          const lineH = 19;
          let maxW = 0;
          items.forEach(s => { maxW = Math.max(maxW, ctx.measureText(s.name).width); });
          const lw = Math.min(box.w - 16, maxW + 42);
          const lh = items.length * lineH + padding * 2;
          const lx = box.x + box.w - lw - 8;
          const ly = box.y + 8;
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1;
          roundRect(ctx, lx, ly, lw, lh, 8);
          ctx.fill();
          ctx.stroke();
          items.forEach((s, i) => {
            const yy = ly + padding + i * lineH + 7;
            ctx.strokeStyle = s.color;
            ctx.lineWidth = s.type === 'hline' || s.type === 'vline' ? 1.3 : Math.min(3, s.lineWidth || 2);
            ctx.setLineDash(s.dash || []);
            ctx.beginPath();
            ctx.moveTo(lx + 9, yy);
            ctx.lineTo(lx + 30, yy);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = T.text;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(s.name, lx + 36, yy + 0.5);
          });
          ctx.restore();
        }
      }

      // 画布标题
      if (cfg.title) {
        ctx.save();
        ctx.fillStyle = T.text;
        ctx.font = '600 13px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(cfg.title, box.x, 1);
        ctx.restore();
      }
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  global.MathPlot = MathPlot;
  global.PlotTheme = T;
  global.PlotUtil = { niceStep, tickDecimals, formatTick };
})(typeof window !== 'undefined' ? window : globalThis);
