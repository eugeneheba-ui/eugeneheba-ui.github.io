/* 互動實驗室：Skills 3D 球雲 + 6 大 Bento 可玩微互動
 * 統一使用 createVisibleLoop 控管可視區域與 visibilitychange，確保零多餘 CPU 消耗。
 */
(function () {
  'use strict';

  function reduced() {
    return window.isReducedMotion ? window.isReducedMotion() : false;
  }

  function createVisibleLoop(el, drawFn, opts) {
    var visible = true;
    var raf = 0;
    var active = false;
    var alwaysRunOnce = opts && opts.alwaysRunOnce;

    function tick(ts) {
      raf = 0;
      if (!active || document.hidden) return;
      var keepGoing = drawFn(ts);
      if (keepGoing !== false && !reduced()) {
        raf = requestAnimationFrame(tick);
      }
    }

    function start() {
      if (raf || !visible || document.hidden) return;
      active = true;
      raf = requestAnimationFrame(tick);
    }

    function stop() {
      active = false;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    if ('IntersectionObserver' in window && el) {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.04 });
      io.observe(el);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });

    window.addEventListener('motionchange', function () {
      if (reduced()) {
        drawFn(performance.now());
      } else {
        start();
      }
    });

    if (alwaysRunOnce) drawFn(performance.now());
    start();

    return { kick: start, drawNow: function () { drawFn(performance.now()); } };
  }

  function setupCanvas(canvas) {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(100, Math.floor(rect.width));
    var h = Math.max(100, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  /* =====================================================
   * Skills: 3D Fibonacci 球體雲（可滑鼠/觸控拖曳旋轉）
   * ===================================================== */
  (function initSkillsCloud() {
    var canvas = document.getElementById('skills-cloud-canvas');
    var wrap = document.getElementById('skills-cloud-wrap');
    if (!canvas || !wrap) return;

    var tags = ['AI', 'UI', '3D', 'WebGL', 'Motion', 'Canvas', 'Lab', 'Flow', 'Proto', 'Design', 'Code', 'Agent'];
    var points = tags.map(function (label, i) {
      var phi = Math.acos(1 - (2 * (i + 0.5)) / tags.length);
      var theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        label: label,
        x: Math.cos(theta) * Math.sin(phi),
        y: Math.sin(theta) * Math.sin(phi),
        z: Math.cos(phi)
      };
    });

    var s = setupCanvas(canvas);
    var rotX = 0.25, rotY = 0.0;
    var velX = 0.002, velY = 0.0065;
    var dragging = false;
    var lastX = 0, lastY = 0;

    function project() {
      var radius = Math.min(s.w, s.h) * 0.36;
      var cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      var cosY = Math.cos(rotY), sinY = Math.sin(rotY);

      return points.map(function (p) {
        var x1 = p.x * cosY - p.z * sinY;
        var z1 = p.z * cosY + p.x * sinY;
        var y2 = p.y * cosX - z1 * sinX;
        var z2 = z1 * cosX + p.y * sinX;
        var depth = (z2 + 1.55) / 2.55;
        return {
          label: p.label,
          sx: s.w * 0.5 + x1 * radius,
          sy: s.h * 0.5 + y2 * radius,
          z: z2,
          scale: 0.72 + depth * 0.44,
          alpha: 0.35 + depth * 0.65
        };
      }).sort(function (a, b) { return a.z - b.z; });
    }

    function draw() {
      var ctx = s.ctx;
      ctx.clearRect(0, 0, s.w, s.h);

      if (!dragging && !reduced()) {
        rotY += velY;
        rotX += velX;
        velX *= 0.98;
        velY = velY * 0.98 + 0.0055 * 0.02;
      }

      // 輕柔外框軌道圈
      var rad = Math.min(s.w, s.h) * 0.36;
      ctx.strokeStyle = 'rgba(142, 124, 195, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(s.w * 0.5, s.h * 0.5, rad, 0, Math.PI * 2);
      ctx.stroke();

      var projected = project();
      // 柔和連線
      ctx.strokeStyle = 'rgba(167, 148, 222, 0.14)';
      ctx.lineWidth = 1;
      for (var i = 0; i < projected.length; i++) {
        for (var j = i + 1; j < projected.length; j++) {
          var dist = Math.hypot(projected[i].sx - projected[j].sx, projected[i].sy - projected[j].sy);
          if (dist < rad * 0.92 && projected[i].z > -0.2 && projected[j].z > -0.2) {
            ctx.beginPath();
            ctx.moveTo(projected[i].sx, projected[i].sy);
            ctx.lineTo(projected[j].sx, projected[j].sy);
            ctx.stroke();
          }
        }
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      projected.forEach(function (node) {
        var fontSize = Math.round(13 * node.scale);
        ctx.font = '600 ' + fontSize + 'px "Space Grotesk", "Noto Sans TC", sans-serif';
        var tw = ctx.measureText(node.label).width;
        var pw = tw + 20 * node.scale;
        var ph = 28 * node.scale;
        var x = node.sx - pw * 0.5;
        var y = node.sy - ph * 0.5;
        var r = ph * 0.5;

        ctx.save();
        ctx.globalAlpha = node.alpha;
        ctx.fillStyle = node.z > 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(239, 234, 251, 0.78)';
        ctx.strokeStyle = node.z > 0 ? 'rgba(142, 124, 195, 0.45)' : 'rgba(207, 195, 240, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, y, pw, ph, r);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = node.z > 0.25 ? '#5d4b94' : '#7a7099';
        ctx.fillText(node.label, node.sx, node.sy + 0.5);
        ctx.restore();
      });
    }

    var loop = createVisibleLoop(wrap, draw, { alwaysRunOnce: true });

    wrap.addEventListener('pointerdown', function (e) {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      wrap.setPointerCapture(e.pointerId);
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      rotY += dx * 0.009;
      rotX += dy * 0.009;
      velY = dx * 0.0025;
      velX = dy * 0.0025;
      loop.drawNow();
    });
    function endDrag() { dragging = false; }
    wrap.addEventListener('pointerup', endDrag);
    wrap.addEventListener('pointercancel', endDrag);

    window.addEventListener('resize', function () {
      s = setupCanvas(canvas);
      loop.drawNow();
    }, { passive: true });
  })();

  /* =====================================================
   * Lab 01: 流體力學粒子場
   * ===================================================== */
  (function initFluidLab() {
    var canvas = document.getElementById('lab-fluid-canvas');
    var resetBtn = document.getElementById('lab-fluid-reset');
    if (!canvas) return;

    var s = setupCanvas(canvas);
    var particles = [];
    var pointer = { x: -999, y: -999, px: -999, py: -999, down: false };
    var palette = ['#8e7cc3', '#b39be9', '#d9a7ec', '#9cb8f3', '#c8baf4'];

    function spawnAll() {
      particles = [];
      var count = s.w < 460 ? 55 : 95;
      for (var i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * s.w,
          y: Math.random() * s.h,
          vx: (Math.random() - 0.5) * 1.2,
          vy: (Math.random() - 0.5) * 1.2,
          r: 2.2 + Math.random() * 2.8,
          color: palette[i % palette.length]
        });
      }
    }
    spawnAll();

    function draw() {
      var ctx = s.ctx;
      ctx.fillStyle = 'rgba(250, 248, 255, 0.28)';
      ctx.fillRect(0, 0, s.w, s.h);

      var pvx = pointer.x > -500 ? (pointer.x - pointer.px) : 0;
      var pvy = pointer.y > -500 ? (pointer.y - pointer.py) : 0;

      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        if (pointer.x > -500) {
          var dx = p.x - pointer.x;
          var dy = p.y - pointer.y;
          var dist = Math.hypot(dx, dy);
          if (dist < 115 && dist > 1) {
            var f = (1 - dist / 115);
            // 渦流與滑動推力
            p.vx += (pvx * 0.16 - (dy / dist) * 0.35) * f;
            p.vy += (pvy * 0.16 + (dx / dist) * 0.35) * f;
          }
        }
        p.vx *= 0.965;
        p.vy *= 0.965;
        if (!reduced()) {
          p.x += p.vx + Math.sin(p.y * 0.015) * 0.18;
          p.y += p.vy + Math.cos(p.x * 0.015) * 0.18;
        }
        if (p.x < 0) { p.x = 0; p.vx *= -0.8; }
        if (p.x > s.w) { p.x = s.w; p.vx *= -0.8; }
        if (p.y < 0) { p.y = 0; p.vy *= -0.8; }
        if (p.y > s.h) { p.y = s.h; p.vy *= -0.8; }

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 輕微鄰近連線增加有機流體感
      ctx.lineWidth = 0.8;
      for (var a = 0; a < particles.length; a++) {
        for (var b = a + 1; b < particles.length; b++) {
          var d = Math.hypot(particles[a].x - particles[b].x, particles[a].y - particles[b].y);
          if (d < 64) {
            ctx.strokeStyle = 'rgba(142, 124, 195, ' + ((1 - d / 64) * 0.25).toFixed(3) + ')';
            ctx.beginPath();
            ctx.moveTo(particles[a].x, particles[a].y);
            ctx.lineTo(particles[b].x, particles[b].y);
            ctx.stroke();
          }
        }
      }

      pointer.px = pointer.x;
      pointer.py = pointer.y;
    }

    var loop = createVisibleLoop(canvas, draw, { alwaysRunOnce: true });

    canvas.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      var nx = e.clientX - r.left;
      var ny = e.clientY - r.top;
      if (pointer.x < -500) { pointer.px = nx; pointer.py = ny; }
      pointer.x = nx;
      pointer.y = ny;
      loop.kick();
    });
    canvas.addEventListener('pointerleave', function () {
      pointer.x = -999;
      pointer.y = -999;
    });
    canvas.addEventListener('pointerdown', function (e) {
      var r = canvas.getBoundingClientRect();
      var cx = e.clientX - r.left;
      var cy = e.clientY - r.top;
      particles.forEach(function (p) {
        var dx = p.x - cx;
        var dy = p.y - cy;
        var d = Math.max(12, Math.hypot(dx, dy));
        if (d < 160) {
          var push = (1 - d / 160) * 11;
          p.vx += (dx / d) * push;
          p.vy += (dy / d) * push;
        }
      });
      if (window.SoundFX) window.SoundFX.pop();
      loop.kick();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        spawnAll();
        s.ctx.clearRect(0, 0, s.w, s.h);
        if (window.SoundFX) window.SoundFX.click();
        loop.drawNow();
      });
    }

    window.addEventListener('resize', function () {
      s = setupCanvas(canvas);
      spawnAll();
      loop.drawNow();
    }, { passive: true });
  })();

  /* =====================================================
   * Lab 02: 引力磁場針陣
   * ===================================================== */
  (function initMagnetGrid() {
    var grid = document.getElementById('lab-magnet-grid');
    if (!grid) return;

    var total = 45;
    var needles = [];
    var frag = document.createDocumentFragment();
    for (var i = 0; i < total; i++) {
      var cell = document.createElement('div');
      cell.className = 'magnet-cell';
      var needle = document.createElement('span');
      needle.className = 'magnet-needle';
      cell.appendChild(needle);
      frag.appendChild(cell);
      needles.push(needle);
    }
    grid.appendChild(frag);

    var stage = grid.parentElement;
    stage.addEventListener('pointermove', function (e) {
      if (reduced()) return;
      needles.forEach(function (n) {
        var r = n.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        var cx = r.left + r.width / 2;
        var cy = r.top + r.height / 2;
        var dx = e.clientX - cx;
        var dy = e.clientY - cy;
        var ang = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
        var dist = Math.hypot(dx, dy);
        var prox = Math.max(0, 1 - dist / 180);
        n.style.setProperty('--ang', ang.toFixed(1) + 'deg');
        n.style.setProperty('--sc', (0.9 + prox * 0.45).toFixed(2));
        n.style.setProperty('--op', (0.38 + prox * 0.62).toFixed(2));
      });
    });

    stage.addEventListener('pointerleave', function () {
      needles.forEach(function (n) {
        n.style.setProperty('--ang', '-45deg');
        n.style.setProperty('--sc', '1');
        n.style.setProperty('--op', '0.55');
      });
    });
  })();

  /* =====================================================
   * Lab 03: 液態玻璃 Gooey Metaballs 指標跟隨
   * ===================================================== */
  (function initGooeyLab() {
    var stage = document.getElementById('lab-gooey');
    var ptr = document.getElementById('lab-gooey-pointer');
    if (!stage || !ptr) return;

    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var dx = (e.clientX - r.left) - r.width * 0.5;
      var dy = (e.clientY - r.top) - r.height * 0.5;
      ptr.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px,0) scale(1.06)';
    });

    stage.addEventListener('pointerleave', function () {
      ptr.style.transform = 'translate3d(0,0,0) scale(1)';
    });
  })();

  /* =====================================================
   * Lab 04: 物理重力玻璃球池 (Ballpit)
   * ===================================================== */
  (function initBallpit() {
    var canvas = document.getElementById('lab-ballpit-canvas');
    var shakeBtn = document.getElementById('lab-ballpit-shake');
    var resetBtn = document.getElementById('lab-ballpit-reset');
    var countEl = document.getElementById('lab-ballpit-count');
    if (!canvas) return;

    var MAX_BALLS = 24;
    var s = setupCanvas(canvas);
    var balls = [];
    var pointer = { x: -999, y: -999, vx: 0, vy: 0 };
    var shades = [
      ['#f7f3ff', '#b9a3eb', '#7e66bc'],
      ['#fff6fd', '#e6b8f2', '#a87bc4'],
      ['#f2f7ff', '#bfd2f8', '#7d92cf'],
      ['#ffffff', '#d4c6f5', '#8e7cc3']
    ];

    function updateCount() {
      if (countEl) countEl.textContent = String(balls.length);
    }

    function addBall(x, y, vx, vy) {
      if (balls.length >= MAX_BALLS) balls.shift();
      var r = 13 + Math.random() * 9;
      balls.push({
        x: Math.max(r + 2, Math.min(s.w - r - 2, x)),
        y: Math.max(r + 2, Math.min(s.h - r - 2, y)),
        vx: vx || (Math.random() - 0.5) * 4,
        vy: vy || (Math.random() - 0.5) * 2,
        r: r,
        shade: shades[Math.floor(Math.random() * shades.length)]
      });
      updateCount();
    }

    function seed() {
      balls = [];
      for (var i = 0; i < 12; i++) {
        addBall(40 + Math.random() * Math.max(60, s.w - 80), 20 + Math.random() * (s.h * 0.5));
      }
    }
    seed();

    function draw() {
      var ctx = s.ctx;
      ctx.clearRect(0, 0, s.w, s.h);

      var g = 0.34;
      for (var i = 0; i < balls.length; i++) {
        var b = balls[i];
        if (!reduced()) {
          b.vy += g;
          // 指標推開
          if (pointer.x > -500) {
            var dxp = b.x - pointer.x;
            var dyp = b.y - pointer.y;
            var dp = Math.hypot(dxp, dyp);
            if (dp < b.r + 36 && dp > 0.5) {
              b.vx += (dxp / dp) * 1.1 + pointer.vx * 0.14;
              b.vy += (dyp / dp) * 1.1 + pointer.vy * 0.14;
            }
          }
          b.vx *= 0.992;
          b.vy *= 0.992;
          b.x += b.vx;
          b.y += b.vy;

          if (b.x - b.r < 0) { b.x = b.r; b.vx *= -0.76; }
          if (b.x + b.r > s.w) { b.x = s.w - b.r; b.vx *= -0.76; }
          if (b.y + b.r > s.h) { b.y = s.h - b.r; b.vy *= -0.72; b.vx *= 0.96; }
          if (b.y - b.r < 0) { b.y = b.r; b.vy *= -0.72; }
        }
      }

      // 球間彈性碰撞
      if (!reduced()) {
        for (var i2 = 0; i2 < balls.length; i2++) {
          for (var j2 = i2 + 1; j2 < balls.length; j2++) {
            var a = balls[i2], c = balls[j2];
            var dx = c.x - a.x;
            var dy = c.y - a.y;
            var d = Math.hypot(dx, dy);
            var minD = a.r + c.r;
            if (d < minD && d > 0.01) {
              var nx = dx / d, ny = dy / d;
              var overlap = (minD - d) * 0.5;
              a.x -= nx * overlap; a.y -= ny * overlap;
              c.x += nx * overlap; c.y += ny * overlap;
              var dvx = c.vx - a.vx;
              var dvy = c.vy - a.vy;
              var rel = dvx * nx + dvy * ny;
              if (rel < 0) {
                var imp = -rel * 0.85;
                a.vx -= nx * imp; a.vy -= ny * imp;
                c.vx += nx * imp; c.vy += ny * imp;
              }
            }
          }
        }
      }

      // 繪製珍珠立體玻璃球
      balls.forEach(function (b) {
        var gr = ctx.createRadialGradient(b.x - b.r * 0.32, b.y - b.r * 0.34, b.r * 0.1, b.x, b.y, b.r);
        gr.addColorStop(0, b.shade[0]);
        gr.addColorStop(0.6, b.shade[1]);
        gr.addColorStop(1, b.shade[2]);
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();

        // 玻璃高光點
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.28, b.r * 0.16, -0.5, 0, Math.PI * 2);
        ctx.fill();
      });

      pointer.vx *= 0.8;
      pointer.vy *= 0.8;
    }

    var loop = createVisibleLoop(canvas, draw, { alwaysRunOnce: true });

    canvas.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      var nx = e.clientX - r.left;
      var ny = e.clientY - r.top;
      pointer.vx = pointer.x > -500 ? nx - pointer.x : 0;
      pointer.vy = pointer.y > -500 ? ny - pointer.y : 0;
      pointer.x = nx;
      pointer.y = ny;
      loop.kick();
    });
    canvas.addEventListener('pointerleave', function () {
      pointer.x = -999;
      pointer.y = -999;
    });
    canvas.addEventListener('pointerdown', function (e) {
      var r = canvas.getBoundingClientRect();
      addBall(e.clientX - r.left, e.clientY - r.top, (Math.random() - 0.5) * 4, -3);
      if (window.SoundFX) window.SoundFX.pop();
      loop.kick();
    });

    if (shakeBtn) {
      shakeBtn.addEventListener('click', function () {
        balls.forEach(function (b) {
          b.vx += (Math.random() - 0.5) * 14;
          b.vy -= 8 + Math.random() * 7;
        });
        if (window.SoundFX) window.SoundFX.chime();
        loop.kick();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        seed();
        if (window.SoundFX) window.SoundFX.click();
        loop.drawNow();
      });
    }

    window.addEventListener('resize', function () {
      s = setupCanvas(canvas);
      loop.drawNow();
    }, { passive: true });
  })();

  /* =====================================================
   * Lab 05: 彈性字浪 (VariableProximity) 與解碼輪換
   * ===================================================== */
  (function initTypoLab() {
    var stage = document.getElementById('lab-typo');
    var textEl = document.getElementById('lab-typo-text');
    var cycleBtn = document.getElementById('lab-typo-cycle');
    if (!stage || !textEl) return;

    var phrases = [
      'AI × CREATIVE LAB',
      'MOTION & PLAY',
      'SOFT LAVENDER UI',
      '鄭育承 · 實驗室'
    ];
    var pIdx = 0;
    var charSpans = [];

    function renderChars(str) {
      textEl.innerHTML = '';
      charSpans = [];
      str.split('').forEach(function (ch) {
        var sp = document.createElement('span');
        sp.className = 'typo-char';
        sp.textContent = ch === ' ' ? '\u00A0' : ch;
        textEl.appendChild(sp);
        charSpans.push(sp);
      });
    }
    renderChars(phrases[0]);

    stage.addEventListener('pointermove', function (e) {
      if (reduced()) return;
      charSpans.forEach(function (sp) {
        var r = sp.getBoundingClientRect();
        var cx = r.left + r.width / 2;
        var cy = r.top + r.height / 2;
        var dist = Math.hypot(e.clientX - cx, e.clientY - cy);
        var prox = Math.max(0, 1 - dist / 110);
        sp.style.transform = 'translateY(' + (-prox * 18).toFixed(1) + 'px) scale(' + (1 + prox * 0.42).toFixed(2) + ')';
        sp.style.color = prox > 0.25 ? '#4f3a90' : '';
        sp.style.fontWeight = prox > 0.35 ? '700' : '500';
      });
    });

    stage.addEventListener('pointerleave', function () {
      charSpans.forEach(function (sp) {
        sp.style.transform = '';
        sp.style.color = '';
        sp.style.fontWeight = '';
      });
    });

    if (cycleBtn) {
      cycleBtn.addEventListener('click', function () {
        pIdx = (pIdx + 1) % phrases.length;
        var target = phrases[pIdx];
        if (window.SoundFX) window.SoundFX.click();
        if (reduced()) {
          renderChars(target);
          return;
        }
        var glyphs = '◇◈○●△▽✦✧';
        var start = performance.now();
        var dur = 520;
        clearInterval(textEl._t);
        textEl._t = setInterval(function () {
          var p = Math.min(1, (performance.now() - start) / dur);
          var done = Math.floor(p * target.length);
          var out = '';
          for (var i = 0; i < target.length; i++) {
            out += target[i] === ' ' ? ' ' : (i < done ? target[i] : glyphs[Math.floor(Math.random() * glyphs.length)]);
          }
          renderChars(out);
          if (p >= 1) {
            clearInterval(textEl._t);
            renderChars(target);
          }
        }, 38);
      });
    }
  })();

  /* =====================================================
   * Lab 06: 物理微互動控制組（HoldButton / SquishSwitch / RipplePad）
   * ===================================================== */
  (function initMicroLab() {
    // 長按充能放紙花
    var holdBtn = document.getElementById('hold-confetti-btn');
    if (holdBtn) {
      var ring = holdBtn.querySelector('.hold-ring-progress');
      var CIRC = 276.46;
      var holding = false;
      var progress = 0;
      var holdRaf = 0;
      var holdStart = 0;
      var DURATION = 800;

      function updateRing() {
        if (ring) ring.style.strokeDashoffset = (CIRC * (1 - progress)).toFixed(2);
      }

      function step(ts) {
        if (!holding) return;
        progress = Math.min(1, (ts - holdStart) / DURATION);
        updateRing();
        if (progress >= 1) {
          holding = false;
          holdBtn.classList.remove('is-holding');
          var r = holdBtn.getBoundingClientRect();
          if (window.fireConfetti) window.fireConfetti(r.left + r.width / 2, r.top + r.height / 2, 78);
          if (window.showToast) window.showToast('充能完成！紙花已施放');
          setTimeout(function () { progress = 0; updateRing(); }, 300);
          return;
        }
        holdRaf = requestAnimationFrame(step);
      }

      function startHold(e) {
        e.preventDefault();
        if (holding) return;
        holding = true;
        holdBtn.classList.add('is-holding');
        holdStart = performance.now();
        holdRaf = requestAnimationFrame(step);
      }
      function endHold() {
        if (!holding) return;
        holding = false;
        holdBtn.classList.remove('is-holding');
        cancelAnimationFrame(holdRaf);
        progress = 0;
        updateRing();
      }

      holdBtn.addEventListener('pointerdown', startHold);
      holdBtn.addEventListener('pointerup', endHold);
      holdBtn.addEventListener('pointerleave', endHold);
      holdBtn.addEventListener('pointercancel', endHold);
      holdBtn.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          var r = holdBtn.getBoundingClientRect();
          if (window.fireConfetti) window.fireConfetti(r.left + r.width / 2, r.top + r.height / 2, 72);
        }
      });
    }

    // 果凍彈性氛圍開關
    var moodSwitch = document.getElementById('mood-switch');
    if (moodSwitch) {
      moodSwitch.addEventListener('click', function () {
        if (window.toggleMood) window.toggleMood();
      });
    }

    // 漣漪觸控板
    var pad = document.getElementById('ripple-pad');
    if (pad) {
      pad.addEventListener('pointerdown', function (e) {
        var r = pad.getBoundingClientRect();
        var x = e.clientX - r.left;
        var y = e.clientY - r.top;
        var size = Math.max(r.width, r.height) * 1.4;
        [0, 140].forEach(function (delay) {
          setTimeout(function () {
            var w = document.createElement('span');
            w.className = 'pad-wave';
            w.style.left = x + 'px';
            w.style.top = y + 'px';
            w.style.width = size + 'px';
            w.style.height = size + 'px';
            pad.appendChild(w);
            setTimeout(function () { w.remove(); }, 1050);
          }, delay);
        });
        if (window.SoundFX) window.SoundFX.chime();
      });
    }
  })();
})();
