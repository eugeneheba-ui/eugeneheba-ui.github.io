/* 全域微互動引擎：音效、紙花、星火、游標、磁吸、標題解碼、跑馬燈、聚光燈、3D翻轉、Dock、⌘K 指令面板 */
(function () {
  'use strict';

  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var reducedManual = false;
  var soundEnabled = false;

  function isReducedMotion() {
    return reducedManual || prefersReduced || document.documentElement.getAttribute('data-reduced-motion') === 'true';
  }
  window.isReducedMotion = isReducedMotion;

  // ---- Toast 提示 ----
  var toastEl = document.getElementById('toast');
  var toastTimer = 0;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('is-show');
    }, 2200);
  }
  window.showToast = showToast;

  // ---- 純 Web Audio 玻璃輕音效（預設關閉）----
  var audioCtx = null;
  function getAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playTone(freq, dur, gainVal, type) {
    var ctx = getAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal || 0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  window.SoundFX = {
    click: function () { playTone(560, 0.09, 0.035, 'sine'); },
    flip: function () {
      playTone(420, 0.1, 0.03, 'triangle');
      setTimeout(function () { playTone(630, 0.12, 0.028, 'sine'); }, 55);
    },
    chime: function () {
      playTone(659.25, 0.28, 0.04, 'sine');
      setTimeout(function () { playTone(880, 0.36, 0.03, 'sine'); }, 80);
    },
    pop: function () { playTone(740, 0.12, 0.04, 'triangle'); },
    celebrate: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        setTimeout(function () { playTone(f, 0.34, 0.035, 'sine'); }, i * 65);
      });
    },
    isEnabled: function () { return soundEnabled; },
    toggle: function () {
      soundEnabled = !soundEnabled;
      if (soundEnabled) playTone(660, 0.16, 0.04, 'sine');
      showToast(soundEnabled ? '已開啟微互動玻璃音效' : '已關閉微互動音效');
      return soundEnabled;
    }
  };

  // ---- 主題氛圍切換（晨霧淡紫 / 暮光薰衣草）----
  function setMood(mood) {
    var next = mood === 'twilight' ? 'twilight' : 'morning';
    document.documentElement.setAttribute('data-mood', next);
    var sw = document.getElementById('mood-switch');
    var label = document.getElementById('mood-label');
    if (sw) sw.setAttribute('aria-checked', next === 'twilight' ? 'true' : 'false');
    if (label) label.textContent = next === 'twilight' ? '暮光薰衣草' : '晨霧淡紫';
    window.dispatchEvent(new CustomEvent('moodchange', { detail: { mood: next } }));
    showToast('氛圍已切換為：' + (next === 'twilight' ? '暮光薰衣草' : '晨霧淡紫'));
    window.SoundFX.click();
  }
  window.setMood = setMood;

  function toggleMood() {
    var cur = document.documentElement.getAttribute('data-mood') || 'morning';
    setMood(cur === 'morning' ? 'twilight' : 'morning');
  }
  window.toggleMood = toggleMood;

  function toggleReducedMotion() {
    reducedManual = !reducedManual;
    document.documentElement.setAttribute('data-reduced-motion', reducedManual ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('motionchange', { detail: { reduced: isReducedMotion() } }));
    showToast(reducedManual ? '已開啟減少動態模式' : '已恢復完整動態效果');
    return reducedManual;
  }

  // ---- 1. 頂部閱讀進度條 & 導覽列陰影 ----
  var progressBar = document.getElementById('scroll-progress');
  var siteHeader = document.getElementById('site-header');
  function updateScrollUI() {
    var scrollTop = window.scrollY || document.documentElement.scrollTop;
    var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (progressBar) {
      progressBar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, scrollTop / maxScroll)) + ')';
    }
    if (siteHeader) {
      siteHeader.classList.toggle('is-scrolled', scrollTop > 20);
    }
  }
  window.addEventListener('scroll', updateScrollUI, { passive: true });
  updateScrollUI();

  // ---- 2. 區塊捲入淡入 & 導覽 active 指示 ----
  var reveals = document.querySelectorAll('.reveal');
  if (isReducedMotion() || !('IntersectionObserver' in window)) {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -24px 0px' });
    reveals.forEach(function (el) { revealIO.observe(el); });
  }

  var sections = document.querySelectorAll('main section[id]');
  var navLinks = document.querySelectorAll('.site-nav a, .floating-dock a');
  if ('IntersectionObserver' in window && sections.length) {
    var spyIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var id = '#' + entry.target.id;
          navLinks.forEach(function (a) {
            a.classList.toggle('is-current', a.getAttribute('href') === id);
          });
        }
      });
    }, { rootMargin: '-40% 0px -50% 0px' });
    sections.forEach(function (s) { spyIO.observe(s); });
  }

  // ---- 3. ClickSpark 全頁點擊星火 + Confetti 淡紫珍珠紙花 ----
  var sparkCanvas = document.getElementById('click-spark-canvas');
  var sparkCtx = sparkCanvas ? sparkCanvas.getContext('2d') : null;
  var confettiCanvas = document.getElementById('confetti-canvas');
  var confettiCtx = confettiCanvas ? confettiCanvas.getContext('2d') : null;

  var sparks = [];
  var confettis = [];
  var overlayRaf = 0;

  function resizeOverlay() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = window.innerWidth;
    var h = window.innerHeight;
    if (sparkCanvas && sparkCtx) {
      sparkCanvas.width = Math.floor(w * dpr);
      sparkCanvas.height = Math.floor(h * dpr);
      sparkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (confettiCanvas && confettiCtx) {
      confettiCanvas.width = Math.floor(w * dpr);
      confettiCanvas.height = Math.floor(h * dpr);
      confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  window.addEventListener('resize', resizeOverlay, { passive: true });
  resizeOverlay();

  function tickOverlay() {
    overlayRaf = 0;
    var w = window.innerWidth;
    var h = window.innerHeight;

    if (sparkCtx) {
      sparkCtx.clearRect(0, 0, w, h);
      for (var i = sparks.length - 1; i >= 0; i--) {
        var sp = sparks[i];
        sp.age += 16;
        var p = sp.age / sp.life;
        if (p >= 1) {
          sparks.splice(i, 1);
          continue;
        }
        var ease = 1 - Math.pow(1 - p, 3);
        var r1 = sp.radius * ease;
        var r2 = r1 + sp.len * (1 - p);
        sparkCtx.strokeStyle = sp.color;
        sparkCtx.globalAlpha = 1 - p;
        sparkCtx.lineWidth = 1.8 * (1 - p * 0.5);
        sparkCtx.lineCap = 'round';
        sparkCtx.beginPath();
        sparkCtx.moveTo(sp.x + Math.cos(sp.ang) * r1, sp.y + Math.sin(sp.ang) * r1);
        sparkCtx.lineTo(sp.x + Math.cos(sp.ang) * r2, sp.y + Math.sin(sp.ang) * r2);
        sparkCtx.stroke();
      }
      sparkCtx.globalAlpha = 1;
    }

    if (confettiCtx) {
      confettiCtx.clearRect(0, 0, w, h);
      for (var j = confettis.length - 1; j >= 0; j--) {
        var c = confettis[j];
        c.vy += 0.24;
        c.vx *= 0.99;
        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.vr;
        c.alpha -= c.decay;
        if (c.alpha <= 0 || c.y > h + 40) {
          confettis.splice(j, 1);
          continue;
        }
        confettiCtx.save();
        confettiCtx.translate(c.x, c.y);
        confettiCtx.rotate(c.rot);
        confettiCtx.scale(Math.cos(c.rot * 1.6), 1);
        confettiCtx.globalAlpha = Math.max(0, c.alpha);
        confettiCtx.fillStyle = c.color;
        if (c.shape === 'circle') {
          confettiCtx.beginPath();
          confettiCtx.arc(0, 0, c.size * 0.55, 0, Math.PI * 2);
          confettiCtx.fill();
        } else {
          confettiCtx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
        }
        confettiCtx.restore();
      }
      confettiCtx.globalAlpha = 1;
    }

    if (sparks.length || confettis.length) {
      overlayRaf = requestAnimationFrame(tickOverlay);
    }
  }

  function kickOverlay() {
    if (!overlayRaf) overlayRaf = requestAnimationFrame(tickOverlay);
  }

  function spawnSpark(x, y, count) {
    if (isReducedMotion() || !sparkCtx) return;
    var colors = ['#8e7cc3', '#b8a4ea', '#d9a7ec', '#ffffff'];
    var n = count || 8;
    for (var i = 0; i < n; i++) {
      sparks.push({
        x: x,
        y: y,
        ang: (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.3,
        radius: 26 + Math.random() * 14,
        len: 10 + Math.random() * 6,
        age: 0,
        life: 360 + Math.random() * 100,
        color: colors[i % colors.length]
      });
    }
    kickOverlay();
  }
  window.spawnSpark = spawnSpark;

  function fireConfetti(x, y, count) {
    if (!confettiCtx) return;
    var ox = typeof x === 'number' ? x : window.innerWidth * 0.5;
    var oy = typeof y === 'number' ? y : window.innerHeight * 0.35;
    var palette = ['#a996e0', '#8e7cc3', '#d9cdf6', '#f2cdf6', '#dbe6fc', '#ffffff'];
    var n = isReducedMotion() ? 18 : (count || 72);
    for (var i = 0; i < n; i++) {
      var angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
      var speed = 5 + Math.random() * 9.5;
      confettis.push({
        x: ox,
        y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        alpha: 1,
        decay: 0.008 + Math.random() * 0.008,
        color: palette[i % palette.length],
        shape: Math.random() > 0.35 ? 'rect' : 'circle'
      });
    }
    kickOverlay();
    window.SoundFX.celebrate();
  }
  window.fireConfetti = fireConfetti;

  document.addEventListener('pointerdown', function (e) {
    spawnSpark(e.clientX, e.clientY, 8);
  });

  // ---- 4. 桌機柔焦跟隨游標 ----
  var cursorEl = document.getElementById('fluid-cursor');
  var cursorLabel = cursorEl ? cursorEl.querySelector('.cursor-label') : null;
  var finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;

  if (cursorEl && finePointer) {
    var cx = -100, cy = -100, tx = -100, ty = -100;
    var curRaf = 0;

    function moveCursor() {
      curRaf = 0;
      cx += (tx - cx) * 0.22;
      cy += (ty - cy) * 0.22;
      cursorEl.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      if (Math.abs(tx - cx) > 0.4 || Math.abs(ty - cy) > 0.4) {
        curRaf = requestAnimationFrame(moveCursor);
      }
    }

    document.addEventListener('pointermove', function (e) {
      if (isReducedMotion()) {
        cursorEl.classList.remove('is-visible');
        return;
      }
      tx = e.clientX;
      ty = e.clientY;
      cursorEl.classList.add('is-visible');
      var target = e.target.closest('[data-cursor]');
      if (target) {
        var text = target.getAttribute('data-cursor');
        if (cursorLabel) cursorLabel.textContent = text;
        cursorEl.classList.add('is-active');
      } else {
        cursorEl.classList.remove('is-active');
      }
      if (!curRaf) curRaf = requestAnimationFrame(moveCursor);
    }, { passive: true });

    document.addEventListener('pointerleave', function () {
      cursorEl.classList.remove('is-visible');
    });

    window.addEventListener('scroll', function () {
      cursorEl.classList.remove('is-active');
    }, { passive: true });
  }

  // ---- 5. 磁吸按鈕與頭像 ----
  if (finePointer) {
    document.querySelectorAll('.magnetic').forEach(function (el) {
      var strength = parseFloat(el.getAttribute('data-strength')) || 0.2;
      el.addEventListener('pointermove', function (e) {
        if (isReducedMotion()) return;
        var rect = el.getBoundingClientRect();
        var dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
        var dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
        el.style.transform = 'translate3d(' + Math.max(-14, Math.min(14, dx)).toFixed(1) + 'px,' + Math.max(-14, Math.min(14, dy)).toFixed(1) + 'px,0)';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transform = 'translate3d(0,0,0)';
      });
    });
  }

  var heroAvatar = document.getElementById('hero-avatar');
  if (heroAvatar) {
    heroAvatar.addEventListener('click', function () {
      var rect = heroAvatar.getBoundingClientRect();
      spawnSpark(rect.left + rect.width / 2, rect.top + rect.height / 2, 16);
      if (window.HeroStage) window.HeroStage.pulseRipple();
      window.SoundFX.chime();
    });
  }

  // ---- 6. Hero SplitText + Hyperplexed 優雅字元解碼 ----
  var heroTitle = document.getElementById('hero-title');
  var SCRAMBLE_GLYPHS = '◇◈○●△▽✦✧';

  function scrambleText(el, targetText, durationMs) {
    if (!el || isReducedMotion()) {
      if (el) el.textContent = targetText;
      return;
    }
    var start = performance.now();
    var dur = durationMs || 620;
    clearInterval(el._scrambleTimer);
    el._scrambleTimer = setInterval(function () {
      var p = Math.min(1, (performance.now() - start) / dur);
      var revealed = Math.floor(p * targetText.length);
      var out = '';
      for (var i = 0; i < targetText.length; i++) {
        var ch = targetText[i];
        if (ch === ' ') {
          out += ' ';
        } else if (i < revealed) {
          out += ch;
        } else {
          out += SCRAMBLE_GLYPHS[Math.floor(Math.random() * SCRAMBLE_GLYPHS.length)];
        }
      }
      el.textContent = out;
      if (p >= 1) {
        clearInterval(el._scrambleTimer);
        el.textContent = targetText;
      }
    }, 42);
  }
  window.scrambleText = scrambleText;

  if (heroTitle) {
    var orig = heroTitle.getAttribute('data-text') || heroTitle.textContent.trim();
    heroTitle.innerHTML = '';
    orig.split('').forEach(function (ch, idx) {
      var span = document.createElement('span');
      span.className = 'split-char';
      span.textContent = ch;
      span.style.animationDelay = (idx * 90) + 'ms';
      heroTitle.appendChild(span);
    });

    function runTitleScramble() {
      if (isReducedMotion()) return;
      heroTitle.classList.add('is-scrambling');
      scrambleText(heroTitle, orig, 540);
      window.SoundFX.click();
    }
    heroTitle.addEventListener('pointerenter', runTitleScramble);
    heroTitle.addEventListener('click', runTitleScramble);
    heroTitle.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        runTitleScramble();
      }
    });
  }

  // ---- 7. 輪播微光小標 Word Rotate ----
  var wordRotateEl = document.getElementById('word-rotate');
  if (wordRotateEl) {
    var words = ['個人作品集', '互動實驗室', '創意原型'];
    var wIdx = 0;
    setInterval(function () {
      if (isReducedMotion() || document.hidden) return;
      wordRotateEl.classList.add('is-out');
      setTimeout(function () {
        wIdx = (wIdx + 1) % words.length;
        wordRotateEl.textContent = words[wIdx];
        wordRotateEl.classList.remove('is-out');
        wordRotateEl.classList.add('is-in-prep');
        void wordRotateEl.offsetWidth;
        wordRotateEl.classList.remove('is-in-prep');
      }, 300);
    }, 3200);
  }

  // ---- 8. Scroll-Based Velocity 互動跑馬燈 ----
  var marqueeTrack = document.getElementById('marquee-track');
  if (marqueeTrack) {
    var mx = 0;
    var lastY = window.scrollY;
    var vel = 0;
    var dir = -1;
    var mRaf = 0;

    function tickMarquee() {
      mRaf = 0;
      if (!document.hidden && !isReducedMotion()) {
        var halfW = marqueeTrack.scrollWidth / 3;
        if (halfW > 0) {
          vel *= 0.92;
          mx += (dir * (0.55 + Math.min(8, Math.abs(vel) * 0.25)));
          if (mx <= -halfW) mx += halfW;
          if (mx > 0) mx -= halfW;
          marqueeTrack.style.transform = 'translate3d(' + mx.toFixed(1) + 'px,0,0)';
        }
      }
      mRaf = requestAnimationFrame(tickMarquee);
    }

    window.addEventListener('scroll', function () {
      var y = window.scrollY;
      var dy = y - lastY;
      lastY = y;
      if (Math.abs(dy) > 0.5) {
        dir = dy > 0 ? -1 : 1;
        vel = dy;
      }
    }, { passive: true });

    mRaf = requestAnimationFrame(tickMarquee);
  }

  // ---- 9. Spotlight 聚光燈邊框滑鼠追蹤 ----
  document.querySelectorAll('.spotlight-card').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - rect.left) + 'px');
      card.style.setProperty('--my', (e.clientY - rect.top) + 'px');
    });
  });

  // ---- 10. 作品 3D 傾斜＋全像珍珠反光＋點擊翻面 ----
  document.querySelectorAll('.work-card-3d').forEach(function (card) {
    function toggleFlip() {
      var flipped = card.classList.toggle('is-flipped');
      card.setAttribute('aria-pressed', flipped ? 'true' : 'false');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      window.SoundFX.flip();
    }

    card.addEventListener('pointermove', function (e) {
      if (isReducedMotion() || card.classList.contains('is-flipped') || !finePointer) return;
      var rect = card.getBoundingClientRect();
      var px = (e.clientX - rect.left) / rect.width;
      var py = (e.clientY - rect.top) / rect.height;
      var ry = (px - 0.5) * 16;
      var rx = (0.5 - py) * 14;
      card.classList.add('is-tilting');
      card.style.setProperty('--rx', rx.toFixed(2) + 'deg');
      card.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      card.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
    });

    card.addEventListener('pointerleave', function () {
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });

    card.addEventListener('click', toggleFlip);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleFlip();
      }
    });
  });

  // ---- 11. 底部懸浮 macOS 放大 Dock ----
  var dock = document.getElementById('floating-dock');
  if (dock && finePointer) {
    var items = Array.prototype.slice.call(dock.querySelectorAll('.dock-item'));
    dock.addEventListener('pointermove', function (e) {
      if (isReducedMotion()) return;
      items.forEach(function (item) {
        var r = item.getBoundingClientRect();
        var dist = Math.abs(e.clientX - (r.left + r.width / 2));
        var scale = Math.max(0, 1 - dist / 110);
        var size = 40 + scale * 16;
        item.style.width = size.toFixed(1) + 'px';
        item.style.height = size.toFixed(1) + 'px';
        item.style.transform = 'translateY(' + (-scale * 6).toFixed(1) + 'px)';
      });
    });
    dock.addEventListener('pointerleave', function () {
      items.forEach(function (item) {
        item.style.width = '';
        item.style.height = '';
        item.style.transform = '';
      });
    });
  }

  var dockShaderBtn = document.getElementById('dock-shader-btn');
  if (dockShaderBtn) {
    dockShaderBtn.addEventListener('click', function () {
      if (window.HeroStage) window.HeroStage.cycleMode();
    });
  }

  var dockConfettiBtn = document.getElementById('dock-confetti-btn');
  if (dockConfettiBtn) {
    dockConfettiBtn.addEventListener('click', function (e) {
      var r = e.currentTarget.getBoundingClientRect();
      fireConfetti(r.left + r.width / 2, r.top, 68);
      showToast('已施放淡紫珍珠紙花！');
    });
  }

  // ---- 12. Spotlight ⌘K 指令面板 ----
  var cmdPalette = document.getElementById('cmd-palette');
  var cmdInput = document.getElementById('cmd-input');
  var cmdList = document.getElementById('cmd-list');
  var cmdOpen = false;
  var selectedIdx = 0;
  var lastFocused = null;

  function buildCommands() {
    return [
      { group: '頁面導覽', icon: '⌂', title: '回到首頁頂部', meta: 'Hero', run: function () { location.hash = '#top'; } },
      { group: '頁面導覽', icon: '○', title: '前往「關於我」', meta: '#about', run: function () { location.hash = '#about'; } },
      { group: '頁面導覽', icon: '✦', title: '前往「技能與 3D 球雲」', meta: '#skills', run: function () { location.hash = '#skills'; } },
      { group: '頁面導覽', icon: '▣', title: '前往「作品展示」', meta: '#works', run: function () { location.hash = '#works'; } },
      { group: '頁面導覽', icon: '◈', title: '前往「互動實驗室」', meta: '#lab', run: function () { location.hash = '#lab'; } },
      { group: '頁面導覽', icon: '✉', title: '前往「聯絡」', meta: '#contact', run: function () { location.hash = '#contact'; } },
      { group: '背景光影', icon: '∿', title: '切換為：絲綢光浪', meta: 'WebGL Silk', run: function () { if (window.HeroStage) window.HeroStage.setMode('silk'); location.hash = '#top'; } },
      { group: '背景光影', icon: '◉', title: '切換為：流體虹彩', meta: 'Iridescence', run: function () { if (window.HeroStage) window.HeroStage.setMode('iridescence'); location.hash = '#top'; } },
      { group: '背景光影', icon: '╱', title: '切換為：引力磁場', meta: 'Magnet Lines', run: function () { if (window.HeroStage) window.HeroStage.setMode('magnet'); location.hash = '#top'; } },
      { group: '趣味特效', icon: '✧', title: '施放淡紫珍珠紙花', meta: 'Confetti', run: function () { fireConfetti(window.innerWidth * 0.5, window.innerHeight * 0.3, 84); } },
      { group: '趣味特效', icon: '◐', title: '切換柔光氛圍（晨霧 / 暮光）', meta: document.documentElement.getAttribute('data-mood') === 'twilight' ? '目前：暮光' : '目前：晨霧', run: toggleMood },
      { group: '趣味特效', icon: '♪', title: soundEnabled ? '關閉微互動玻璃音效' : '開啟微互動玻璃音效', meta: soundEnabled ? '開啟中' : '已關閉', run: function () { window.SoundFX.toggle(); } },
      { group: '無障礙', icon: '◎', title: reducedManual ? '恢復完整動態效果' : '開啟減少動態模式', meta: reducedManual ? '已啟用' : '一般', run: toggleReducedMotion }
    ];
  }

  var filteredCommands = [];

  function renderCommands(query) {
    if (!cmdList) return;
    var q = (query || '').trim().toLowerCase();
    var all = buildCommands();
    filteredCommands = all.filter(function (c) {
      if (!q) return true;
      return (c.title + ' ' + c.meta + ' ' + c.group).toLowerCase().indexOf(q) !== -1;
    });
    selectedIdx = 0;

    if (!filteredCommands.length) {
      cmdList.innerHTML = '<div class="cmd-empty">找不到符合的指令</div>';
      return;
    }

    var html = '';
    var lastGroup = '';
    filteredCommands.forEach(function (cmd, idx) {
      if (cmd.group !== lastGroup) {
        html += '<div class="cmd-group-label">' + cmd.group + '</div>';
        lastGroup = cmd.group;
      }
      html += '<button type="button" class="cmd-option' + (idx === 0 ? ' is-selected' : '') + '" role="option" data-cmd-idx="' + idx + '">' +
        '<span class="cmd-option-left">' +
        '<span class="cmd-option-icon" aria-hidden="true">' + cmd.icon + '</span>' +
        '<span class="cmd-option-title">' + cmd.title + '</span>' +
        '</span>' +
        '<span class="cmd-option-meta">' + cmd.meta + '</span>' +
        '</button>';
    });
    cmdList.innerHTML = html;
  }

  function updateSelectedCmd() {
    if (!cmdList) return;
    cmdList.querySelectorAll('.cmd-option').forEach(function (el, i) {
      var active = i === selectedIdx;
      el.classList.toggle('is-selected', active);
      if (active) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function openCmdPalette() {
    if (!cmdPalette) return;
    lastFocused = document.activeElement;
    cmdOpen = true;
    cmdPalette.classList.add('is-open');
    cmdPalette.setAttribute('aria-hidden', 'false');
    if (cmdInput) {
      cmdInput.value = '';
      renderCommands('');
      setTimeout(function () { cmdInput.focus(); }, 30);
    }
    window.SoundFX.click();
  }

  function closeCmdPalette() {
    if (!cmdPalette || !cmdOpen) return;
    cmdOpen = false;
    cmdPalette.classList.remove('is-open');
    cmdPalette.setAttribute('aria-hidden', 'true');
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }

  ['open-cmd-btn', 'dock-cmd-btn', 'footer-cmd-btn'].forEach(function (id) {
    var btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', openCmdPalette);
  });

  if (cmdPalette) {
    cmdPalette.addEventListener('click', function (e) {
      if (e.target.closest('[data-cmd-close]') || e.target.id === 'cmd-close-btn') {
        closeCmdPalette();
        return;
      }
      var opt = e.target.closest('[data-cmd-idx]');
      if (opt) {
        var idx = parseInt(opt.getAttribute('data-cmd-idx'), 10);
        var cmd = filteredCommands[idx];
        closeCmdPalette();
        if (cmd && cmd.run) cmd.run();
      }
    });
  }

  if (cmdInput) {
    cmdInput.addEventListener('input', function () {
      renderCommands(cmdInput.value);
    });
    cmdInput.addEventListener('keydown', function (e) {
      if (!filteredCommands.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedIdx = (selectedIdx + 1) % filteredCommands.length;
        updateSelectedCmd();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedIdx = (selectedIdx - 1 + filteredCommands.length) % filteredCommands.length;
        updateSelectedCmd();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        var cmd = filteredCommands[selectedIdx];
        closeCmdPalette();
        if (cmd && cmd.run) cmd.run();
      }
    });
  }

  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdOpen) closeCmdPalette(); else openCmdPalette();
    } else if (e.key === 'Escape' && cmdOpen) {
      e.preventDefault();
      closeCmdPalette();
    }
  });
})();
