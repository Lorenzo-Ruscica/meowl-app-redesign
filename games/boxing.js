import { drawArcadePopup, getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 13. BOXING REFLEX (Pure Swipe Dodges — No Buttons, No Parry, Slow-Mo K.O.!)
// ============================================================
export function mountBoxing(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="bx-score">0</strong></span>
      <span id="bx-hud" class="gm-pill">Round 1 · 3 vite</span>
      <span>Record: <strong id="bx-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="bx-canvas" width="340" height="420" class="gm-canvas" style="touch-action:none;"></canvas>
    </div>
    <p class="gm-hint">Swipe ← → ↓ (o frecce/WASD) per schivare · Tocca l’avversario per colpire e contrattaccare!</p>
  `;

  const canvas = stage.querySelector('#bx-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#bx-score');
  const hudEl = stage.querySelector('#bx-hud');
  const bestEl = stage.querySelector('#bx-best');

  const W = canvas.width;
  const H = canvas.height;

  // Cached arena background gradient
  const arenaGrad = c2d.createLinearGradient(0, 0, 0, H);
  arenaGrad.addColorStop(0, '#050c1b');
  arenaGrad.addColorStop(0.55, '#25324b');
  arenaGrad.addColorStop(1, '#090d1a');

  const OPPONENTS = [
    { name: 'PRINCIPIANTE', skin: '#f1c27d', shorts: '#38bdf8', glove: '#ef4444', maxHp: 100 },
    { name: 'TECNICO',      skin: '#e0ac69', shorts: '#22c55e', glove: '#f97316', maxHp: 135 },
    { name: 'FANTASMA',     skin: '#c68642', shorts: '#a855f7', glove: '#ec4899', maxHp: 170 },
    { name: 'CAMPIONE',     skin: '#8d5524', shorts: '#facc15', glove: '#f43f5e', maxHp: 210 }
  ];

  // State
  let score = 0;
  let lives = 3;
  let round = 1;
  let combo = 0;
  let over = false;

  let oppSpec = OPPONENTS[0];
  let oppHp = 100;
  let oppMaxHp = 100;
  let oppHitFlash = 0;
  let oppStun = 0;
  let oppBobT = 0;
  let oppKnockX = 0;
  let oppKnockY = 0;
  let oppRot = 0;

  // Enemy attack FSM: 'idle' | 'feint' | 'windup' | 'strike' | 'recover' | 'ko'
  let aiState = 'idle';
  let aiTimer = 1.1;
  let aiAttack = null; // 'hook_l' | 'hook_r' | 'high_sweep'
  let aiFeintSide = null;
  let aiResolved = false;

  // Player action state (pure dodges: -1 left, 0 center, +1 right, 2 duck down)
  let dodgeDir = 0;
  let dodgeTimer = 0;
  let counterWindow = 0;
  let punchSide = 1;
  let punchLAnim = 0;
  let punchRAnim = 0;
  let punchCooldown = 0;

  // FX & swipe streak feedback
  let koTimer = 0;
  let shake = 0;
  let flashAlpha = 0;
  let flashRgb = '255,255,255';
  let particles = [];
  let rings = [];
  let popups = [];
  let matDrops = [];
  let swipeStreak = null; // { x1, y1, x2, y2, life, col }

  const playPunchSfx = (heavy = false) => {
    playTone(heavy ? 120 : 190, heavy ? 0.12 : 0.065, 'triangle', heavy ? 0.12 : 0.085);
    playTone(heavy ? 320 : 420, 0.04, 'sine', 0.045);
  };
  const playDodgeSfx = () => {
    playTone(340, 0.075, 'sine', 0.05);
    setTimeout(() => playTone(560, 0.08, 'sine', 0.045), 35);
  };
  const playKoBell = () => {
    playChord([880, 1318.5, 1760], 0.55, 0.075);
    setTimeout(() => playChord([880, 1318.5, 1760], 0.48, 0.06), 240);
    playTone(90, 0.42, 'triangle', 0.14);
  };

  const spawnBurst = (x, y, col, n = 10) => {
    const room = Math.max(0, 48 - particles.length);
    const cnt = Math.min(n, room);
    for (let i = 0; i < cnt; i++) {
      const a = randFloat() * Math.PI * 2;
      const sp = 55 + randFloat() * 145;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 30,
        r: 2 + randFloat() * 2.5,
        life: 0.45 + randFloat() * 0.25,
        maxLife: 0.7,
        col
      });
    }
  };

  const CRIMSON_DROPS = ['#dc2626', '#ef4444', '#b91c1c', '#f87171'];
  const spawnCrimsonSpray = (x, y, dirX, count = 10, intense = false) => {
    const room = Math.max(0, 48 - particles.length);
    const cnt = Math.min(count, room);
    const baseDir = dirX === 0 ? (randFloat() < 0.5 ? -1 : 1) : Math.sign(dirX);
    for (let i = 0; i < cnt; i++) {
      const sp = (intense ? 95 : 58) + randFloat() * (intense ? 185 : 105);
      const spread = (randFloat() - 0.5) * 1.15;
      const maxLife = intense ? 0.85 : 0.58;
      particles.push({
        x: x + (randFloat() - 0.5) * 10,
        y: y + (randFloat() - 0.5) * 10,
        vx: baseDir * Math.cos(spread) * sp + (randFloat() - 0.5) * 38,
        vy: Math.sin(spread) * sp - (intense ? 88 : 48),
        r: (intense ? 2.4 : 1.9) + randFloat() * (intense ? 2.4 : 1.6),
        life: maxLife * (0.65 + randFloat() * 0.35),
        maxLife,
        col: CRIMSON_DROPS[Math.floor(randFloat() * CRIMSON_DROPS.length)],
        droplet: true
      });
    }
    if (intense) {
      const dropCnt = count >= 20 ? 2 : 1;
      for (let i = 0; i < dropCnt; i++) {
        matDrops.push({
          x: Math.max(46, Math.min(W - 46, 170 + baseDir * (14 + randFloat() * 54) + (randFloat() - 0.5) * 30)),
          y: 280 + randFloat() * 35,
          rx: 4.5 + randFloat() * 5.5,
          ry: 1.8 + randFloat() * 2.2,
          rot: (randFloat() - 0.5) * 0.45,
          life: 0.85 + randFloat() * 0.15,
          maxLife: 1,
          col: randFloat() < 0.5 ? '#b91c1c' : '#dc2626'
        });
      }
      while (matDrops.length > 14) matDrops.shift();
    }
  };

  const updateHud = () => {
    const cTxt = combo >= 2 ? ` · 🔥×${combo}` : '';
    hudEl.textContent = `R${round} · ${Math.max(0, lives)} ${lives === 1 ? 'vita' : 'vite'}${cTxt}`;
  };

  const setupRound = (r) => {
    round = r;
    const base = OPPONENTS[Math.min(OPPONENTS.length - 1, r - 1)];
    const extraScale = r > OPPONENTS.length ? (r - OPPONENTS.length) * 35 : 0;
    oppSpec = base;
    oppMaxHp = base.maxHp + extraScale;
    oppHp = oppMaxHp;
    oppHitFlash = 0; oppStun = 0; oppKnockX = 0; oppKnockY = 0; oppRot = 0;
    aiState = 'idle'; aiTimer = 0.95; aiAttack = null; aiFeintSide = null; aiResolved = false;
    counterWindow = 0; koTimer = 0; matDrops = [];
    updateHud();
  };

  const reset = () => {
    score = 0; lives = 3; combo = 0; over = false;
    dodgeDir = 0; dodgeTimer = 0;
    punchLAnim = 0; punchRAnim = 0; punchCooldown = 0;
    shake = 0; flashAlpha = 0; particles = []; rings = []; popups = []; matDrops = []; swipeStreak = null;
    scoreEl.textContent = '0';
    setupRound(1);
  };

  const pickNextAttack = () => {
    const r = randFloat();
    const atk = r < 0.36 ? 'hook_l' : r < 0.72 ? 'hook_r' : 'high_sweep';
    // Round 2+: chance of a quick feint before real attack!
    const feintChance = round >= 2 ? Math.min(0.45, 0.16 + (round - 2) * 0.1) : 0;
    aiAttack = atk;
    aiResolved = false;
    if (atk !== 'high_sweep' && randFloat() < feintChance) {
      aiFeintSide = atk === 'hook_l' ? 'hook_r' : 'hook_l';
      aiState = 'feint';
      aiTimer = 0.24;
      playTone(250, 0.06, 'sine', 0.03);
    } else {
      aiState = 'windup';
      aiTimer = Math.max(0.42, 0.78 - (round - 1) * 0.08);
      playTone(atk === 'high_sweep' ? 210 : 290, 0.08, 'triangle', 0.045);
    }
  };

  const triggerDodge = (dir) => {
    if (over || aiState === 'ko') return;
    dodgeDir = dir; // -1 left, +1 right, 2 duck down
    dodgeTimer = 0.46;
    playTone(dir === 2 ? 230 : 280, 0.055, 'sine', 0.035);
  };

  const triggerPunch = () => {
    if (over) { reset(); return; }
    if (aiState === 'ko' || punchCooldown > 0) return;

    dodgeDir = 0; dodgeTimer = 0;
    punchCooldown = 0.15;
    punchSide = -punchSide;
    if (punchSide < 0) punchLAnim = 1; else punchRAnim = 1;

    const isCounter = counterWindow > 0;
    if (isCounter) {
      combo = Math.min(5, combo + 1);
      const dmg = Math.round((14 + (round - 1) * 2) * (1 + (combo - 1) * 0.18));
      oppHp = Math.max(0, oppHp - dmg);
      oppHitFlash = 0.15;
      oppStun = 0.22;
      oppKnockX = punchSide * 10;
      const pts = Math.round(25 * (1 + (combo - 1) * 0.35));
      score += pts;
      scoreEl.textContent = score;
      if (score > Number(bestEl.textContent)) bestEl.textContent = score;
      flashRgb = '254, 240, 138'; flashAlpha = 0.18; shake = 0.12;
      spawnBurst(170 + punchSide * 16, 152, '#fde047', 10);
      spawnCrimsonSpray(170 + punchSide * 16, 146, punchSide, 14, true);
      popups.push({ x: 170 + punchSide * 26, y: 122, text: `+${pts}`, label:'CONTRATTACCO', col: '#fde047', life: .65,total:.65 });
      playPunchSfx(true);
      updateHud();
    } else if (aiState === 'windup' || aiState === 'feint') {
      oppHp = Math.max(0, oppHp - 5);
      oppHitFlash = 0.08;
      score += 5;
      popups.push({x:170+punchSide*26,y:137,text:'+5',col:'#bae6fd',life:.45,total:.45});
      scoreEl.textContent = score;
      if (score > Number(bestEl.textContent)) bestEl.textContent = score;
      spawnBurst(170 + punchSide * 14, 158, '#cbd5e1', 5);
      spawnCrimsonSpray(170 + punchSide * 14, 150, punchSide, 6, false);
      playPunchSfx(false);
    } else if (aiState === 'idle' || aiState === 'recover') {
      oppHp = Math.max(0, oppHp - 7);
      oppHitFlash = 0.09;
      score += 8;
      popups.push({x:170+punchSide*26,y:137,text:'+8',col:'#fda4af',life:.45,total:.45});
      scoreEl.textContent = score;
      if (score > Number(bestEl.textContent)) bestEl.textContent = score;
      spawnBurst(170 + punchSide * 14, 156, '#fda4af', 6);
      spawnCrimsonSpray(170 + punchSide * 14, 148, punchSide, 6, false);
      playPunchSfx(false);
    } else {
      playTone(150, 0.06, 'sine', 0.04);
    }

    if (oppHp <= 0 && aiState !== 'ko') {
      // SLOW-MO K.O. FINISH!
      aiState = 'ko';
      koTimer = 1.65;
      counterWindow = 0;
      const koBonus = 250 + (round - 1) * 75;
      score += koBonus;
      scoreEl.textContent = score;
      if (score > Number(bestEl.textContent)) bestEl.textContent = score;
      ctx.onScore(score);
      flashRgb = '254, 240, 138'; flashAlpha = 0.16; shake = 0.17;
      rings.push(
        { x: 170, y: 155, r: 12, maxR: 64, col: '#fde047', life: 0.95, maxLife: 0.95 },
        { x: 170, y: 155, r: 4, maxR: 45, col: '#f43f5e', life: 1.05, maxLife: 1.05 }
      );
      spawnBurst(170, 150, '#fde047', 16);
      spawnCrimsonSpray(170, 144, punchSide || 1, 26, true);
      popups.push({ x: 170, y: 112, text: `+${koBonus}`, label:'K.O. · ROUND VINTO', big:true,col: '#fde047', life: .85,total:.85 });
      playKoBell();
    }
  };

  const resolveEnemyStrike = () => {
    if (aiResolved || over || aiState === 'ko') return;
    aiResolved = true;

    const dodgedRightWay =
      (aiAttack === 'hook_l' && dodgeDir === 1) ||
      (aiAttack === 'hook_r' && dodgeDir === -1) ||
      (aiAttack === 'high_sweep' && dodgeDir === 2);

    if (dodgedRightWay) {
      counterWindow = 1.4;
      combo = Math.min(5, combo + 1);
      score += aiAttack === 'high_sweep' ? 30 : 20;
      scoreEl.textContent = score;
      if (score > Number(bestEl.textContent)) bestEl.textContent = score;
      rings.push({ x: 170, y: 245, r: 10, maxR: 105, col: aiAttack === 'high_sweep' ? '#fde047' : '#38bdf8', life: 0.45, maxLife: 0.45 });

      playDodgeSfx();
      updateHud();
    } else {
      lives -= 1;
      combo = 0;
      counterWindow = 0;
      flashRgb = '239, 68, 68'; flashAlpha = 0.52; shake = 0.3;
      popups.push({ x: 170, y: 225, text: 'COLPITO!', col: '#fda4af', life: 0.85 });
      playTone(115, 0.22, 'sawtooth', 0.11);
      updateHud();
      if (lives <= 0) {
        over = true;
        ctx.onScore(score);
        ctx.onGameComplete?.();
      }
    }
  };

  // Instant zero-latency swipe detection directly on canvas (touch + PC mouse!)
  let swipeStart = null;
  let swipeFired = false;

  const onCanvasDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    swipeStart = getCanvasPoint(canvas, e);
    swipeFired = false;
  };
  const onCanvasMove = (e) => {
    if (!swipeStart || swipeFired || over) return;
    const p = getCanvasPoint(canvas, e);
    const dx = p.x - swipeStart.x;
    const dy = p.y - swipeStart.y;
    if (Math.hypot(dx, dy) >= 24) {
      swipeFired = true;
      let col = '#7dd3fc';
      if (Math.abs(dx) >= Math.abs(dy)) {
        triggerDodge(dx > 0 ? 1 : -1);
      } else if (dy > 0) {
        col = '#fde047';
        triggerDodge(2); // duck down!
      } else {
        col = '#fda4af';
        triggerPunch(); // quick swipe up uppercut!
      }
      swipeStreak = { x1: swipeStart.x, y1: swipeStart.y, x2: p.x, y2: p.y, life: 0.24, col };
    }
  };
  const onCanvasUp = () => {
    if (!swipeStart) return;
    const wasTap = !swipeFired;
    swipeStart = null;
    swipeFired = false;
    if (wasTap && !over) triggerPunch();
  };

  const onKeyDown = (e) => {
    if (!stage.isConnected || e.repeat) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') triggerDodge(-1);
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') triggerDodge(1);
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') triggerDodge(2);
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.code === 'Space') {
      if (e.code === 'Space') e.preventDefault();
      triggerPunch();
    }
  };

  canvas.addEventListener('pointerdown', onCanvasDown);
  canvas.addEventListener('pointermove', onCanvasMove);
  window.addEventListener('pointerup', onCanvasUp);
  window.addEventListener('pointercancel', onCanvasUp);
  window.addEventListener('keydown', onKeyDown);

  reset();

  const stopLoop = create120Loop((dt, ts) => {
    const simDt = aiState === 'ko' ? dt * 0.22 : dt;
    oppBobT += simDt * 3.8;
    if (oppHitFlash > 0) oppHitFlash = Math.max(0, oppHitFlash - dt);
    if (oppStun > 0) oppStun = Math.max(0, oppStun - dt);
    if (punchLAnim > 0) punchLAnim = Math.max(0, punchLAnim - dt * 6.5);
    if (punchRAnim > 0) punchRAnim = Math.max(0, punchRAnim - dt * 6.5);
    if (punchCooldown > 0) punchCooldown = Math.max(0, punchCooldown - dt);
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 2.1);
    if (swipeStreak) {
      swipeStreak.life -= dt;
      if (swipeStreak.life <= 0) swipeStreak = null;
    }

    oppKnockX += (0 - oppKnockX) * Math.min(1, dt * 11);

    if (dodgeTimer > 0) {
      dodgeTimer = Math.max(0, dodgeTimer - dt);
      if (dodgeTimer <= 0) dodgeDir = 0;
    }
    if (counterWindow > 0 && !over) {
      const prev = counterWindow;
      counterWindow = Math.max(0, counterWindow - dt);
      if (prev > 0 && counterWindow === 0) {
        ctx.onScore(score);
      }
    }

    // Enemy FSM
    if (!over) {
      if (aiState === 'ko') {
        koTimer -= dt;
        oppKnockY = Math.min(55, oppKnockY + dt * 68);
        oppRot = Math.min(0.45, oppRot + dt * 0.55);
        if (koTimer <= 0) {
          lives = Math.min(3, lives + 1);
          setupRound(round + 1);
        }
      } else {
        aiTimer -= dt;
        if (aiState === 'idle' && aiTimer <= 0) {
          if (counterWindow <= 0) pickNextAttack();
          else aiTimer = 0.25;
        } else if (aiState === 'feint' && aiTimer <= 0) {
          aiState = 'windup';
          aiTimer = Math.max(0.42, 0.72 - (round - 1) * 0.07);
          playTone(290, 0.07, 'triangle', 0.045);
        } else if (aiState === 'windup' && aiTimer <= 0) {
          aiState = 'strike';
          aiTimer = 0.2;
          resolveEnemyStrike();
        } else if (aiState === 'strike' && aiTimer <= 0) {
          aiState = 'recover';
          aiTimer = counterWindow > 0 ? 1.25 : 0.65;
        } else if (aiState === 'recover' && aiTimer <= 0) {
          aiState = 'idle';
          aiTimer = Math.max(0.48, 0.92 - (round - 1) * 0.08);
          aiAttack = null;
        }
      }
    }

    for (const pt of particles) { pt.vy += 320 * simDt; pt.x += pt.vx * simDt; pt.y += pt.vy * simDt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const md of matDrops) { md.life -= dt * 0.12; }
    matDrops = matDrops.filter((md) => md.life > 0);
    for (const rg of rings) { rg.life -= dt; rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 6.5); }
    rings = rings.filter((rg) => rg.life > 0);
    for (const po of popups) { po.y -= 28 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0).slice(-3);

    // ==================== RENDER ARENA ====================
    c2d.save();
    if (shake > 0) {
      c2d.translate((randFloat() - 0.5) * 14 * shake * 2.2, (randFloat() - 0.5) * 14 * shake * 2.2);
    }

    c2d.fillStyle = arenaGrad;
    c2d.fillRect(0, 0, W, H);

    // Arena gantry and discreet crowd lights: a premium indoor ring.
    c2d.fillStyle='#101d31';c2d.fillRect(0,10,W,24);
    for(let i=0;i<9;i++){c2d.fillStyle=i%2?'#a4d8ff':'#f1bb9c';c2d.beginPath();c2d.roundRect(9+i*38,17,20,5,2);c2d.fill();}
    for(let i=0;i<36;i++){const x=(i*47)%W,y=52+(i*29)%65;c2d.fillStyle=i%3?'rgba(130,163,211,.13)':'rgba(239,184,180,.21)';c2d.beginPath();c2d.arc(x,y,1.3,0,Math.PI*2);c2d.fill();}
    // Overhead ring spotlights
    c2d.fillStyle = 'rgba(244, 63, 94, 0.06)';
    c2d.beginPath(); c2d.moveTo(60, 0); c2d.lineTo(135, 310); c2d.lineTo(25, 310); c2d.closePath(); c2d.fill();
    c2d.fillStyle = 'rgba(56, 189, 248, 0.06)';
    c2d.beginPath(); c2d.moveTo(280, 0); c2d.lineTo(315, 310); c2d.lineTo(205, 310); c2d.closePath(); c2d.fill();

    // Perspective boxing ring ropes
    c2d.strokeStyle = 'rgba(244, 63, 94, 0.42)';
    c2d.lineWidth = 3;
    [138, 178, 218].forEach((ry) => {
      c2d.beginPath(); c2d.moveTo(0, ry); c2d.lineTo(W, ry); c2d.stroke();
    });
    // Ring mat floor
    const mat=c2d.createLinearGradient(0,268,0,H);mat.addColorStop(0,'#24364d');mat.addColorStop(1,'#101b2c');c2d.fillStyle=mat;
    c2d.beginPath(); c2d.moveTo(0, 268); c2d.lineTo(W, 268); c2d.lineTo(W, H); c2d.lineTo(0, H); c2d.closePath(); c2d.fill();
    c2d.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    c2d.lineWidth = 2;
    c2d.beginPath(); c2d.moveTo(0, 268); c2d.lineTo(W, 268); c2d.stroke();

    c2d.strokeStyle='rgba(144,206,245,.14)';c2d.lineWidth=1;
    for(let i=-3;i<=3;i++){c2d.beginPath();c2d.moveTo(W/2+i*19,268);c2d.lineTo(W/2+i*85,H);c2d.stroke();}
    c2d.beginPath();c2d.ellipse(W/2,340,86,24,0,0,Math.PI*2);c2d.stroke();
    // Subtle fading crimson splashes on the ring mat
    for (const md of matDrops) {
      c2d.fillStyle = md.col;
      c2d.globalAlpha = Math.max(0, (md.life / md.maxLife) * 0.52);
      c2d.beginPath();
      c2d.ellipse(md.x, md.y, md.rx, md.ry, md.rot, 0, Math.PI * 2);
      c2d.fill();
    }
    c2d.globalAlpha = 1;

    // Golden counter glow behind opponent
    if (counterWindow > 0 && aiState !== 'ko') {
      c2d.fillStyle = 'rgba(253, 224, 71, 0.14)';
      c2d.beginPath(); c2d.arc(170, 175, 92 + Math.sin(ts * 0.025) * 6, 0, Math.PI * 2); c2d.fill();
    }

    // Opponent HP bar
    const hpPct = oppMaxHp > 0 ? oppHp / oppMaxHp : 0;
    c2d.fillStyle = 'rgba(15, 23, 42, 0.85)';
    c2d.beginPath(); c2d.roundRect(24, 14, 292, 16, 8); c2d.fill();
    c2d.fillStyle = hpPct > 0.45 ? '#f43f5e' : hpPct > 0.2 ? '#f59e0b' : '#fde047';
    c2d.beginPath(); c2d.roundRect(26, 16, Math.max(0, 288 * hpPct), 12, 6); c2d.fill();
    c2d.fillStyle = '#f8fafc';
    c2d.font = '800 10.5px "Space Grotesk", sans-serif';
    c2d.textAlign = 'center';
    c2d.fillText(`ROUND ${round} · ${oppSpec.name} (${oppHp}/${oppMaxHp})`, 170, 44);

    // Draw Opponent Boxer
    const ox = 170 + oppKnockX + Math.sin(oppBobT * 0.8) * (aiState === 'idle' ? 7 : 2);
    const oy = 186 + oppKnockY + Math.abs(Math.sin(oppBobT)) * 5;
    c2d.save();
    c2d.translate(ox, oy);
    c2d.rotate(oppRot);

    // Torso / shorts
    c2d.fillStyle = oppSpec.shorts;
    c2d.beginPath(); c2d.roundRect(-38, 42, 76, 48, 12); c2d.fill();
    c2d.fillStyle = oppHitFlash > 0 ? '#ffffff' : oppSpec.skin;
    c2d.beginPath(); c2d.roundRect(-42, -16, 84, 62, 22); c2d.fill();

    // Head
    c2d.fillStyle = oppHitFlash > 0 ? '#ffffff' : oppSpec.skin;
    c2d.beginPath(); c2d.arc(0, -40, 28, 0, Math.PI * 2); c2d.fill();
    // Hair / headband
    c2d.fillStyle = oppSpec.shorts;
    c2d.fillRect(-26, -54, 52, 7);
    // Eyes
    c2d.fillStyle = '#0f172a';
    if (aiState === 'ko' || oppStun > 0) {
      c2d.font = '900 12px Inter, sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText('×  ×', 0, -35);
    } else {
      c2d.beginPath(); c2d.arc(-10, -38, 3.2, 0, Math.PI * 2); c2d.arc(10, -38, 3.2, 0, Math.PI * 2); c2d.fill();
    }

    // Progressive arcade facial damage (bruises, lip trickle, bandage)
    if (hpPct < 0.72) {
      c2d.fillStyle = 'rgba(159, 18, 57, 0.42)';
      c2d.beginPath();
      c2d.ellipse(-12, -29, 7, 4.2, -0.2, 0, Math.PI * 2);
      c2d.fill();
      c2d.strokeStyle = '#dc2626';
      c2d.lineWidth = 1.8;
      c2d.lineCap = 'round';
      c2d.beginPath();
      c2d.moveTo(9, -31);
      c2d.lineTo(15, -28);
      c2d.stroke();
    }
    if (hpPct < 0.38) {
      c2d.fillStyle = 'rgba(136, 19, 55, 0.48)';
      c2d.beginPath();
      c2d.ellipse(12, -46, 6.5, 3.6, 0.18, 0, Math.PI * 2);
      c2d.fill();
      c2d.strokeStyle = '#dc2626';
      c2d.lineWidth = 2.2;
      c2d.lineCap = 'round';
      c2d.beginPath();
      c2d.moveTo(4, -25);
      c2d.lineTo(5, -18);
      c2d.stroke();
      c2d.fillStyle = '#ef4444';
      c2d.beginPath();
      c2d.arc(5, -17, 1.8, 0, Math.PI * 2);
      c2d.fill();
      c2d.save();
      c2d.translate(-11, -30);
      c2d.rotate(-0.22);
      c2d.fillStyle = '#f8fafc';
      c2d.fillRect(-6, -2.2, 12, 4.4);
      c2d.fillRect(-2.2, -6, 4.4, 12);
      c2d.restore();
    }

    // Spinning stars during KO
    if (aiState === 'ko') {
      c2d.fillStyle = '#fde047';
      for (let i = 0; i < 4; i++) {
        const a = ts * 0.008 + (i * Math.PI) / 2;
        c2d.beginPath(); c2d.arc(Math.cos(a) * 34, -72 + Math.sin(a) * 8, 4, 0, Math.PI * 2); c2d.fill();
      }
    }

    // Enemy Gloves (with telegraph windup!)
    const activeSide = aiState === 'feint' ? aiFeintSide : aiAttack;
    let lgx = -52, lgy = -4, lgr = 20;
    let rgx = 52, rgy = -4, rgr = 20;
    let lGlow = false, rGlow = false;

    if (aiState === 'windup' || aiState === 'feint') {
      if (activeSide === 'hook_l') { lgx = -76; lgy = -22; lgr = 24; lGlow = true; }
      else if (activeSide === 'hook_r') { rgx = 76; rgy = -22; rgr = 24; rGlow = true; }
      else if (activeSide === 'high_sweep') { lgx = -62; lgy = -42; rgx = 62; rgy = -42; lgr = 24; rgr = 24; lGlow = true; rGlow = true; }
    } else if (aiState === 'strike') {
      if (aiAttack === 'hook_l') { lgx = -8; lgy = 56; lgr = 34; lGlow = true; }
      else if (aiAttack === 'hook_r') { rgx = 8; rgy = 56; rgr = 34; rGlow = true; }
      else if (aiAttack === 'high_sweep') { lgx = -38; lgy = 24; rgx = 38; rgy = 24; lgr = 34; rgr = 34; lGlow = true; rGlow = true; }
    }

    const drawGlove = (x, y, r, col, glow, glowCol) => {
      if (glow) {
        c2d.globalAlpha = 0.35;
        c2d.fillStyle = glowCol;
        c2d.beginPath(); c2d.arc(x, y, r + 9, 0, Math.PI * 2); c2d.fill();
        c2d.globalAlpha = 1;
      }
      const leather=c2d.createRadialGradient(x-r*.35,y-r*.38,r*.08,x,y,r);leather.addColorStop(0,'#fff2e4');leather.addColorStop(.17,col);leather.addColorStop(.78,col);leather.addColorStop(1,'#152033');
      c2d.fillStyle=leather;c2d.beginPath();c2d.ellipse(x,y,r,r*.91,-.12,0,Math.PI*2);c2d.fill();
      c2d.strokeStyle='rgba(255,255,255,.28)';c2d.lineWidth=1.2;c2d.stroke();
      c2d.strokeStyle='rgba(8,15,28,.42)';c2d.lineWidth=2;c2d.beginPath();c2d.arc(x,y,r*.73,.15,2.25);c2d.stroke();
    };
    const eGlowCol = aiAttack === 'high_sweep' ? '#ef4444' : '#fde047';
    drawGlove(lgx, lgy, lgr, oppSpec.glove, lGlow, eGlowCol);
    drawGlove(rgx, rgy, rgr, oppSpec.glove, rGlow, eGlowCol);
    c2d.restore();

    // Compact animated directional cue, away from the opponent and glove targets.
    if (aiState === 'windup' && !over) {
      const dir=aiAttack==='hook_l'?1:aiAttack==='hook_r'?-1:0;
      const col=dir?'#7dd3fc':'#fde047', pulse=(ts%460)/460;
      c2d.save();c2d.textAlign='center';c2d.fillStyle=col;c2d.font='900 11px "Space Grotesk",sans-serif';
      c2d.shadowColor='#080c18';c2d.shadowBlur=5;
      c2d.fillText(dir===1?'SWIPE A DESTRA':dir===-1?'SWIPE A SINISTRA':'SWIPE IN BASSO',170,265);
      c2d.translate(170+(dir?dir*pulse*12:0),239+(dir?0:pulse*7));c2d.rotate(dir===1?0:dir===-1?Math.PI:Math.PI/2);
      c2d.strokeStyle=col;c2d.lineCap='round';c2d.lineJoin='round';
      for(let i=0;i<3;i++){c2d.globalAlpha=.35+i*.32;c2d.lineWidth=2.5;c2d.beginPath();c2d.moveTo(-19+i*10,-6);c2d.lineTo(-13+i*10,0);c2d.lineTo(-19+i*10,6);c2d.stroke();}
      c2d.restore();
    } else if (counterWindow > 0 && aiState !== 'ko' && !over) {
      c2d.save();const p=Math.min(1,counterWindow/1.4);
      c2d.textAlign='center';c2d.shadowColor='#030712';c2d.shadowBlur=5;
      c2d.fillStyle='#fde047';c2d.font='900 12px "Space Grotesk",sans-serif';c2d.fillText('SCHIVATA! · CONTRATTACCA',170,258);
      c2d.fillRect(170-35*p,264,70*p,2);c2d.restore();
    }

    // First-person player boxing gloves at bottom (lean left/right or duck down!)
    const pShiftX = (dodgeDir === -1 || dodgeDir === 1) ? dodgeDir * 62 : 0;
    const pDuckY = dodgeDir === 2 ? 44 : 0;
    const lPunchY = -punchLAnim * 168;
    const lPunchX = punchLAnim * 48;
    const rPunchY = -punchRAnim * 168;
    const rPunchX = -punchRAnim * 48;
    const pCol = counterWindow > 0 ? '#facc15' : '#38bdf8';
    drawGlove(94 + pShiftX + lPunchX, 368 + pDuckY + lPunchY, 34 - punchLAnim * 8, pCol, counterWindow > 0, '#fde047');
    drawGlove(246 + pShiftX + rPunchX, 368 + pDuckY + rPunchY, 34 - punchRAnim * 8, pCol, counterWindow > 0, '#fde047');

    // Tactile swipe trail line
    if (swipeStreak) {
      c2d.save();
      c2d.globalAlpha = Math.max(0, swipeStreak.life / 0.24);
      c2d.strokeStyle = swipeStreak.col;
      c2d.lineWidth = 4;
      c2d.lineCap = 'round';
      c2d.beginPath();
      c2d.moveTo(swipeStreak.x1, swipeStreak.y1);
      c2d.lineTo(swipeStreak.x2, swipeStreak.y2);
      c2d.stroke();
      c2d.restore();
    }

    // Rings & particles
    for (const rg of rings) {
      c2d.strokeStyle = rg.col;
      c2d.globalAlpha = Math.max(0, rg.life / rg.maxLife);
      c2d.lineWidth = 3.5;
      c2d.beginPath(); c2d.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); c2d.stroke();
    }
    c2d.globalAlpha = 1;
    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.droplet) {
        const speed = Math.hypot(pt.vx, pt.vy);
        const stretch = Math.min(2.8, 1.2 + speed * 0.006);
        c2d.save();
        c2d.translate(pt.x, pt.y);
        c2d.rotate(Math.atan2(pt.vy, pt.vx));
        c2d.beginPath();
        c2d.ellipse(0, 0, pt.r * stretch, pt.r * 0.72, 0, 0, Math.PI * 2);
        c2d.fill();
        c2d.restore();
      } else {
        c2d.beginPath(); c2d.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); c2d.fill();
      }
    }
    c2d.globalAlpha = 1;
    for (const po of popups) drawArcadePopup(c2d,po,W);

    if (flashAlpha > 0) {
      c2d.fillStyle = `rgba(${flashRgb}, ${flashAlpha})`;
      c2d.fillRect(0, 0, W, H);
    }
    c2d.restore();

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.78)';
      c2d.fillRect(0, 0, W, H);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '800 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Round ${round} · ${score} pt`, W / 2, 194);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per tornare sul ring', W / 2, 224);
    }
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onCanvasDown);
    canvas.removeEventListener('pointermove', onCanvasMove);
    window.removeEventListener('pointerup', onCanvasUp);
    window.removeEventListener('pointercancel', onCanvasUp);
    window.removeEventListener('keydown', onKeyDown);
  };
}

