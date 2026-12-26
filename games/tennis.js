import { drawPowerupBadge, getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 8. TENNIS SMASH (Characters + Spin + Lob/Net Smash + Slow-Mo Orb!)
// ============================================================
export function mountTennis(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="tn-score">0</strong></span>
      <span id="tn-lives" class="gm-pill">3 vite</span>
      <span>Record: <strong id="tn-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div id="tn-diff-picker" class="tn-diff-picker">
      <span class="tn-diff-kicker">TENNIS SMASH</span>
      <strong class="tn-diff-heading">Scegli la modalità</strong>
      <div class="tn-diff-grid">
        <button type="button" class="tn-diff-card is-easy" data-tn-diff="easy">
          <span class="tn-diff-icon" aria-hidden="true">🎾</span>
          <span class="tn-diff-name">Facile</span>
          <span class="tn-diff-mult">×1 pt</span>
          <span class="tn-diff-desc">CPU solo diritti</span>
        </button>
        <button type="button" class="tn-diff-card is-hard" data-tn-diff="hard">
          <span class="tn-diff-icon" aria-hidden="true">🔥</span>
          <span class="tn-diff-name">Hard</span>
          <span class="tn-diff-mult">×2 pt</span>
          <span class="tn-diff-desc">Topspin, lob e smash</span>
        </button>
      </div>
    </div>
    <div id="tn-wrap" class="gm-canvas-wrap hidden">
      <canvas id="tn-canvas" width="340" height="420" class="gm-canvas" style="touch-action:none;"></canvas>
    </div>
    <p class="gm-hint">PC: segui il cursore · Mobile: trascina · Tocca per servire · A rete = Smash</p>
  `;

  const picker = stage.querySelector('#tn-diff-picker');
  const wrap = stage.querySelector('#tn-wrap');
  const canvas = stage.querySelector('#tn-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#tn-score');
  const livesEl = stage.querySelector('#tn-lives');
  const bestEl = stage.querySelector('#tn-best');

  const W = canvas.width;   // 340
  const H = canvas.height;  // 420
  const COURT_X = 36;
  const COURT_W = 268;
  const COURT_RIGHT = COURT_X + COURT_W; // 304
  const COURT_Y = 20;
  const COURT_H = 380;
  const COURT_BOTTOM = COURT_Y + COURT_H; // 400
  const NET_Y = 210;
  const SMASH_CD = 6.0;

  // Cached court gradient (zero per-frame allocations)
  const courtGrad = c2d.createLinearGradient(0, COURT_Y, 0, COURT_BOTTOM);
  courtGrad.addColorStop(0, '#1e40af');
  courtGrad.addColorStop(0.5, '#1d4ed8');
  courtGrad.addColorStop(1, '#1e3a8a');

  // Animated stadium bleachers spectators (left & right sidelines)
  const CROWD_SHIRTS = ['#f43f5e', '#38bdf8', '#facc15', '#4ade80', '#a78bfa', '#fb923c', '#f8fafc', '#ec4899'];
  const CROWD_SKIN = ['#fde68a', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
  const spectators = [];
  for (const side of [-1, 1]) {
    for (let tier = 0; tier < 2; tier++) {
      const baseX = side < 0 ? (9 + tier * 13) : (W - 9 - tier * 13);
      for (let row = 0; row < 15; row++) {
        spectators.push({
          x: baseX + (randFloat() - 0.5) * 2.5,
          y: 26 + row * 26 + (tier === 0 ? 0 : 12),
          shirt: CROWD_SHIRTS[Math.floor(randFloat() * CROWD_SHIRTS.length)],
          skin: CROWD_SKIN[Math.floor(randFloat() * CROWD_SKIN.length)],
          ph: randFloat() * Math.PI * 2
        });
      }
    }
  }

  let difficulty = null; // 'easy' | 'hard'
  let score = 0;
  let lives = 3;
  let rally = 0;
  let pointCombo = 0;
  let cpuSlowTimer = 0;
  let cpuStunTimer = 0;
  let playerSmashCd = 0;
  let cpuSmashCd = 0;
  let flashAlpha = 0;
  let shake = 0;
  let crowdCheer = 0;
  let over = false;

  // Serve state machine
  let phase = 'serve'; // 'serve' | 'rally'
  let serveOwner = 'player'; // 'player' | 'cpu'
  let servePower = 0;
  let serveDir = 1, pointIndex=0, playerSide=1;
  let cpuServeDelay = 0;

  let player = { x: 170, y: 356, vx: 0, vy: 0, r: 22, swing: 0, side: 1, stepT: 0 };
  let cpu = { x: 170, y: 66, vx: 0, vy: 0, r: 22, swing: 0, side: 1, desiredY: 66, stepT: 0 };
  let ball = { x: 170, y: 340, z: 14, vx: 0, vy: 0, vz: 0, spin: 0, r: 7.5, mode: 'normal' };
  let slowOrb = null;
  let orbTimer = 4.0;
  let targetPos = null;
  let keys = { left: false, right: false, up: false, down: false };
  let trail = [];
  let rings = [];
  let popups = [];
  let particles = [];

  const playTennisHit = (kind = 'normal') => {
    if (kind === 'smash') {
      playTone(170, 0.085, 'triangle', 0.12);
      playTone(540, 0.06, 'sine', 0.09);
    } else if (kind === 'lob') {
      playTone(320, 0.11, 'sine', 0.07);
      setTimeout(() => playTone(460, 0.08, 'sine', 0.05), 35);
    } else {
      playTone(260, 0.055, 'triangle', 0.09);
      playTone(430, 0.035, 'sine', 0.06);
    }
  };

  const updateHud = () => {
    const cTxt = pointCombo >= 2 ? ` · ×${pointCombo}` : '';
    const dTxt = difficulty === 'hard' ? ' · HARD' : '';
    const stTxt = cpuStunTimer > 0 ? ' · 😵 STORDITA' : '';
    const sTxt = cpuSlowTimer > 0 ? ` · ${cpuSlowTimer.toFixed(1)}s` : '';
    livesEl.textContent = `${Math.max(0, lives)} ${lives === 1 ? 'vita' : 'vite'}${dTxt}${cTxt}${stTxt}${sTxt}`;
  };

  const serve = (toPlayer = true) => {
    rally = 0;
    trail = [];
    phase = 'serve';
    serveOwner = toPlayer ? 'player' : 'cpu';
    servePower = 0.08;
    serveDir = 1;
    cpuServeDelay = 0.48;
    cpu.desiredY = 66;
    playerSide=pointIndex%2===0?1:-1;
    player.x=170+playerSide*64;player.y=356;player.vx=0;player.vy=0;
    cpu.x=170-playerSide*64;cpu.y=64;targetPos=null;
    if(toPlayer)ball={x:player.x-playerSide*14,y:player.y-12,z:16,vx:0,vy:0,vz:0,spin:0,r:7.5,mode:'normal'};
    else ball={x:cpu.x+playerSide*14,y:cpu.y+12,z:16,vx:0,vy:0,vz:0,spin:0,r:7.5,mode:'normal'};
  };

  const launchPlayerServe = () => {
    if (phase !== 'serve' || serveOwner !== 'player' || over) return;
    phase = 'rally';
    player.swing = 1;
    const pwr = servePower;
    const aimOffset = -playerSide * 115 + (randFloat() - 0.5) * 30;
    if (pwr >= 0.85) {
      const away = -playerSide;
      ball.mode = 'smash';
      ball.vx = away * (150 + randFloat() * 75);
      ball.vy = -610;
      ball.vz = 56;
      ball.spin = away * (90 + randFloat() * 60);
      flashAlpha = 0.34;
      shake = 0.14;
      crowdCheer = 0.85;
      rings.push({ x: ball.x, y: ball.y, r: 8, maxR: 68, life: 0.34, maxLife: 0.34, col: '#fde047' });
      popups.push({ x: player.x, y: player.y - 26, text: '⚡ SERVIZIO MAX!', col: '#fde047', life: 0.8 });
      playTennisHit('smash');
    } else if (pwr >= 0.5) {
      ball.mode = 'spin';
      ball.vx = aimOffset * 0.85;
      ball.vy = -375;
      ball.vz = 115;
      ball.spin = 0;
      popups.push({ x: player.x, y: player.y - 24, text: 'BUON SERVIZIO', col: '#4ade80', life: 0.7 });
      playTennisHit('normal');
    } else {
      ball.mode = 'normal';
      ball.vx = aimOffset * 0.65;
      ball.vy = -245;
      ball.vz = 140;
      ball.spin = 0;
      popups.push({ x: player.x, y: player.y - 24, text: 'SERVIZIO DEBOLE', col: '#cbd5e1', life: 0.65 });
      playTennisHit('lob');
    }
    ball.y = player.y - player.r - 2;
  };

  const reset = () => {
    score = 0; lives = 3; pointCombo = 0; pointIndex=0; cpuSlowTimer = 0; cpuStunTimer = 0;
    playerSmashCd = 0; cpuSmashCd = 0;
    flashAlpha = 0; shake = 0; crowdCheer = 0; over = false;
    player = { x: 170, y: 356, vx: 0, vy: 0, r: 22, swing: 0, side: 1, stepT: 0 };
    cpu = { x: 170, y: 66, vx: 0, vy: 0, r: 22, swing: 0, side: 1, desiredY: 66, stepT: 0 };
    slowOrb = null; orbTimer = 3.5;
    popups = []; particles = []; rings = [];
    scoreEl.textContent = '0';
    updateHud();
    serve(true);
  };

  picker.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tn-diff]');
    if (!btn) return;
    difficulty = btn.dataset.tnDiff;
    picker.classList.add('hidden');
    wrap.classList.remove('hidden');
    reset();
  });

  // Upgraded athletic tennis character sprite + racket strings
  const drawPlayerSprite = (p, shirtCol, trimCol, isPlayer, ts) => {
    c2d.save();
    c2d.translate(p.x, p.y);

    // Ground contact shadow
    c2d.fillStyle = 'rgba(0,0,0,0.34)';
    c2d.beginPath(); c2d.ellipse(0, 14, 17, 6.5, 0, 0, Math.PI * 2); c2d.fill();

    // Slow-Mo aura on CPU
    if (!isPlayer && cpuSlowTimer > 0) {
      c2d.strokeStyle = 'rgba(192, 132, 252, 0.85)';
      c2d.fillStyle = 'rgba(192, 132, 252, 0.16)';
      c2d.lineWidth = 2.2;
      c2d.beginPath(); c2d.arc(0, 0, 27 + Math.sin(ts * 0.01) * 2, 0, Math.PI * 2); c2d.fill(); c2d.stroke();
    }

    // Animated running sneakers
    const legSwing = Math.sin(p.stepT) * (Math.abs(p.vx) + Math.abs(p.vy) > 25 ? 4.5 : 0.8);
    c2d.fillStyle = '#f8fafc';
    c2d.beginPath(); c2d.ellipse(-5.5, 11 + legSwing, 4.2, 2.8, 0, 0, Math.PI * 2); c2d.fill();
    c2d.beginPath(); c2d.ellipse(5.5, 11 - legSwing, 4.2, 2.8, 0, 0, Math.PI * 2); c2d.fill();
    c2d.fillStyle = trimCol;
    c2d.fillRect(-8, 11 + legSwing, 5, 1.4);
    c2d.fillRect(3, 11 - legSwing, 5, 1.4);

    // Shorts
    c2d.fillStyle = isPlayer ? '#0f172a' : '#f8fafc';
    c2d.beginPath(); c2d.roundRect(-10.5, 4, 21, 7, 3); c2d.fill();

    // Arm + Wristband + Detailed Racket (handle, throat, frame, crossed strings)
    const swingAng = (isPlayer ? -1 : 1) * (0.42 - p.swing * 1.4) * p.side;
    c2d.save();
    c2d.translate(p.side * 12, -1);
    c2d.rotate(swingAng);
    // Forearm & wristband
    c2d.strokeStyle = '#f1c27d'; c2d.lineWidth = 4.2; c2d.lineCap = 'round';
    c2d.beginPath(); c2d.moveTo(0, 0); c2d.lineTo(p.side * 2, isPlayer ? -8 : 8); c2d.stroke();
    c2d.strokeStyle = trimCol; c2d.lineWidth = 4.6;
    c2d.beginPath(); c2d.moveTo(p.side * 1.2, isPlayer ? -5.5 : 5.5); c2d.lineTo(p.side * 1.8, isPlayer ? -7.5 : 7.5); c2d.stroke();
    // Handle & throat
    const dir = isPlayer ? -1 : 1;
    c2d.strokeStyle = '#1e293b'; c2d.lineWidth = 2.8;
    c2d.beginPath(); c2d.moveTo(p.side * 2, dir * 8); c2d.lineTo(p.side * 2, dir * 16); c2d.stroke();
    c2d.strokeStyle = trimCol; c2d.lineWidth = 2;
    c2d.beginPath();
    c2d.moveTo(p.side * 2, dir * 15); c2d.lineTo(p.side * 2 - 4.5, dir * 21);
    c2d.moveTo(p.side * 2, dir * 15); c2d.lineTo(p.side * 2 + 4.5, dir * 21);
    c2d.stroke();
    // Racket head + string mesh
    c2d.fillStyle = 'rgba(255,255,255,0.16)';
    c2d.strokeStyle = trimCol; c2d.lineWidth = 2.4;
    c2d.beginPath(); c2d.ellipse(p.side * 2, dir * 28, 8.5, 11.5, 0, 0, Math.PI * 2); c2d.fill(); c2d.stroke();
    c2d.strokeStyle = 'rgba(241,245,249,0.52)'; c2d.lineWidth = 0.7;
    c2d.beginPath();
    c2d.moveTo(p.side * 2 - 3, dir * 18); c2d.lineTo(p.side * 2 - 3, dir * 38);
    c2d.moveTo(p.side * 2 + 3, dir * 18); c2d.lineTo(p.side * 2 + 3, dir * 38);
    c2d.moveTo(p.side * 2 - 7, dir * 25); c2d.lineTo(p.side * 2 + 7, dir * 25);
    c2d.moveTo(p.side * 2 - 7, dir * 31); c2d.lineTo(p.side * 2 + 7, dir * 31);
    c2d.stroke();
    c2d.restore();

    // Athletic jersey torso + collar + shoulder stripes
    c2d.fillStyle = shirtCol;
    c2d.beginPath(); c2d.roundRect(-12, -8, 24, 15, 7); c2d.fill();
    c2d.fillStyle = trimCol;
    c2d.fillRect(-10.5, -3, 21, 2.2);
    c2d.fillStyle = 'rgba(255,255,255,0.22)';
    c2d.beginPath(); c2d.ellipse(-3, -6, 6, 2.5, 0, 0, Math.PI * 2); c2d.fill();

    // Head + hair + sport headband
    c2d.fillStyle = '#f1c27d';
    c2d.beginPath(); c2d.arc(0, -13, 9.2, 0, Math.PI * 2); c2d.fill();
    c2d.fillStyle = isPlayer ? '#451a03' : '#1e293b';
    c2d.beginPath(); c2d.arc(0, -15.5, 8.8, Math.PI, Math.PI * 2); c2d.fill();
    c2d.fillStyle = trimCol;
    c2d.fillRect(-9.2, -16.2, 18.4, 3.2);

    // Sleek SMASH READY bar directly under the player!
    if (isPlayer) {
      const ready = playerSmashCd <= 0;
      const fillRatio = ready ? 1 : Math.max(0, 1 - playerSmashCd / SMASH_CD);
      const bx = -23;
      const by = 20;
      const bw = 46;
      const bh = 5;
      c2d.fillStyle = 'rgba(7, 11, 20, 0.8)';
      c2d.beginPath(); c2d.roundRect(bx, by, bw, bh, 3); c2d.fill();
      c2d.fillStyle = ready ? (Math.sin(ts * 0.012) > 0 ? '#fde047' : '#a3e635') : '#f59e0b';
      c2d.beginPath(); c2d.roundRect(bx + 1, by + 1, Math.max(0, (bw - 2) * fillRatio), bh - 2, 2); c2d.fill();
      if (ready) {
        c2d.strokeStyle = 'rgba(253, 224, 71, 0.65)';
        c2d.lineWidth = 1;
        c2d.beginPath(); c2d.roundRect(bx, by, bw, bh, 3); c2d.stroke();
      }
    }

    c2d.restore();
  };

  const onDown = (e) => {
    e.preventDefault();
    if (!difficulty) return;
    if (over) { reset(); return; }
    if (phase === 'serve' && serveOwner === 'player') {
      launchPlayerServe();
      return;
    }
    targetPos = getCanvasPoint(canvas, e);
  };
  const onMove = (e) => {
    if (!difficulty || over || phase === 'serve') return;
    if (e.pointerType === 'mouse' || e.buttons > 0 || e.pointerType === 'touch') targetPos = getCanvasPoint(canvas, e);
  };
  const onUp = e => { if(e.pointerType !== 'mouse') targetPos = null; };
  const onLeave = () => { targetPos = null; };
  const onKeyDown = (e) => {
    if (!stage.isConnected || !difficulty) return;
    if ((e.code === 'Space' || e.code === 'Enter') && phase === 'serve' && serveOwner === 'player' && !over) {
      e.preventDefault();
      launchPlayerServe();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; targetPos = null; }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; targetPos = null; }
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { keys.up = true; targetPos = null; }
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { keys.down = true; targetPos = null; }
  };
  const onKeyUp = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('pointercancel', onLeave);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const stopLoop = create120Loop((dt, ts) => {
    if (!difficulty) return;
    if (player.swing > 0) player.swing = Math.max(0, player.swing - dt * 4.5);
    if (cpu.swing > 0) cpu.swing = Math.max(0, cpu.swing - dt * 4.5);
    if (playerSmashCd > 0) playerSmashCd = Math.max(0, playerSmashCd - dt);
    if (cpuSmashCd > 0) cpuSmashCd = Math.max(0, cpuSmashCd - dt);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 2.8);
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (crowdCheer > 0) crowdCheer = Math.max(0, crowdCheer - dt);
    if (cpuSlowTimer > 0) {
      cpuSlowTimer = Math.max(0, cpuSlowTimer - dt);
      updateHud();
    }
    if (cpuStunTimer > 0) {
      cpuStunTimer = Math.max(0, cpuStunTimer - dt);
      if (cpuStunTimer === 0) updateHud();
    }

    if (!over) {
      if (phase === 'serve') {
        if (serveOwner === 'player') {
          servePower += serveDir * dt * 1.8;
          if (servePower >= 1) { servePower = 1; serveDir = -1; }
          if (servePower <= 0.04) { servePower = 0.04; serveDir = 1; }
          ball.x = player.x-playerSide*14;
          ball.y = player.y - 12;
          ball.z = 16 + Math.sin(ts * 0.008) * 6;
        } else {
          cpuServeDelay -= dt;
          ball.x = cpu.x+playerSide*14;
          ball.y = cpu.y + 12;
          ball.z = 16 + Math.sin(ts * 0.01) * 8;
          if (cpuServeDelay <= 0) {
            phase = 'rally';
            cpu.swing = 1;
            ball.mode = 'normal';
            ball.vx = playerSide*105+(randFloat()-.5)*35;
            ball.vy = difficulty === 'hard' ? 275 : 230;
            ball.vz = 95;
            ball.spin = 0;
            playTennisHit('normal');
          }
        }
      } else {
        // Active rally: responsive player movement inside court bounds
        if (targetPos) {
          player.vx = Math.max(-560, Math.min(560, (targetPos.x - player.x) * 16));
          player.vy = Math.max(-440, Math.min(440, (targetPos.y - player.y) * 14));
        } else {
          const dx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
          const dy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
          player.vx += (dx * 460 - player.vx) * Math.min(1, dt * 20);
          player.vy += (dy * 360 - player.vy) * Math.min(1, dt * 20);
        }
        player.x = Math.max(COURT_X + 12, Math.min(COURT_RIGHT - 12, player.x + player.vx * dt));
        player.y = Math.max(236, Math.min(COURT_BOTTOM - 12, player.y + player.vy * dt));
        player.stepT += Math.hypot(player.vx, player.vy) * dt * 0.045;
        if (Math.abs(player.vx) > 25) player.side = Math.sign(player.vx);

        // CPU movement
        const isHard = difficulty === 'hard';
        const incomingSmash = ball.vy < 0 && ball.mode === 'smash';
        const slowMult = cpuSlowTimer > 0 ? 0.38 : 1.0;
        const stunMult = cpuStunTimer > 0 ? (isHard ? 0.42 : 0.36) : 1.0;
        const smashCatchMult = incomingSmash ? (isHard ? 0.84 : 0.34) : 1.0;
        const baseCpuSpd = isHard ? Math.min(430, 310 + score * 9) : Math.min(320, 225 + score * 7);
        const cpuSpd = baseCpuSpd * slowMult * stunMult * smashCatchMult;
        const aimX = ball.vy < 0 ? ball.x : 170;
        const cdx = aimX - cpu.x;
        if (Math.abs(cdx) > 3) {
          cpu.vx = Math.sign(cdx) * Math.min(Math.abs(cdx), cpuSpd * dt) / Math.max(0.004, dt);
          cpu.x += Math.sign(cdx) * Math.min(Math.abs(cdx), cpuSpd * dt);
          cpu.side = Math.sign(cdx);
          cpu.stepT += Math.abs(cpu.vx) * dt * 0.045;
        } else {
          cpu.vx = 0;
        }
        cpu.x = Math.max(COURT_X + 12, Math.min(COURT_RIGHT - 12, cpu.x));

        if (isHard) {
          if (ball.vy < 0 && ball.mode !== 'lob' && cpuSmashCd <= 0 && ball.y < 230 && player.y > 320) {
            cpu.desiredY = 162;
          } else if (ball.vy < 0 && ball.mode === 'lob') {
            cpu.desiredY = 44;
          } else if (ball.vy < 0 && player.y < 280) {
            cpu.desiredY = 52;
          } else {
            cpu.desiredY = 74;
          }
          const cdy = cpu.desiredY - cpu.y;
          const vSpd = cpuSpd * 0.78;
          cpu.y += Math.sign(cdy) * Math.min(Math.abs(cdy), vSpd * dt);
          cpu.y = Math.max(36, Math.min(182, cpu.y));
        } else {
          cpu.y = 66;
        }

        // Slow-Mo orb spawn & pickup
        if (!slowOrb) {
          orbTimer -= dt;
          if (orbTimer <= 0) {
            slowOrb = { x: 82 + randFloat() * 176, y: 155 + randFloat() * 110, r: 14, ph: 0 };
            orbTimer = 8.5 + randFloat() * 4;
          }
        } else {
          slowOrb.ph += dt * 4.5;
          if (Math.hypot(ball.x - slowOrb.x, ball.y - slowOrb.y) < ball.r + slowOrb.r + 3) {
            cpuSlowTimer = 4.5;
            rings.push({ x: slowOrb.x, y: slowOrb.y, r: 10, maxR: 95, life: 0.45, maxLife: 0.45, col: '#c084fc' });
            popups.push({ x: slowOrb.x, y: slowOrb.y - 12, text: 'CPU SLOW-MO!', col: '#e9d5ff', life: 1.0 });
            playChord([440, 554, 659], 0.16, 0.08);
            slowOrb = null;
            updateHud();
          }
        }

        // Improved 3D Ball Physics with authentic Topspin Kick on bounce!
        ball.vx += ball.spin * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.vz -= 460 * dt;
        ball.z += ball.vz * dt;
        if (ball.z < 0) {
          ball.z = 0;
          ball.vz = Math.abs(ball.vz) * (ball.mode === 'spin' ? 0.64 : 0.56);
          if (ball.mode === 'spin') {
            // Authentic topspin forward kick after bounce!
            ball.vy *= 1.12;
          }
          if (ball.vz > 45) playTone(190, 0.03, 'sine', 0.035);
        }

        trail.push({ x: ball.x, y: ball.y - ball.z * 0.6, life: 0.24, mode: ball.mode });
        trail.forEach((t) => { t.life -= dt; });
        trail = trail.filter((t) => t.life > 0);

        if (ball.x - ball.r < COURT_X - 4) { ball.x = COURT_X - 4 + ball.r; ball.vx = Math.abs(ball.vx) * 0.92; ball.spin *= -0.5; }
        if (ball.x + ball.r > COURT_RIGHT + 4) { ball.x = COURT_RIGHT + 4 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.92; ball.spin *= -0.5; }

        // Player hit (Lob from back, Net Smash with 6s CD, Topspin from lateral speed!)
        const pDist = Math.hypot(ball.x - player.x, ball.y - player.y);
        if (ball.vy > 0 && pDist < player.r + ball.r + 16) {
          rally += 1;
          player.swing = 1;
          player.side = ball.x >= player.x ? 1 : -1;
          const offset = Math.max(-1, Math.min(1, (ball.x - player.x) / 30));
          const spin = Math.max(-240, Math.min(240, player.vx * 0.52));

          if (player.y < 276 && playerSmashCd <= 0) {
            playerSmashCd = SMASH_CD;
            const away = cpu.x >= 170 ? -1 : 1;
            ball.mode = 'smash';
            ball.vy = -Math.min(650, 545 + rally * 14);
            ball.vx = offset * 190 + away * 140;
            ball.vz = 42;
            ball.spin = spin * 0.6;
            flashAlpha = 0.42;
            shake = 0.18;
            crowdCheer = 1.1;
            rings.push({ x: ball.x, y: ball.y, r: 8, maxR: 75, life: 0.38, maxLife: 0.38, col: '#fde047' });
            for (let i = 0; i < 14; i++) {
              const a = randFloat() * Math.PI * 2;
              particles.push({ x: ball.x, y: ball.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, life: 0.45, col: '#fde047' });
            }
            popups.push({ x: ball.x, y: ball.y - 22, text: '🔥 SMASH A RETE!', col: '#fde047', life: 0.85 });
            playTennisHit('smash');
          } else if (player.y > 350) {
            ball.mode = 'lob';
            ball.vy = -215;
            ball.vx = offset * 155 + player.vx * 0.16;
            ball.vz = 255;
            ball.spin = spin;
            popups.push({ x: ball.x, y: ball.y - 22, text: '🌈 PALLONETTO!', col: '#7dd3fc', life: 0.85 });
            playTennisHit('lob');
          } else {
            ball.mode = Math.abs(spin) > 110 ? 'spin' : 'normal';
            ball.vy = -Math.min(475, 295 + rally * 14 + score * 5);
            ball.vx = offset * 225 + player.vx * 0.22;
            ball.vz = ball.mode === 'spin' ? 128 : 110;
            ball.spin = spin;
            if (Math.abs(spin) > 135) {
              popups.push({ x: ball.x, y: ball.y - 18, text: '🌀 TOPSPIN!', col: '#a3e635', life: 0.65 });
            }
            playTennisHit('normal');
          }
          ball.y = player.y - player.r - 2;
        }

        // CPU hit
        const cDist = Math.hypot(ball.x - cpu.x, ball.y - cpu.y);
        if (ball.vy < 0 && cDist < cpu.r + ball.r + 12 && ball.z < 52) {
          cpu.swing = 1;
          cpu.side = ball.x >= cpu.x ? 1 : -1;
          const offset = Math.max(-1, Math.min(1, (ball.x - cpu.x) / 28));
          const wasSmash = ball.mode === 'smash';

          if (wasSmash) {
            cpuStunTimer = isHard ? 2.6 : 3.4;
            cpu.y = Math.max(34, cpu.y - 14);
            shake = Math.max(shake, 0.16);
            for (let i = 0; i < 10; i++) {
              const a = randFloat() * Math.PI * 2;
              particles.push({ x: cpu.x, y: cpu.y - 10, vx: Math.cos(a) * 115, vy: Math.sin(a) * 115, life: 0.5, col: '#fde047' });
            }
            popups.push({ x: cpu.x, y: cpu.y + 24, text: '😵 CPU STORDITA!', col: '#fde047', life: 0.95 });
            playTone(210, 0.14, 'triangle', 0.08);
            ball.vy = isHard ? 235 : 195;
            ball.vx = offset * 115 + (randFloat() - 0.5) * 45;
            ball.vz = 155;
            ball.spin = 0;
            ball.mode = 'normal';
            updateHud();
          } else if (!isHard) {
            ball.vy = Math.min(400, 255 + rally * 10 + score * 4);
            ball.vx = offset * 170 + (randFloat() - 0.5) * 55;
            ball.vz = 105;
            ball.spin = 0;
            ball.mode = 'normal';
            if (cpuStunTimer > 0) ball.vy *= 0.82;
            playTennisHit('normal');
          } else {
            if (cpuStunTimer <= 0 && cpu.y > 144 && cpuSmashCd <= 0) {
              cpuSmashCd = SMASH_CD;
              ball.mode = 'smash';
              ball.vy = Math.min(580, 445 + rally * 12);
              ball.vx = offset * 220 + (player.x < 170 ? 95 : -95);
              ball.vz = 42;
              ball.spin = (randFloat() - 0.5) * 140;
              flashAlpha = 0.3;
              shake = 0.14;
              rings.push({ x: ball.x, y: ball.y, r: 8, maxR: 70, life: 0.35, maxLife: 0.35, col: '#fb7185' });
              popups.push({ x: ball.x, y: ball.y + 22, text: '💥 CPU SMASH!', col: '#fda4af', life: 0.8 });
              playTennisHit('smash');
            } else if (player.y < 290 && randFloat() < 0.48) {
              ball.mode = 'lob';
              ball.vy = 215;
              ball.vx = offset * 140 + (randFloat() - 0.5) * 70;
              ball.vz = 245;
              ball.spin = (randFloat() - 0.5) * 140;
              if (cpuStunTimer > 0) ball.vy *= 0.82;
              popups.push({ x: ball.x, y: ball.y + 22, text: '🌈 CPU PALLONETTO!', col: '#7dd3fc', life: 0.75 });
              playTennisHit('lob');
            } else {
              const cpuSpin = (randFloat() - 0.5) * 230;
              ball.mode = Math.abs(cpuSpin) > 120 ? 'spin' : 'normal';
              ball.vy = Math.min(480, 295 + rally * 13 + score * 5);
              ball.vx = offset * 195 + (player.x < 170 ? 68 : -68) + (randFloat() - 0.5) * 45;
              ball.vz = ball.mode === 'spin' ? 124 : 105;
              ball.spin = cpuSpin;
              if (cpuStunTimer > 0) ball.vy *= 0.82;
              playTennisHit('normal');
            }
          }
          ball.y = cpu.y + cpu.r + 2;
        }

        // Player scores point
        if (ball.y < -14) {
          pointCombo += 1;
          crowdCheer = 1.25;
          const base = ball.mode === 'smash' ? 3 : ball.mode === 'lob' ? 2 : 1;
          const diffMult = difficulty === 'hard' ? 2 : 1;
          const pts = (base + Math.floor((pointCombo - 1) / 2)) * diffMult;
          score += pts;
          scoreEl.textContent = score;
          if (score > Number(bestEl.textContent)) bestEl.textContent = score;
          updateHud();
          ctx.onScore(score);
          popups.push({ x: 170, y: 120, text: pointCombo >= 2 ? `ACE ×${pointCombo}! +${pts}` : `PUNTO! +${pts}`, col: '#a3e635', life: 0.95 });
          playChord([523, 659, 880], 0.16, 0.08);
          pointIndex++;serve(serveOwner !== 'player');
        }
        // CPU scores point
        if (ball.y > H + 14) {
          lives = Math.max(0, lives - 1);
          pointCombo = 0;
          updateHud();
          playTone(165, 0.2, 'sawtooth', 0.07);
          if (lives <= 0) {
            over = true;
            ctx.onScore(score);
            ctx.onGameComplete?.();
          } else {
            pointIndex++;serve(serveOwner !== 'player');
          }
        }
      }
    }

    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const rg of rings) { rg.life -= dt; rg.r = 8 + (rg.maxR - 8) * (1 - Math.max(0, rg.life / rg.maxLife)); }
    rings = rings.filter((rg) => rg.life > 0);
    for (const po of popups) { po.y -= 30 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    // ==================== RENDER ARENA & GRANDSTANDS ====================
    c2d.save();
    if (shake > 0) c2d.translate((randFloat() - 0.5) * 14 * shake * 3, (randFloat() - 0.5) * 14 * shake * 3);

    // Dark stadium apron + tiered side grandstands
    c2d.fillStyle = '#09111f';
    c2d.fillRect(0, 0, W, H);
    // Left & right bleacher steps
    c2d.fillStyle = '#132033';
    c2d.fillRect(0, 0, 31, H);
    c2d.fillRect(W - 31, 0, 31, H);
    c2d.fillStyle = '#1e293b';
    c2d.fillRect(15, 0, 16, H);
    c2d.fillRect(W - 31, 0, 16, H);
    // Sideline ad boards
    c2d.fillStyle = '#0f172a';
    c2d.fillRect(31, 0, 4, H);
    c2d.fillRect(W - 35, 0, 4, H);

    // Animated crowd spectators (sway subtly, jump on points/Smash!)
    for (const sp of spectators) {
      const jump = crowdCheer > 0
        ? Math.abs(Math.sin(ts * 0.018 + sp.ph)) * 5.2 * Math.min(1, crowdCheer)
        : Math.sin(ts * 0.003 + sp.ph) * 0.9;
      c2d.fillStyle = sp.shirt;
      c2d.beginPath(); c2d.roundRect(sp.x - 4.5, sp.y - jump, 9, 8.5, 3); c2d.fill();
      c2d.fillStyle = sp.skin;
      c2d.beginPath(); c2d.arc(sp.x, sp.y - 3 - jump, 3.2, 0, Math.PI * 2); c2d.fill();
    }

    // Hard-court surface
    c2d.fillStyle = courtGrad;
    c2d.fillRect(COURT_X, COURT_Y, COURT_W, COURT_H);

    // Subtle zone tints (net smash zone & baseline lob zone)
    c2d.fillStyle = playerSmashCd <= 0 ? 'rgba(250, 204, 21, 0.08)' : 'rgba(148, 163, 184, 0.04)';
    c2d.fillRect(COURT_X, NET_Y, COURT_W, 66);
    c2d.fillStyle = 'rgba(56, 189, 248, 0.06)';
    c2d.fillRect(COURT_X, 350, COURT_W, 50);

    // Court markings
    c2d.strokeStyle = 'rgba(255,255,255,0.82)';
    c2d.lineWidth = 2;
    c2d.strokeRect(COURT_X, COURT_Y, COURT_W, COURT_H);
    c2d.strokeStyle = 'rgba(255,255,255,0.38)';
    c2d.beginPath();
    c2d.moveTo(COURT_X, 118); c2d.lineTo(COURT_RIGHT, 118);
    c2d.moveTo(COURT_X, 302); c2d.lineTo(COURT_RIGHT, 302);
    c2d.moveTo(170, 118); c2d.lineTo(170, 302);
    c2d.stroke();

    // Net posts & crisp dashed net band
    c2d.fillStyle = '#94a3b8';
    c2d.fillRect(COURT_X - 5, NET_Y - 5, 5, 10);
    c2d.fillRect(COURT_RIGHT, NET_Y - 5, 5, 10);
    c2d.strokeStyle = 'rgba(255,255,255,0.28)';
    c2d.lineWidth = 5;
    c2d.beginPath(); c2d.moveTo(COURT_X, NET_Y + 3); c2d.lineTo(COURT_RIGHT, NET_Y + 3); c2d.stroke();
    c2d.strokeStyle = '#f8fafc'; c2d.lineWidth = 2.6;
    c2d.setLineDash([6, 4]);
    c2d.beginPath(); c2d.moveTo(COURT_X, NET_Y); c2d.lineTo(COURT_RIGHT, NET_Y); c2d.stroke();
    c2d.setLineDash([]);

    // Hard CPU smash cooldown mini pill
    if (difficulty === 'hard' && cpuSmashCd > 0) {
      c2d.font = '800 9.5px "Space Grotesk", sans-serif';
      c2d.textAlign = 'left';
      c2d.fillStyle = 'rgba(253, 164, 175, 0.85)';
      c2d.fillText(`CPU SMASH ${cpuSmashCd.toFixed(1)}s`, COURT_X + 6, NET_Y - 8);
    }

    // Slow-Mo vector power-up orb
    if (slowOrb) {
      const r = slowOrb.r + Math.sin(slowOrb.ph) * 1.6;
      drawPowerupBadge(c2d, 'clock', slowOrb.x, slowOrb.y, r);
    }

    // Upgraded athletic tennis players
    drawPlayerSprite(cpu, '#e11d48', '#fda4af', false, ts);
    if (cpuStunTimer > 0) {
      c2d.save();
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      c2d.font = '700 11px sans-serif';
      for (let i = 0; i < 3; i++) {
        const ang = ts * 0.0085 + i * ((Math.PI * 2) / 3);
        const sx = cpu.x + Math.cos(ang) * 17;
        const sy = cpu.y - 26 + Math.sin(ang) * 5;
        c2d.fillStyle = i % 2 === 0 ? '#fde047' : '#ffffff';
        c2d.fillText('★', sx, sy);
      }
      c2d.restore();
    }
    drawPlayerSprite(player, '#16a34a', '#a3e635', true, ts);

    // Interactive Serve Power Bar (player serve phase)
    if (phase === 'serve' && serveOwner === 'player' && !over) {
      const barW = 148;
      const barH = 12;
      const bx = 170 - barW / 2;
      const by = 294;
      c2d.fillStyle = 'rgba(7, 11, 20, 0.86)';
      c2d.beginPath(); c2d.roundRect(bx - 6, by - 22, barW + 12, 42, 10); c2d.fill();
      c2d.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      c2d.lineWidth = 1;
      c2d.stroke();
      c2d.font = '800 10px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillStyle = '#fde047';
      c2d.fillText('TOCCA AL MASSIMO!', 170, by - 8);
      // Track + golden sweet spot (85..100%)
      c2d.fillStyle = 'rgba(255,255,255,0.12)';
      c2d.beginPath(); c2d.roundRect(bx, by, barW, barH, 6); c2d.fill();
      c2d.fillStyle = 'rgba(250, 204, 21, 0.28)';
      c2d.beginPath(); c2d.roundRect(bx + barW * 0.85, by, barW * 0.15, barH, 4); c2d.fill();
      // Live fill
      const fillCol = servePower >= 0.85 ? '#fde047' : (servePower >= 0.5 ? '#4ade80' : '#38bdf8');
      c2d.fillStyle = fillCol;
      c2d.beginPath(); c2d.roundRect(bx, by, Math.max(4, barW * servePower), barH, 6); c2d.fill();
    }

    for (const rg of rings) {
      c2d.strokeStyle = rg.col;
      c2d.globalAlpha = Math.max(0, rg.life / rg.maxLife);
      c2d.lineWidth = 3.5;
      c2d.beginPath(); c2d.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); c2d.stroke();
    }
    c2d.globalAlpha = 1;

    // 3D ball shadow + ball + trail (translucent halo, zero shadowBlur!)
    const shScale = Math.max(0.42, 1 - ball.z * 0.008);
    c2d.fillStyle = 'rgba(0,0,0,0.34)';
    c2d.beginPath(); c2d.ellipse(ball.x, ball.y + 4, ball.r * 0.9 * shScale, ball.r * 0.45 * shScale, 0, 0, Math.PI * 2); c2d.fill();

    const drawY = ball.y - ball.z * 0.6;
    const drawR = ball.r + Math.min(7, ball.z * 0.08);
    for (const t of trail) {
      const a = Math.max(0, t.life / 0.24);
      c2d.fillStyle = t.mode === 'smash'
        ? `rgba(251, 146, 60, ${a * 0.58})`
        : t.mode === 'lob'
          ? `rgba(56, 189, 248, ${a * 0.48})`
          : `rgba(190, 242, 100, ${a * 0.42})`;
      c2d.beginPath(); c2d.arc(t.x, t.y, ball.r * a, 0, Math.PI * 2); c2d.fill();
    }
    c2d.fillStyle = ball.mode === 'smash' ? 'rgba(249, 115, 22, 0.34)' : 'rgba(190, 242, 100, 0.28)';
    c2d.beginPath(); c2d.arc(ball.x, drawY, drawR + 4, 0, Math.PI * 2); c2d.fill();
    c2d.fillStyle = ball.mode === 'smash' ? '#fb923c' : ball.mode === 'lob' ? '#7dd3fc' : '#d9f99d';
    c2d.beginPath(); c2d.arc(ball.x, drawY, drawR, 0, Math.PI * 2); c2d.fill();

    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / 0.45);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, 2.6, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;
    for (const po of popups) {
      c2d.fillStyle = po.col;
      c2d.globalAlpha = Math.max(0, po.life / 0.95);
      c2d.font = '800 15px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(po.text, po.x, po.y);
    }
    c2d.globalAlpha = 1;

    if (flashAlpha > 0) {
      c2d.fillStyle = `rgba(254, 249, 195, ${flashAlpha * 0.52})`;
      c2d.fillRect(0, 0, W, H);
    }
    c2d.restore();

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.75)';
      c2d.fillRect(0, 0, W, H);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Match finito: ${score} pt`, 170, 196);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per riprovare subito', 170, 226);
    }
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerleave', onLeave);
    canvas.removeEventListener('pointercancel', onLeave);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}

