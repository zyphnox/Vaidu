/* ==========================================================================
   Vaidu's 18th Birthday Experience — Interactive Script & Audio Engine
   ========================================================================== */

(() => {
  'use strict';

  /* -------------------- DOM REFERENCES -------------------- */
  const starryBackdrop = document.getElementById('starry-backdrop');
  const starfieldCanvas = document.getElementById('starfield-canvas');
  const confettiCanvas = document.getElementById('confetti-canvas');
  const audioToggleBtn = document.getElementById('audio-toggle');

  const scenes = {
    bow: document.getElementById('scene-bow'),
    banner: document.getElementById('scene-banner'),
    tree: document.getElementById('scene-tree'),
    cake: document.getElementById('scene-cake'),
    balloons: document.getElementById('scene-balloons'),
    memories: document.getElementById('scene-memories'),
    letter: document.getElementById('scene-letter'),
    kittens: document.getElementById('scene-kittens'),
    finale: document.getElementById('scene-finale'),
  };

  let currentScene = 'bow';
  let sceneTimers = [];

  function clearSceneTimers() {
    sceneTimers.forEach((id) => clearTimeout(id));
    sceneTimers = [];
  }

  function addSceneTimer(fn, delay) {
    const id = setTimeout(fn, delay);
    sceneTimers.push(id);
    return id;
  }

  /* -------------------- MUSIC & SFX ENGINE -------------------- */
  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this.started = false;
      this.mode = 'idle'; // 'main' | 'birthday' | 'idle'
      this.loopTimer = null;
      this.introPlayed = false;

      this.bgIntro = new Audio('assets/bg-intro.wav');
      this.bgLoop = new Audio('assets/bg-music.wav');
      this.kittensTrack = new Audio('assets/kittens-song.wav');

      this.bgLoop.loop = true;
      [this.bgIntro, this.bgLoop, this.kittensTrack].forEach((a) => {
        a.preload = 'auto';
        a.volume = 0.85;
      });

      this.bgIntro.addEventListener('ended', () => {
        this.introPlayed = true;
        if (this.mode === 'main') {
          this.bgLoop.currentTime = 0;
          this.bgLoop.play().catch(() => {});
        }
      });

      this._onBirthdayDone = null;
      this.kittensTrack.addEventListener('ended', () => {
        if (this.mode === 'birthday' && this._onBirthdayDone) {
          const cb = this._onBirthdayDone;
          this._onBirthdayDone = null;
          cb();
        }
      });
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.45;
      this.master.connect(this.ctx.destination);
      this.started = true;
    }

    setMuted(muted) {
      this.muted = muted;
      [this.bgIntro, this.bgLoop, this.kittensTrack].forEach((a) => {
        a.muted = muted;
      });
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.05);
      }
      audioToggleBtn.classList.toggle('muted', muted);
      audioToggleBtn.title = muted ? 'Unmute audio' : 'Mute system audio';
    }

    toggleMute() {
      this.init();
      this.setMuted(!this.muted);
    }

    startMainMusic(restartIntro = false) {
      this.init();
      if (restartIntro) this.introPlayed = false;
      if (this.mode === 'main' && !restartIntro) return;
      this.stopMusicLoop();
      this.mode = 'main';

      if (!this.introPlayed) {
        this.bgIntro.currentTime = 0;
        this.bgIntro.play().catch(() => {});
      } else {
        this.bgLoop.play().catch(() => {});
      }
    }

    playHappyBirthdaySong(onComplete) {
      this.init();
      this.stopMusicLoop();
      this.mode = 'birthday';
      this._onBirthdayDone = onComplete || null;

      this.kittensTrack.currentTime = 0;
      this.kittensTrack.play().catch(() => {
        this.loopTimer = setTimeout(() => {
          if (this.mode === 'birthday' && onComplete) onComplete();
        }, 11600);
      });
    }

    stopMusicLoop() {
      if (this.loopTimer) {
        clearInterval(this.loopTimer);
        clearTimeout(this.loopTimer);
        this.loopTimer = null;
      }
      this._onBirthdayDone = null;
      this.bgIntro.pause();
      this.bgLoop.pause();
      this.kittensTrack.pause();
    }

    _playTone(freq, type, startTime, duration, peakGain) {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    _playSoftHat(startTime, peakGain) {
      if (!this.ctx || !this.master) return;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.04);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 6000;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(peakGain, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.04);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      noise.start(startTime);
    }

    playBowRelease() {
      this.init();
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(520, t + 0.14);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.26);
    }

    playHeartHit() {
      this.init();
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._playTone(f, 'sine', t + i * 0.05, 0.7, 0.13);
      });
    }

    playCakeLayer() {
      this.init();
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.11);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.15);
    }

    playCandleLight() {
      this.init();
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
        this._playTone(f, 'sine', t + i * 0.06, 0.75, 0.12);
      });
    }

    playPop() {
      this.init();
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.08);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.1);
    }

    playEnvelopeOpen() {
      this.init();
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      [440, 554.37, 659.25].forEach((f, i) => {
        this._playTone(f, 'triangle', t + i * 0.07, 0.45, 0.1);
      });
    }

    playKnock() {
      this.init();
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.exponentialRampToValueAtTime(68, t + 0.07);
      g.gain.setValueAtTime(0.4, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.1);
    }

    playDoorChime() {
      this.init();
      if (!this.ctx || !this.master) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this._playTone(f, 'triangle', t + i * 0.06, 0.5, 0.11);
      });
    }
  }

  const audio = new AudioEngine();
  audioToggleBtn.addEventListener('click', () => audio.toggleMute());

  /* -------------------- STARFIELD BACKDROP -------------------- */
  const starCtx = starfieldCanvas.getContext('2d');
  let stars = [];

  function resizeStarfield() {
    starfieldCanvas.width = window.innerWidth;
    starfieldCanvas.height = window.innerHeight;
    const count = Math.min(130, Math.floor((window.innerWidth * window.innerHeight) / 9000));
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * starfieldCanvas.width,
      y: Math.random() * starfieldCanvas.height,
      r: Math.random() * 1.6 + 0.5,
      isSparkle: Math.random() < 0.14,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.025 + 0.01,
      driftY: -(Math.random() * 0.15 + 0.04),
      gold: Math.random() < 0.45,
    }));
  }

  function animateStarfield() {
    if (starryBackdrop.classList.contains('visible')) {
      starCtx.clearRect(0, 0, starfieldCanvas.width, starfieldCanvas.height);
      for (const s of stars) {
        s.phase += s.speed;
        s.y += s.driftY;
        if (s.y < -10) {
          s.y = starfieldCanvas.height + 10;
          s.x = Math.random() * starfieldCanvas.width;
        }
        const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase));
        starCtx.fillStyle = s.gold
          ? `rgba(255, 212, 130, ${alpha})`
          : `rgba(255, 240, 248, ${alpha})`;

        if (s.isSparkle) {
          const size = s.r * 3.2;
          starCtx.save();
          starCtx.translate(s.x, s.y);
          starCtx.beginPath();
          starCtx.moveTo(0, -size);
          starCtx.quadraticCurveTo(0, 0, size, 0);
          starCtx.quadraticCurveTo(0, 0, 0, size);
          starCtx.quadraticCurveTo(0, 0, -size, 0);
          starCtx.quadraticCurveTo(0, 0, 0, -size);
          starCtx.fill();
          starCtx.restore();
        } else {
          starCtx.beginPath();
          starCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          starCtx.fill();
        }
      }
    }
    requestAnimationFrame(animateStarfield);
  }

  /* -------------------- CONFETTI ENGINE -------------------- */
  const confCtx = confettiCanvas.getContext('2d');
  let particles = [];
  let finaleStreamInterval = null;

  const CONFETTI_COLORS = [
    '#f472b6', '#facc15', '#38bdf8', '#fb7185',
    '#a78bfa', '#34d399', '#fb923c', '#fde047',
  ];

  function resizeConfetti() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }

  function spawnConfettiBurst(x, y, count = 48, power = 11) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (Math.random() * 0.75 + 0.35) * power;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5,
        w: Math.random() * 8 + 4,
        h: Math.random() * 5 + 3,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        alpha: 1,
        circle: Math.random() < 0.3,
      });
    }
  }

  function startFinaleConfetti() {
    stopFinaleConfetti();
    const w = window.innerWidth;
    const h = window.innerHeight;
    spawnConfettiBurst(w * 0.15, h * 0.65, 55, 13);
    spawnConfettiBurst(w * 0.85, h * 0.65, 55, 13);

    finaleStreamInterval = setInterval(() => {
      if (currentScene !== 'finale') return;
      const cw = window.innerWidth;
      const ch = window.innerHeight;
      spawnConfettiBurst(cw * 0.12, ch * 0.75, 14, 11);
      spawnConfettiBurst(cw * 0.88, ch * 0.75, 14, 11);
    }, 900);
  }

  function stopFinaleConfetti() {
    if (finaleStreamInterval) {
      clearInterval(finaleStreamInterval);
      finaleStreamInterval = null;
    }
  }

  function animateConfetti() {
    confCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vy += 0.22;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vRot;
      p.alpha -= 0.0085;

      if (p.alpha <= 0 || p.y > confettiCanvas.height + 40) {
        particles.splice(i, 1);
        continue;
      }

      confCtx.save();
      confCtx.globalAlpha = Math.max(0, p.alpha);
      confCtx.translate(p.x, p.y);
      confCtx.rotate(p.rot);
      confCtx.fillStyle = p.color;
      if (p.circle) {
        confCtx.beginPath();
        confCtx.arc(0, 0, p.w * 0.45, 0, Math.PI * 2);
        confCtx.fill();
      } else {
        confCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      confCtx.restore();
    }
    requestAnimationFrame(animateConfetti);
  }

  /* -------------------- SCENE NAVIGATION -------------------- */
  function goToScene(name) {
    clearSceneTimers();
    stopFinaleConfetti();

    Object.entries(scenes).forEach(([key, el]) => {
      el.classList.toggle('active', key === name);
    });
    currentScene = name;

    const needsStars = ['cake', 'balloons', 'memories', 'letter', 'kittens', 'finale'].includes(name);
    starryBackdrop.classList.toggle('visible', needsStars);

    if (name === 'banner') startBannerScene();
    if (name === 'tree') startTreeScene();
    if (name === 'cake') startCakeScene();
    if (name === 'balloons') startBalloonsScene();
    if (name === 'memories') renderPolaroids();
    if (name === 'letter') resetLetterScene();
    if (name === 'kittens') startKittensScene();
    if (name === 'finale') startFinaleScene();
  }

  /* ==================== SCENE 1: BOW & ARROW ==================== */
  const bowRig = document.getElementById('bow-rig');
  const bowString = document.getElementById('bow-string');
  const bowArrow = document.getElementById('bow-arrow');
  const flyingArrow = document.getElementById('flying-arrow');
  const targetHeart = document.getElementById('target-heart');
  const pinkCircle = document.getElementById('pink-transition-circle');
  const pullHint = document.getElementById('pull-hint');

  let bowState = {
    dragging: false,
    fired: false,
    startX: 0,
    startY: 0,
    pullDist: 0,
  };

  function updateBowVisual(pullPx) {
    const clamped = Math.max(0, Math.min(48, pullPx));
    const offset = clamped * 0.72;
    const sx = 78 - offset;
    const sy = 78 + offset;
    bowString.setAttribute('d', `M 38 18 L ${sx} ${sy} L 138 118`);
    bowArrow.setAttribute('transform', `translate(${-offset}, ${offset})`);
  }

  function shootBowArrow() {
    if (bowState.fired) return;
    bowState.fired = true;
    pullHint.style.opacity = '0';

    audio.startMainMusic();
    audio.playBowRelease();

    // Reset bow string snap
    updateBowVisual(0);
    bowArrow.style.opacity = '0';

    const bowRect = bowRig.getBoundingClientRect();
    const heartRect = targetHeart.getBoundingClientRect();

    const startX = bowRect.left + bowRect.width * 0.55;
    const startY = bowRect.top + bowRect.height * 0.45;
    const endX = heartRect.left + heartRect.width * 0.5 - 34;
    const endY = heartRect.top + heartRect.height * 0.5 - 34;

    flyingArrow.classList.remove('hidden');
    flyingArrow.style.left = `${startX}px`;
    flyingArrow.style.top = `${startY}px`;

    const angleDeg = (Math.atan2(endY - startY, endX - startX) * 180) / Math.PI + 45;
    flyingArrow.style.transform = `rotate(${angleDeg}deg)`;

    const duration = 380;
    const startTime = performance.now();

    function stepArrow(now) {
      const p = Math.min(1, (now - startTime) / duration);
      const ease = 1 - Math.pow(1 - p, 2);
      const cx = startX + (endX - startX) * ease;
      const cy = startY + (endY - startY) * ease;
      flyingArrow.style.left = `${cx}px`;
      flyingArrow.style.top = `${cy}px`;

      if (p < 1) {
        requestAnimationFrame(stepArrow);
      } else {
        flyingArrow.classList.add('hidden');
        targetHeart.classList.add('hit');
        audio.playHeartHit();
        spawnConfettiBurst(heartRect.left + heartRect.width / 2, heartRect.top + heartRect.height / 2, 36, 9);
        pinkCircle.classList.add('expand');

        addSceneTimer(() => {
          goToScene('banner');
        }, 680);
      }
    }
    requestAnimationFrame(stepArrow);
  }

  function resetBowScene() {
    bowState.fired = false;
    bowState.dragging = false;
    bowState.pullDist = 0;
    bowArrow.style.opacity = '1';
    updateBowVisual(0);
    targetHeart.classList.remove('hit');
    pinkCircle.classList.remove('expand');
    pullHint.style.opacity = '1';
  }

  bowRig.addEventListener('pointerdown', (e) => {
    if (bowState.fired || currentScene !== 'bow') return;
    audio.init();
    bowRig.setPointerCapture(e.pointerId);
    bowState.dragging = true;
    bowState.startX = e.clientX;
    bowState.startY = e.clientY;
    bowState.pullDist = 0;
  });

  bowRig.addEventListener('pointermove', (e) => {
    if (!bowState.dragging || bowState.fired) return;
    const dx = bowState.startX - e.clientX;
    const dy = e.clientY - bowState.startY;
    const dist = Math.max(0, Math.hypot(dx, dy));
    bowState.pullDist = dist;
    updateBowVisual(dist * 0.65);
  });

  bowRig.addEventListener('pointerup', () => {
    if (!bowState.dragging || bowState.fired) return;
    bowState.dragging = false;
    if (bowState.pullDist < 14) {
      // Quick click: smooth mini pull animation then shoot
      updateBowVisual(32);
      setTimeout(() => shootBowArrow(), 140);
    } else {
      shootBowArrow();
    }
  });

  bowRig.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !bowState.fired) {
      e.preventDefault();
      updateBowVisual(30);
      setTimeout(() => shootBowArrow(), 140);
    }
  });

  /* ==================== SCENE 2: BANNER ==================== */
  function startBannerScene() {
    addSceneTimer(() => {
      if (currentScene === 'banner') goToScene('tree');
    }, 2800);
  }

  scenes.banner.addEventListener('click', () => {
    if (currentScene === 'banner') goToScene('tree');
  });

  /* ==================== SCENE 3: HEART BLOSSOM TREE ==================== */
  const treeCanvas = document.getElementById('tree-canvas');
  const treeCtx = treeCanvas.getContext('2d');
  const heartsBgCanvas = document.getElementById('floating-hearts-bg');
  const heartsBgCtx = heartsBgCanvas.getContext('2d');
  const treeContinueHint = document.getElementById('tree-continue-hint');

  let treeAnimId = null;
  let treeReadyToAdvance = false;

  function drawMiniHeart(ctx, x, y, size, rot, colorTop, colorBottom, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(size / 20, size / 20);

    const grad = ctx.createLinearGradient(-10, -10, 10, 14);
    grad.addColorStop(0, colorTop);
    grad.addColorStop(1, colorBottom);
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.bezierCurveTo(-12, 2, -13, -10, -5, -10);
    ctx.bezierCurveTo(-1, -10, 0, -6, 0, -5);
    ctx.bezierCurveTo(0, -6, 1, -10, 5, -10);
    ctx.bezierCurveTo(13, -10, 12, 2, 0, 10);
    ctx.fill();

    // Glossy highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(-4.5, -5.5, 2.5, 1.3, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function startTreeScene() {
    treeReadyToAdvance = false;
    treeContinueHint.classList.remove('visible');
    if (treeAnimId) cancelAnimationFrame(treeAnimId);

    const wrap = treeCanvas.parentElement;
    treeCanvas.width = wrap.clientWidth * Math.min(window.devicePixelRatio || 1, 2);
    treeCanvas.height = wrap.clientHeight * Math.min(window.devicePixelRatio || 1, 2);
    heartsBgCanvas.width = window.innerWidth;
    heartsBgCanvas.height = window.innerHeight;

    const W = treeCanvas.width;
    const H = treeCanvas.height;
    const scale = Math.min(W, H) / 680;
    const baseX = W * 0.52;
    const baseY = H * 0.96;

    // Tree branches definition
    const branches = [
      { pts: [[0, 0], [4, -140], [-6, -270], [0, -340]], w: 22 },
      { pts: [[-2, -230], [-65, -315], [-125, -395]], w: 11 },
      { pts: [[-65, -315], [-40, -395], [-55, -455]], w: 7 },
      { pts: [[2, -250], [72, -330], [135, -405]], w: 11 },
      { pts: [[72, -330], [45, -405], [60, -460]], w: 7 },
      { pts: [[0, -300], [-18, -380], [-8, -445]], w: 8 },
      { pts: [[-105, -370], [-160, -430]], w: 5.5 },
      { pts: [[110, -375], [165, -435]], w: 5.5 },
    ];

    const HEART_PALETTE = [
      ['#ff92b6', '#e03972'],
      ['#ffb8c8', '#f05f8a'],
      ['#ffe58f', '#f4a938'],
      ['#ffad99', '#e55956'],
      ['#ffd1dc', '#ef6f97'],
    ];

    // Generate heart canopy blossoms inside heart silhouette
    const blossoms = [];
    const crownCenterY = -435;
    for (let i = 0; i < 275; i++) {
      const t = Math.random() * Math.PI * 2;
      const r = Math.pow(Math.random(), 0.58);
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      const px = hx * 13.5 * r + (Math.random() - 0.5) * 18;
      const py = crownCenterY + hy * 12.2 * r + (Math.random() - 0.5) * 18;
      const pair = HEART_PALETTE[Math.floor(Math.random() * HEART_PALETTE.length)];
      blossoms.push({
        x: px,
        y: py,
        size: (13 + Math.random() * 14) * scale,
        rot: (Math.random() - 0.5) * 0.85,
        c1: pair[0],
        c2: pair[1],
        delay: 1.05 + r * 1.45 + Math.random() * 0.45,
        swayPhase: Math.random() * Math.PI * 2,
      });
    }

    // Background drifting hearts
    const bgHearts = Array.from({ length: 22 }, () => ({
      x: Math.random() * heartsBgCanvas.width,
      y: Math.random() * heartsBgCanvas.height,
      size: 10 + Math.random() * 16,
      vy: -(0.35 + Math.random() * 0.55),
      vx: (Math.random() - 0.5) * 0.3,
      alpha: 0.14 + Math.random() * 0.22,
      gold: Math.random() < 0.35,
    }));

    const startTime = performance.now();

    function drawTreeFrame(now) {
      if (currentScene !== 'tree') return;
      const elapsed = (now - startTime) / 1000;

      // Ambient drifting hearts
      heartsBgCtx.clearRect(0, 0, heartsBgCanvas.width, heartsBgCanvas.height);
      for (const bh of bgHearts) {
        bh.y += bh.vy;
        bh.x += bh.vx;
        if (bh.y < -30) {
          bh.y = heartsBgCanvas.height + 20;
          bh.x = Math.random() * heartsBgCanvas.width;
        }
        drawMiniHeart(
          heartsBgCtx,
          bh.x,
          bh.y,
          bh.size,
          0,
          bh.gold ? '#ffe49e' : '#ffb8d0',
          bh.gold ? '#f6b950' : '#f472a0',
          bh.alpha
        );
      }

      treeCtx.clearRect(0, 0, W, H);
      treeCtx.save();
      treeCtx.translate(baseX, baseY);

      // Draw growing branches
      const trunkProgress = Math.min(1, elapsed / 1.25);
      branches.forEach((b, idx) => {
        const branchStart = idx === 0 ? 0 : 0.35 + idx * 0.06;
        const p = Math.max(0, Math.min(1, (trunkProgress - branchStart) / (1 - branchStart)));
        if (p <= 0) return;

        treeCtx.strokeStyle = '#5b2e35';
        treeCtx.lineCap = 'round';
        treeCtx.lineJoin = 'round';
        treeCtx.lineWidth = b.w * scale;

        const pts = b.pts;
        treeCtx.beginPath();
        treeCtx.moveTo(pts[0][0] * scale, pts[0][1] * scale);
        for (let i = 1; i < pts.length; i++) {
          const segP = Math.max(0, Math.min(1, p * (pts.length - 1) - (i - 1)));
          if (segP <= 0) break;
          const prev = pts[i - 1];
          const curr = pts[i];
          const nx = prev[0] + (curr[0] - prev[0]) * segP;
          const ny = prev[1] + (curr[1] - prev[1]) * segP;
          treeCtx.lineTo(nx * scale, ny * scale);
        }
        treeCtx.stroke();
      });

      // Draw blooming heart canopy
      for (const bl of blossoms) {
        if (elapsed < bl.delay) continue;
        const pop = Math.min(1, (elapsed - bl.delay) / 0.45);
        const ease = 1 - Math.pow(1 - pop, 3);
        const swayX = Math.sin(elapsed * 1.4 + bl.swayPhase) * 2.2 * scale;
        const swayY = Math.cos(elapsed * 1.1 + bl.swayPhase) * 1.4 * scale;
        drawMiniHeart(
          treeCtx,
          bl.x * scale + swayX,
          bl.y * scale + swayY,
          bl.size * ease,
          bl.rot + Math.sin(elapsed + bl.swayPhase) * 0.06,
          bl.c1,
          bl.c2,
          0.95
        );
      }

      treeCtx.restore();

      if (elapsed > 2.8 && !treeReadyToAdvance) {
        treeReadyToAdvance = true;
        treeContinueHint.classList.add('visible');
      }

      treeAnimId = requestAnimationFrame(drawTreeFrame);
    }

    treeAnimId = requestAnimationFrame(drawTreeFrame);
  }

  scenes.tree.addEventListener('click', () => {
    if (currentScene === 'tree' && treeReadyToAdvance) {
      cancelAnimationFrame(treeAnimId);
      goToScene('cake');
    }
  });

  /* ==================== SCENE 4: CAKE BAKING ==================== */
  const cakeLayer1 = document.getElementById('cake-layer-1');
  const cakeLayer2 = document.getElementById('cake-layer-2');
  const cakeLayer3 = document.getElementById('cake-layer-3');
  const cakeIcing = document.getElementById('cake-icing');
  const cakeCandle = document.getElementById('cake-candle');
  const cakeBakingText = document.getElementById('cake-baking-text');
  const cakeWishBlock = document.getElementById('cake-wish-block');
  const cakeContinueHint = document.getElementById('cake-continue-hint');
  let cakeReady = false;

  function startCakeScene() {
    cakeReady = false;
    [cakeLayer1, cakeLayer2, cakeLayer3, cakeIcing, cakeCandle].forEach((el) => {
      el.classList.remove('show', 'lit');
    });
    cakeBakingText.classList.remove('hide');
    cakeWishBlock.classList.remove('show');
    cakeContinueHint.classList.remove('visible');

    addSceneTimer(() => { cakeLayer1.classList.add('show'); audio.playCakeLayer(); }, 350);
    addSceneTimer(() => { cakeLayer2.classList.add('show'); audio.playCakeLayer(); }, 800);
    addSceneTimer(() => { cakeLayer3.classList.add('show'); audio.playCakeLayer(); }, 1250);
    addSceneTimer(() => { cakeIcing.classList.add('show'); audio.playCakeLayer(); }, 1750);
    addSceneTimer(() => { cakeCandle.classList.add('show'); }, 2250);
    addSceneTimer(() => {
      cakeCandle.classList.add('lit');
      audio.playCandleLight();
      const rect = cakeCandle.getBoundingClientRect();
      spawnConfettiBurst(rect.left + rect.width / 2, rect.top, 46, 9.5);
      cakeBakingText.classList.add('hide');
      cakeWishBlock.classList.add('show');
    }, 2800);
    addSceneTimer(() => {
      cakeReady = true;
      cakeContinueHint.classList.add('visible');
    }, 3600);
  }

  scenes.cake.addEventListener('click', () => {
    if (currentScene === 'cake' && cakeReady) {
      goToScene('balloons');
    }
  });

  /* ==================== SCENE 5: POP THE BALLOONS ==================== */
  const balloonsStage = document.getElementById('balloons-stage');
  const reasonsList = document.getElementById('reasons-list');
  const balloonsDone = document.getElementById('balloons-done');
  const balloonsNextBtn = document.getElementById('balloons-next-btn');

  const BALLOON_SPECS = [
    { left: '16%', top: '12px', delay: '0s', c1: '#fbb6ce', c2: '#e9699c' },
    { left: '28%', top: '76px', delay: '0.4s', c1: '#fde68a', c2: '#e5a93b' },
    { left: '44%', top: '44px', delay: '0.2s', c1: '#c4b5fd', c2: '#8b74e8' },
    { left: '60%', top: '6px', delay: '0.6s', c1: '#99f6e4', c2: '#39b3a6' },
    { left: '72%', top: '52px', delay: '0.3s', c1: '#fdb296', c2: '#df6c53' },
  ];

  const REASONS = [
    'Wishing you endless happiness and success!',
    'Never underestimate how amazing you are.',
    "You're genuinely a wonderful person.",
    'Some people make ordinary days feel special.',
    'Keep chasing your dreams.',
  ];

  let poppedCount = 0;

  function startBalloonsScene() {
    poppedCount = 0;
    balloonsStage.innerHTML = '';
    balloonsStage.classList.remove('collapsed');
    reasonsList.innerHTML = '';
    balloonsDone.classList.remove('show');

    BALLOON_SPECS.forEach((b, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'balloon-btn';
      btn.style.left = b.left;
      btn.style.top = b.top;
      btn.style.animationDelay = b.delay;
      btn.setAttribute('aria-label', `Pop balloon ${idx + 1}`);
      btn.innerHTML = `
        <svg viewBox="0 0 70 118" aria-hidden="true">
          <defs>
            <radialGradient id="bGrad${idx}" cx="35%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0.85" />
              <stop offset="28%" stop-color="${b.c1}" />
              <stop offset="100%" stop-color="${b.c2}" />
            </radialGradient>
          </defs>
          <path d="M35 80 Q32 95 38 106 T33 118" fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.6" />
          <polygon points="35,74 30,81 40,81" fill="${b.c2}" />
          <ellipse cx="35" cy="39" rx="28" ry="35" fill="url(#bGrad${idx})" />
          <ellipse cx="24" cy="24" rx="5.5" ry="9" transform="rotate(-24 24 24)" fill="rgba(255,255,255,0.48)" />
        </svg>
      `;

      btn.addEventListener('click', () => {
        if (btn.classList.contains('popped')) return;
        btn.classList.add('popped');
        audio.playPop();

        const rect = btn.getBoundingClientRect();
        spawnConfettiBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.35, 34, 9);

        poppedCount++;
        const reasonText = REASONS[poppedCount - 1];
        const card = document.createElement('div');
        card.className = 'reason-card';
        card.innerHTML = `
          <div>
            <div class="reason-label">REASON NO.${poppedCount} 🎈</div>
            <div class="reason-text">${reasonText}</div>
          </div>
          <span class="reason-sparkle">✨</span>
        `;
        reasonsList.appendChild(card);

        if (poppedCount === BALLOON_SPECS.length) {
          addSceneTimer(() => {
            balloonsStage.classList.add('collapsed');
            balloonsDone.classList.add('show');
          }, 450);
        }
      });

      balloonsStage.appendChild(btn);
    });
  }

  balloonsNextBtn.addEventListener('click', () => goToScene('memories'));

  /* ==================== SCENE 6: POLAROID CAROUSEL ==================== */
  const polaroidTrack = document.getElementById('polaroid-track');
  const carouselDots = document.getElementById('carousel-dots');
  const memoriesNextBtn = document.getElementById('memories-next-btn');

  const MEMORIES = [
    { src: '1.jpg', caption: 'A little filmy, a little fabulous. 🎬✨' },
    { src: '2.jpg', caption: 'Sunshine mixed with a little tradition. ☀️🌼' },
    { src: '3.jpg', caption: 'A whole different vibe. ✨' },
    { src: '4.jpg', caption: 'Simply stealing the frame. 📸' },
  ];

  let activeSlide = 0;
  let dragStartX = 0;
  let dragOffset = 0;
  let isDraggingCarousel = false;
  let activePointerId = null;
  let suppressCardClick = false;
  let wheelCooldown = false;

  function buildCarousel() {
    polaroidTrack.innerHTML = '';
    carouselDots.innerHTML = '';

    MEMORIES.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'polaroid-card';
      card.innerHTML = `
        <div class="polaroid-pin"></div>
        <div class="polaroid-photo-wrap">
          <img src="${item.src}" alt="${item.caption}" draggable="false" />
        </div>
        <p class="polaroid-caption">${item.caption}</p>
      `;
      card.addEventListener('click', () => {
        if (suppressCardClick) return;
        if (idx !== activeSlide) {
          activeSlide = idx;
          renderPolaroids();
        }
      });
      polaroidTrack.appendChild(card);

      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'carousel-dot';
      dot.setAttribute('aria-label', `Photo ${idx + 1}`);
      dot.addEventListener('click', () => {
        activeSlide = idx;
        renderPolaroids();
      });
      carouselDots.appendChild(dot);
    });
  }

  function renderPolaroids(liveOffsetPx = 0) {
    const cards = polaroidTrack.querySelectorAll('.polaroid-card');
    const dots = carouselDots.querySelectorAll('.carousel-dot');
    const spread = window.innerWidth < 540 ? 195 : 270;
    const fracOffset = liveOffsetPx / spread;

    cards.forEach((card, idx) => {
      const diff = idx - activeSlide + fracOffset;
      const absDiff = Math.abs(diff);
      const tx = diff * spread;
      const rot = diff * 5;
      const scale = Math.max(0.76, 1 - absDiff * 0.12);
      const ty = absDiff * 14;
      const opacity = absDiff > 2.2 ? 0 : Math.max(0.55, 1 - absDiff * 0.28);

      card.style.zIndex = String(Math.round(10 - absDiff));
      card.style.opacity = String(opacity);
      card.style.filter = absDiff < 0.2 ? 'none' : `brightness(${Math.max(0.78, 1 - absDiff * 0.16)})`;
      card.style.transform = `translate(calc(-50% + ${tx}px), ${ty}px) rotate(${rot}deg) scale(${scale})`;
    });

    dots.forEach((dot, idx) => {
      dot.classList.toggle('active', idx === activeSlide);
    });
  }

  polaroidTrack.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    isDraggingCarousel = true;
    activePointerId = e.pointerId;
    dragStartX = e.clientX;
    dragOffset = 0;
    suppressCardClick = false;
    polaroidTrack.classList.add('dragging');
    try {
      polaroidTrack.setPointerCapture(e.pointerId);
    } catch (_) {}
  });

  function onCarouselPointerMove(e) {
    if (!isDraggingCarousel || (activePointerId !== null && e.pointerId !== activePointerId)) return;
    let dx = e.clientX - dragStartX;
    // Elastic resistance at the edges
    if ((activeSlide === 0 && dx > 0) || (activeSlide === MEMORIES.length - 1 && dx < 0)) {
      dx *= 0.35;
    }
    dragOffset = dx;
    if (Math.abs(dx) > 8) suppressCardClick = true;
    renderPolaroids(dragOffset);
  }

  function finishCarouselDrag(e) {
    if (!isDraggingCarousel) return;
    if (activePointerId !== null && e.pointerId !== undefined && e.pointerId !== activePointerId) return;

    isDraggingCarousel = false;
    activePointerId = null;
    polaroidTrack.classList.remove('dragging');

    if (dragOffset < -42 && activeSlide < MEMORIES.length - 1) {
      activeSlide++;
    } else if (dragOffset > 42 && activeSlide > 0) {
      activeSlide--;
    }
    dragOffset = 0;
    renderPolaroids(0);

    setTimeout(() => {
      suppressCardClick = false;
    }, 60);
  }

  polaroidTrack.addEventListener('pointermove', onCarouselPointerMove);
  window.addEventListener('pointermove', onCarouselPointerMove);
  polaroidTrack.addEventListener('pointerup', finishCarouselDrag);
  polaroidTrack.addEventListener('pointercancel', finishCarouselDrag);
  window.addEventListener('pointerup', finishCarouselDrag);
  window.addEventListener('pointercancel', finishCarouselDrag);

  polaroidTrack.addEventListener('wheel', (e) => {
    if (currentScene !== 'memories' || wheelCooldown) return;
    if (Math.abs(e.deltaX) > 24 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      e.preventDefault();
      if (e.deltaX > 0 && activeSlide < MEMORIES.length - 1) {
        activeSlide++;
      } else if (e.deltaX < 0 && activeSlide > 0) {
        activeSlide--;
      }
      renderPolaroids(0);
      wheelCooldown = true;
      setTimeout(() => { wheelCooldown = false; }, 320);
    }
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if (currentScene !== 'memories') return;
    if (e.key === 'ArrowRight' && activeSlide < MEMORIES.length - 1) {
      activeSlide++;
      renderPolaroids();
    } else if (e.key === 'ArrowLeft' && activeSlide > 0) {
      activeSlide--;
      renderPolaroids();
    }
  });

  memoriesNextBtn.addEventListener('click', () => goToScene('letter'));

  /* ==================== SCENE 7: ENVELOPE & LETTER ==================== */
  const envelopeHeader = document.getElementById('envelope-header');
  const envelopeStage = document.getElementById('envelope-stage');
  const envelopeBox = document.getElementById('envelope-box');
  const letterCardWrap = document.getElementById('letter-card-wrap');
  const letterPaper = document.getElementById('letter-paper');
  const letterContent = document.getElementById('letter-content');
  const letterSignature = document.getElementById('letter-signature');
  const letterScrollBadge = document.getElementById('letter-scroll-badge');
  const letterNextBtn = document.getElementById('letter-next-btn');

  const LETTER_TEXT =
    'Dear Vaidu,\n\n' +
    'Happy Birthday, Vaidehi!! 🎂✨\n\n' +
    'Hey Vaidu!\n\n' +
    "From childhood neighbours to best friends, we've made countless memories. Even after life changed and we started meeting less frequently, our friendship never changed!\n\n" +
    'Different universities, different journeys, but still the same crazy friendship! 😜\n\n' +
    'Wishing you endless happiness, success and unforgettable memories. Keep smiling, keep shining and always stay awesome! 🎂✨';

  const LETTER_CHARS = Array.from(LETTER_TEXT);
  let letterOpened = false;
  let typingFinished = false;
  let typingTimeout = null;
  let charIdx = 0;

  function resetLetterScene() {
    letterOpened = false;
    typingFinished = false;
    charIdx = 0;
    clearTimeout(typingTimeout);
    envelopeHeader.classList.remove('hide');
    envelopeStage.classList.remove('hide');
    envelopeBox.classList.remove('open');
    letterCardWrap.classList.remove('show');
    letterContent.innerHTML = '';
    letterSignature.classList.remove('show');
    letterNextBtn.classList.remove('show');
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function finishTypingImmediately() {
    clearTimeout(typingTimeout);
    typingFinished = true;
    letterContent.textContent = LETTER_TEXT;
    letterSignature.classList.add('show');
    letterNextBtn.classList.add('show');
    letterPaper.scrollTop = letterPaper.scrollHeight;
  }

  function stepTypewriter() {
    if (currentScene !== 'letter' || typingFinished) return;
    if (charIdx >= LETTER_CHARS.length) {
      finishTypingImmediately();
      return;
    }

    charIdx++;
    const typed = LETTER_CHARS.slice(0, charIdx).join('');
    // Highlight last few typed characters with soft golden glow like video
    const splitAt = Math.max(0, typed.length - 5);
    const bodyPart = escapeHtml(typed.slice(0, splitAt));
    const glowPart = escapeHtml(typed.slice(splitAt));
    letterContent.innerHTML = `${bodyPart}<span class="typing-cursor">${glowPart}</span>`;
    letterPaper.scrollTop = letterPaper.scrollHeight;

    const lastChar = LETTER_CHARS[charIdx - 1];
    const delay = lastChar === '\n' ? 210 : lastChar === '.' || lastChar === '!' ? 110 : 32;
    typingTimeout = setTimeout(stepTypewriter, delay);
  }

  function openEnvelope() {
    if (letterOpened) return;
    letterOpened = true;
    envelopeBox.classList.add('open');
    audio.playEnvelopeOpen();

    const rect = envelopeBox.getBoundingClientRect();
    spawnConfettiBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.3, 35, 9);

    addSceneTimer(() => {
      envelopeHeader.classList.add('hide');
      envelopeStage.classList.add('hide');
      letterCardWrap.classList.add('show');
      typingTimeout = setTimeout(stepTypewriter, 350);
    }, 950);
  }

  envelopeBox.addEventListener('click', openEnvelope);
  envelopeBox.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openEnvelope();
    }
  });

  letterPaper.addEventListener('click', () => {
    if (letterOpened && !typingFinished) {
      finishTypingImmediately();
    }
  });

  letterScrollBadge.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!typingFinished) {
      finishTypingImmediately();
    } else {
      letterPaper.scrollTo({ top: letterPaper.scrollHeight, behavior: 'smooth' });
    }
  });

  letterNextBtn.addEventListener('click', () => goToScene('kittens'));

  /* ==================== SCENE 8: KITTENS SURPRISE ==================== */
  const doorClosedImg = document.getElementById('door-closed-img');
  const kittensPartyImg = document.getElementById('kittens-party-img');
  const knockRipple = document.getElementById('knock-ripple');
  const songLyricsPill = document.getElementById('song-lyrics-pill');
  const kittensSkipBtn = document.getElementById('kittens-skip-btn');

  function triggerKnock(withSound = false) {
    if (withSound) audio.playKnock();
    knockRipple.classList.remove('pulse');
    void knockRipple.offsetWidth;
    knockRipple.classList.add('pulse');
  }

  function startKittensScene() {
    doorClosedImg.classList.add('active');
    kittensPartyImg.classList.remove('active', 'dancing');
    songLyricsPill.classList.remove('show');

    // Start exact kitten track (knock-knock -> door creak -> Happy Birthday song)
    audio.playHappyBirthdaySong(() => {
      if (currentScene === 'kittens') {
        audio.startMainMusic();
        goToScene('finale');
      }
    });

    addSceneTimer(() => triggerKnock(false), 120);
    addSceneTimer(() => triggerKnock(false), 420);
    addSceneTimer(() => triggerKnock(false), 720);

    addSceneTimer(() => {
      doorClosedImg.classList.remove('active');
      kittensPartyImg.classList.add('active', 'dancing');

      const rect = kittensPartyImg.getBoundingClientRect();
      spawnConfettiBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.4, 52, 11);

      songLyricsPill.classList.add('show');
    }, 1350);
  }

  kittensSkipBtn.addEventListener('click', () => {
    audio.stopMusicLoop();
    audio.startMainMusic();
    goToScene('finale');
  });

  /* ==================== SCENE 9: GRAND FINALE ==================== */
  const replayBtn = document.getElementById('replay-btn');

  function startFinaleScene() {
    if (audio.mode !== 'main') audio.startMainMusic();
    startFinaleConfetti();
  }

  replayBtn.addEventListener('click', () => {
    audio.stopMusicLoop();
    audio.mode = 'idle';
    audio.introPlayed = false;
    resetBowScene();
    goToScene('bow');
  });

  /* -------------------- INIT -------------------- */
  function init() {
    resizeStarfield();
    resizeConfetti();
    buildCarousel();
    renderPolaroids();
    animateStarfield();
    animateConfetti();

    const params = new URLSearchParams(window.location.search);
    const startScene = params.get('scene');
    if (startScene && scenes[startScene]) {
      document.body.classList.add('no-transitions');
      goToScene(startScene);
      void document.body.offsetHeight;
      requestAnimationFrame(() => document.body.classList.remove('no-transitions'));
      if (startScene === 'letter' && params.get('open') === '1') {
        openEnvelope();
      }
    }

    window.addEventListener('resize', () => {
      resizeStarfield();
      resizeConfetti();
      if (currentScene === 'memories') renderPolaroids();
    });
  }

  init();
})();
