/* Hero 互動著色器舞台：silk（絲綢光浪）、iridescence（流體虹彩）、magnet（引力磁場）
 * 內建 WebGL 失敗時的 Canvas2D 平滑降級繪製，並透過 IntersectionObserver 與 visibilitychange 節能暫停。
 */
(function () {
  'use strict';

  var canvas = document.getElementById('hero-canvas');
  var hero = document.getElementById('top');
  var switchWrap = document.getElementById('hero-mode-switch');
  if (!canvas || !hero) return;

  var MODES = ['silk', 'iridescence', 'magnet'];
  var mode = 'silk';
  var isVisible = true;
  var pageVisible = !document.hidden;
  var rafId = 0;
  var time = 0;
  var lastTs = performance.now();

  var pointer = { x: 0.5, y: 0.45, tx: 0.5, ty: 0.45 };
  var ripple = { x: 0.5, y: 0.5, t: 10.0 };

  function isReduced() {
    if (document.documentElement.getAttribute('data-reduced-motion') === 'true') return true;
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function isTwilight() {
    return document.documentElement.getAttribute('data-mood') === 'twilight';
  }

  // ---- WebGL 初始化（失敗時自動切換 Canvas2D 降級）----
  var gl = null;
  var useFallback2D = false;
  var ctx2d = null;
  var programs = {};
  var quadBuffer = null;

  var VERT_SRC = [
    'attribute vec2 a_pos;',
    'varying vec2 v_uv;',
    'void main() {',
    '  v_uv = a_pos * 0.5 + 0.5;',
    '  gl_Position = vec4(a_pos, 0.0, 1.0);',
    '}'
  ].join('\n');

  var FRAG_SILK = [
    'precision mediump float;',
    'varying vec2 v_uv;',
    'uniform float u_time;',
    'uniform vec2 u_res;',
    'uniform vec2 u_mouse;',
    'uniform vec3 u_ripple;',
    'uniform float u_mood;',
    'void main() {',
    '  vec2 uv = v_uv;',
    '  float aspect = u_res.x / max(u_res.y, 1.0);',
    '  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);',
    '  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);',
    '  float dMouse = length(p - m);',
    '  vec2 rp = (u_ripple.xy - 0.5) * vec2(aspect, 1.0);',
    '  float dRip = length(p - rp);',
    '  float waveRip = sin(dRip * 24.0 - u_ripple.z * 7.5) * exp(-dRip * 3.0) * exp(-u_ripple.z * 1.4) * 0.08;',
    '  p += normalize(p - m + 0.0001) * exp(-dMouse * 2.6) * 0.045;',
    '  float t = u_time * 0.32;',
    '  float angle = 0.42;',
    '  mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));',
    '  vec2 q = rot * (p + waveRip) * 2.8;',
    '  q.x += 0.38 * sin(q.y * 1.6 + t * 1.15);',
    '  q.y += 0.32 * cos(q.x * 1.3 - t * 0.95);',
    '  float fold1 = 0.5 + 0.5 * sin(q.x * 2.1 + q.y * 1.5 + t);',
    '  float fold2 = 0.5 + 0.5 * cos(q.x * 1.2 - q.y * 2.4 - t * 0.7);',
    '  float sheen = pow(fold1 * 0.65 + fold2 * 0.35, 1.7);',
    '  float highlight = smoothstep(0.62, 0.98, fold1 * 0.6 + fold2 * 0.5);',
    '  float spot = exp(-dMouse * 2.4) * 0.24;',
    '  vec3 baseWhite = mix(vec3(0.992, 0.988, 1.0), vec3(0.962, 0.945, 0.988), u_mood);',
    '  vec3 softLav   = mix(vec3(0.915, 0.885, 0.978), vec3(0.865, 0.822, 0.960), u_mood);',
    '  vec3 deepLav   = mix(vec3(0.790, 0.735, 0.925), vec3(0.735, 0.660, 0.895), u_mood);',
    '  vec3 blush     = vec3(0.945, 0.878, 0.965);',
    '  vec3 col = mix(baseWhite, softLav, sheen * 0.82);',
    '  col = mix(col, deepLav, smoothstep(0.45, 0.95, 1.0 - fold2) * 0.28);',
    '  col = mix(col, blush, smoothstep(0.3, 0.9, uv.x * 0.6 + fold1 * 0.4) * 0.22);',
    '  col += vec3(0.98, 0.97, 1.0) * (highlight * 0.14 + spot);',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  var FRAG_IRIDESCENCE = [
    'precision mediump float;',
    'varying vec2 v_uv;',
    'uniform float u_time;',
    'uniform vec2 u_res;',
    'uniform vec2 u_mouse;',
    'uniform vec3 u_ripple;',
    'uniform float u_mood;',
    'void main() {',
    '  float aspect = u_res.x / max(u_res.y, 1.0);',
    '  vec2 uv = (v_uv - 0.5) * vec2(aspect, 1.0);',
    '  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0);',
    '  vec2 rp = (u_ripple.xy - 0.5) * vec2(aspect, 1.0);',
    '  float dm = length(uv - m);',
    '  float dr = length(uv - rp);',
    '  float swirl = exp(-dr * 3.0) * exp(-u_ripple.z * 1.2) * sin(dr * 20.0 - u_ripple.z * 8.0) * 0.12;',
    '  vec2 p = uv * 2.1 + (m - uv) * exp(-dm * 2.8) * 0.28 + swirl;',
    '  float t = u_time * 0.36;',
    '  float d = -t * 0.35;',
    '  float a = 0.0;',
    '  for (int i = 0; i < 4; i++) {',
    '    float fi = float(i) + 1.0;',
    '    a += cos(fi - d - a * p.x * 0.55) * 0.55;',
    '    d += sin(p.y * fi * 0.8 + a + t * 0.25) * 0.48;',
    '  }',
    '  vec3 phase = vec3(cos(a * 1.6 + 0.3), cos(d * 1.5 + 1.8), cos((a + d) * 1.1 + 3.2));',
    '  vec3 pastel = 0.5 + 0.5 * phase;',
    '  vec3 pearlBase = mix(vec3(0.975, 0.968, 0.996), vec3(0.945, 0.922, 0.985), u_mood);',
    '  vec3 tint = mix(vec3(0.87, 0.82, 0.96), vec3(0.82, 0.89, 0.99), pastel.b);',
    '  tint = mix(tint, vec3(0.96, 0.84, 0.94), pastel.r * 0.55);',
    '  vec3 col = mix(pearlBase, tint, 0.52 + 0.2 * sin(a + d));',
    '  float glow = exp(-dm * 2.2) * 0.16;',
    '  col += vec3(0.99, 0.98, 1.0) * glow;',
    '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
    '}'
  ].join('\n');

  function compileShader(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(fragSrc) {
    var vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
    var fs = compileShader(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }
    return {
      prog: prog,
      pos: gl.getAttribLocation(prog, 'a_pos'),
      uTime: gl.getUniformLocation(prog, 'u_time'),
      uRes: gl.getUniformLocation(prog, 'u_res'),
      uMouse: gl.getUniformLocation(prog, 'u_mouse'),
      uRipple: gl.getUniformLocation(prog, 'u_ripple'),
      uMood: gl.getUniformLocation(prog, 'u_mood')
    };
  }

  function initWebGL() {
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false }) ||
           canvas.getContext('experimental-webgl');
      if (!gl) return false;
      programs.silk = createProgram(FRAG_SILK);
      programs.iridescence = createProgram(FRAG_IRIDESCENCE);
      if (!programs.silk || !programs.iridescence) return false;
      quadBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      return true;
    } catch (e) {
      return false;
    }
  }

  // Canvas2D 專門用於 magnet 模式與 WebGL 不可用降級
  var magnetCanvas = document.createElement('canvas');
  magnetCanvas.className = 'hero-canvas';
  magnetCanvas.setAttribute('aria-hidden', 'true');
  magnetCanvas.style.opacity = '0';
  magnetCanvas.style.transition = 'opacity 0.55s ease';
  magnetCanvas.style.pointerEvents = 'none';
  hero.insertBefore(magnetCanvas, canvas.nextSibling);
  var mCtx = magnetCanvas.getContext('2d');

  var webglReady = initWebGL();
  if (!webglReady) {
    useFallback2D = true;
    ctx2d = canvas.getContext('2d');
  }

  var width = 0;
  var height = 0;
  var dpr = 1;

  function resize() {
    var rect = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    magnetCanvas.width = Math.floor(width * dpr);
    magnetCanvas.height = Math.floor(height * dpr);

    if (gl && !useFallback2D) {
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    if (mCtx) {
      mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (ctx2d) {
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    renderFrame();
  }

  function drawFallbackSilkOrIridescence(c, isIri) {
    var twilight = isTwilight();
    var grad = c.createLinearGradient(0, 0, width, height);
    if (isIri) {
      grad.addColorStop(0, twilight ? '#f2ecfc' : '#faf8ff');
      grad.addColorStop(0.5, twilight ? '#e4daf8' : '#ede7fb');
      grad.addColorStop(1, twilight ? '#e8dcf7' : '#e8effd');
    } else {
      grad.addColorStop(0, twilight ? '#f5effc' : '#fdfcff');
      grad.addColorStop(1, twilight ? '#eae1f9' : '#f1ebfc');
    }
    c.fillStyle = grad;
    c.fillRect(0, 0, width, height);

    var orbs = [
      { x: 0.22 + Math.sin(time * 0.4) * 0.08, y: 0.28 + Math.cos(time * 0.35) * 0.07, r: 0.42, color: isIri ? 'rgba(218, 198, 250, 0.55)' : 'rgba(207, 192, 244, 0.48)' },
      { x: 0.78 + Math.cos(time * 0.33) * 0.09, y: 0.34 + Math.sin(time * 0.42) * 0.08, r: 0.4, color: isIri ? 'rgba(205, 222, 252, 0.5)' : 'rgba(232, 212, 248, 0.48)' },
      { x: pointer.x, y: pointer.y, r: 0.32, color: 'rgba(176, 154, 232, 0.28)' }
    ];

    orbs.forEach(function (o) {
      var ox = o.x * width;
      var oy = o.y * height;
      var or = o.r * Math.max(width, height) * 0.7;
      var rg = c.createRadialGradient(ox, oy, 0, ox, oy, or);
      rg.addColorStop(0, o.color);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = rg;
      c.beginPath();
      c.arc(ox, oy, or, 0, Math.PI * 2);
      c.fill();
    });
  }

  function drawMagnetField(c) {
    var twilight = isTwilight();
    var bg = c.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, twilight ? '#f5effc' : '#fcfbff');
    bg.addColorStop(1, twilight ? '#ebe2fa' : '#f4eefa');
    c.fillStyle = bg;
    c.fillRect(0, 0, width, height);

    var mx = pointer.x * width;
    var my = pointer.y * height;
    var glow = c.createRadialGradient(mx, my, 0, mx, my, Math.max(width, height) * 0.38);
    glow.addColorStop(0, 'rgba(182, 162, 238, 0.35)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, width, height);

    var spacing = width < 640 ? 44 : 56;
    var cols = Math.ceil(width / spacing) + 1;
    var rows = Math.ceil(height / spacing) + 1;
    var ox = (width - (cols - 1) * spacing) * 0.5;
    var oy = (height - (rows - 1) * spacing) * 0.5;

    c.lineCap = 'round';
    for (var r = 0; r < rows; r++) {
      for (var col = 0; col < cols; col++) {
        var px = ox + col * spacing;
        var py = oy + r * spacing;
        var dx = mx - px;
        var dy = my - py;
        var dist = Math.hypot(dx, dy);
        var rippleWave = Math.sin(dist * 0.025 - ripple.t * 7.0) * Math.exp(-ripple.t * 1.4) * Math.exp(-dist * 0.002);
        var ang = Math.atan2(dy, dx) + Math.sin(time * 0.6 + col * 0.3 + r * 0.25) * 0.25 + rippleWave * 1.2;
        var proximity = Math.max(0, 1 - dist / 340);
        var len = 10 + proximity * 14;
        var alpha = 0.16 + proximity * 0.56;

        c.strokeStyle = 'rgba(116, 94, 180, ' + alpha.toFixed(3) + ')';
        c.lineWidth = 1.2 + proximity * 1.1;
        c.beginPath();
        c.moveTo(px - Math.cos(ang) * len * 0.5, py - Math.sin(ang) * len * 0.5);
        c.lineTo(px + Math.cos(ang) * len * 0.5, py + Math.sin(ang) * len * 0.5);
        c.stroke();
      }
    }
  }

  function renderFrame() {
    if (mode === 'magnet') {
      if (mCtx) drawMagnetField(mCtx);
      return;
    }

    if (useFallback2D && ctx2d) {
      drawFallbackSilkOrIridescence(ctx2d, mode === 'iridescence');
      return;
    }

    var p = programs[mode] || programs.silk;
    if (!gl || !p) return;
    gl.useProgram(p.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.enableVertexAttribArray(p.pos);
    gl.vertexAttribPointer(p.pos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(p.uTime, time);
    gl.uniform2f(p.uRes, canvas.width, canvas.height);
    gl.uniform2f(p.uMouse, pointer.x, 1.0 - pointer.y);
    gl.uniform3f(p.uRipple, ripple.x, 1.0 - ripple.y, ripple.t);
    gl.uniform1f(p.uMood, isTwilight() ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function tick(ts) {
    rafId = 0;
    if (!isVisible || !pageVisible) return;
    var dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;

    if (!isReduced()) {
      time += dt;
      ripple.t += dt;
    }
    pointer.x += (pointer.tx - pointer.x) * 0.09;
    pointer.y += (pointer.ty - pointer.y) * 0.09;

    renderFrame();
    if (!isReduced() || Math.abs(pointer.tx - pointer.x) > 0.002 || Math.abs(pointer.ty - pointer.y) > 0.002) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function start() {
    if (rafId || !isVisible || !pageVisible) return;
    lastTs = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function syncSwitchUI(nextMode) {
    if (!switchWrap) return;
    var buttons = switchWrap.querySelectorAll('[data-hero-mode]');
    var pill = switchWrap.querySelector('.shader-switch-pill');
    var idx = MODES.indexOf(nextMode);
    if (idx < 0) idx = 0;
    buttons.forEach(function (btn, i) {
      var active = i === idx;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (pill) {
      pill.style.transform = 'translateX(' + (idx * 100) + '%)';
    }
  }

  function setMode(nextMode, silent) {
    if (MODES.indexOf(nextMode) === -1) return;
    mode = nextMode;
    magnetCanvas.style.opacity = mode === 'magnet' ? '1' : '0';
    canvas.style.opacity = mode === 'magnet' ? '0' : '1';
    canvas.style.transition = 'opacity 0.55s ease';
    syncSwitchUI(mode);
    renderFrame();
    start();

    var labels = { silk: '絲綢光浪', iridescence: '流體虹彩', magnet: '引力磁場' };
    if (!silent && window.showToast) {
      window.showToast('背景光影：' + labels[mode]);
    }
    if (!silent && window.SoundFX) {
      window.SoundFX.click();
    }
  }

  function cycleMode() {
    var idx = (MODES.indexOf(mode) + 1) % MODES.length;
    setMode(MODES[idx], false);
  }

  // 事件綁定
  if (switchWrap) {
    switchWrap.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-hero-mode]');
      if (!btn) return;
      setMode(btn.getAttribute('data-hero-mode'), false);
    });
  }

  hero.addEventListener('pointermove', function (e) {
    var rect = hero.getBoundingClientRect();
    pointer.tx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(rect.width, 1)));
    pointer.ty = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(rect.height, 1)));
    start();
  });

  hero.addEventListener('pointerdown', function (e) {
    if (e.target.closest('a, button')) return;
    var rect = hero.getBoundingClientRect();
    ripple.x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    ripple.y = (e.clientY - rect.top) / Math.max(rect.height, 1);
    ripple.t = 0;
    start();
  });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      isVisible = entries[0].isIntersecting;
      if (isVisible) start();
    }, { threshold: 0.02 });
    io.observe(hero);
  }

  document.addEventListener('visibilitychange', function () {
    pageVisible = !document.hidden;
    if (pageVisible) start();
  });

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('moodchange', renderFrame);
  window.addEventListener('motionchange', function () {
    renderFrame();
    start();
  });

  window.HeroStage = {
    setMode: setMode,
    cycleMode: cycleMode,
    getMode: function () { return mode; },
    pulseRipple: function () {
      ripple.x = 0.5;
      ripple.y = 0.42;
      ripple.t = 0;
      start();
    }
  };

  resize();
  syncSwitchUI(mode);
  start();
})();
