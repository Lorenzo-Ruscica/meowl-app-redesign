import { getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 4. AIR HOCKEY NEON (Facile / Hard + 3s Anti-Stuck Respawn + Goal Combo!)
// ============================================================
export function mountHockey(stage, ctx, helpers) {
  const { create120Loop, playTone: rawTone, playChord: rawChord, randFloat } = helpers;
  // At most six effects in any rolling second, including goal chords.
  const soundTimes = [];
  const sound = (fn, ...args) => {
    const now = performance.now();
    while (soundTimes.length && now - soundTimes[0] >= 1000) soundTimes.shift();
    if (soundTimes.length >= 6) return;
    soundTimes.push(now); fn(...args);
  };
  const playTone = (...args) => sound(rawTone, ...args);
  const playChord = (...args) => sound(rawChord, ...args);
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="hk-score">0</strong></span>
      <span id="hk-cpu" class="gm-pill">CPU: 0 / 3</span>
      <span>Record: <strong id="hk-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div id="hk-diff-picker" class="tn-diff-picker">
      <span class="tn-diff-kicker">AIR HOCKEY NEON</span>
      <strong class="tn-diff-heading">Scegli la modalità</strong>
      <div class="tn-diff-grid">
        <button type="button" class="tn-diff-card is-easy" data-hk-diff="easy">
          <span class="tn-diff-icon" aria-hidden="true">🏒</span>
          <span class="tn-diff-name">Facile</span>
          <span class="tn-diff-mult">×1 pt</span>
          <span class="tn-diff-desc">CPU standard</span>
        </button>
        <button type="button" class="tn-diff-card is-hard" data-hk-diff="hard">
          <span class="tn-diff-icon" aria-hidden="true">⚡</span>
          <span class="tn-diff-name">Hard</span>
          <span class="tn-diff-mult">×2 pt</span>
          <span class="tn-diff-desc">CPU rapida e aggressiva</span>
        </button>
      </div>
    </div>
    <div id="hk-wrap" class="gm-canvas-wrap hidden">
      <canvas id="hk-canvas" width="340" height="420" class="gm-canvas"></canvas>
    </div>
    <p class="gm-hint">Muovi il disco blu! Se il disco si ferma 3s fa respawn al centro</p>
  `;

  const picker = stage.querySelector('#hk-diff-picker');
  const wrap = stage.querySelector('#hk-wrap');
  const canvas = stage.querySelector('#hk-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#hk-score');
  const cpuEl = stage.querySelector('#hk-cpu');
  const bestEl = stage.querySelector('#hk-best');

  const GOAL_W = 112;
  const GOAL_L = (canvas.width - GOAL_W) / 2;
  const GOAL_R = GOAL_L + GOAL_W;

  let difficulty = null; // 'easy' | 'hard'
  let score = 0;
  let cpuGoals = 0;
  let goalCombo = 0;
  let stuckTimer = 0;
  let respawnFlash = 0;
  let over = false;
  let player = { x: 170, y: 350, vx: 0, vy: 0, r: 22 };
  let cpu = { x: 170, y: 70, vx: 0, vy: 0, r: 22 };
  let puck = { x: 170, y: 210, vx: 0, vy: 0, r: 13 };
  let trail = [];
  let targetP = { x: 170, y: 350 };
  let popups = [];

  const updateHud = () => {
    const cTxt = goalCombo >= 2 ? ` · ×${goalCombo}` : '';
    cpuEl.textContent = `CPU: ${cpuGoals}/3${cTxt}`;
  };

  const servePuck = (towardPlayer = true) => {
    puck = {
      x: 170, y: 210,
      vx: (randFloat() - 0.5) * 150,
      vy: towardPlayer ? 180 : -180,
      r: 13
    };
    stuckTimer = 0;
    trail = [];
  };

  const reset = () => {
    score = 0; cpuGoals = 0; goalCombo = 0; stuckTimer = 0; over = false; popups = [];
    player = { x: 170, y: 350, vx: 0, vy: 0, r: 22 };
    cpu = { x: 170, y: 70, vx: 0, vy: 0, r: 22 };
    targetP = { x: 170, y: 350 };
    scoreEl.textContent = '0';
    updateHud();
    servePuck(true);
  };

  picker.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-hk-diff]');
    if (!btn) return;
    difficulty = btn.dataset.hkDiff;
    picker.classList.add('hidden');
    wrap.classList.remove('hidden');
    reset();
  });

  const onMove = (e) => {
    if (!difficulty || over) return;
    const p = getCanvasPoint(canvas, e);
    targetP.x = Math.max(player.r + 8, Math.min(canvas.width - player.r - 8, p.x));
    targetP.y = Math.max(210 + player.r + 4, Math.min(canvas.height - player.r - 8, p.y));
  };
  const onDown = (e) => {
    e.preventDefault();
    if (!difficulty) return;
    if (over) {
      // Torna alla scelta difficoltà o riavvia subito
      reset();
      return;
    }
    onMove(e);
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);

  const collideMallet = (mallet) => {
    const dx = puck.x - mallet.x;
    const dy = puck.y - mallet.y;
    const d = Math.hypot(dx, dy);
    const minD = puck.r + mallet.r;
    if (d < minD && d > 0.01) {
      const nx = dx / d, ny = dy / d;
      puck.x = Math.max(8 + puck.r, Math.min(canvas.width - 8 - puck.r, mallet.x + nx * minD));
      puck.y = Math.max(8 + puck.r, Math.min(canvas.height - 8 - puck.r, mallet.y + ny * minD));
      const sp = Math.min(560, Math.max(290, Math.hypot(puck.vx, puck.vy) * 1.05 + Math.hypot(mallet.vx, mallet.vy) * 0.45));
      puck.vx = nx * sp + mallet.vx * 0.35;
      puck.vy = ny * sp + mallet.vy * 0.35;
      playTone(460, 0.045, 'triangle', 0.055);
    }
  };

  const stopLoop = create120Loop((dt) => {
    if (!difficulty) return;
    if (respawnFlash > 0) respawnFlash = Math.max(0, respawnFlash - dt);

    if (!over) {
      const prevPx = player.x, prevPy = player.y;
      player.x += (targetP.x - player.x) * Math.min(1, dt * 24);
      player.y += (targetP.y - player.y) * Math.min(1, dt * 24);
      player.vx = (player.x - prevPx) / Math.max(0.004, dt);
      player.vy = (player.y - prevPy) / Math.max(0.004, dt);

      const isHard = difficulty === 'hard';
      const prevCx = cpu.x, prevCy = cpu.y;
      const cpuSpd = isHard ? Math.min(340, 235 + score * 9) : Math.min(230, 145 + score * 8);
      // Evita che la CPU schiacci il disco negli angoli: se il disco è fermo nell'angolo, la CPU indietreggia!
      const puckInCorner = (puck.x < 46 || puck.x > canvas.width - 46) && puck.y < 60;
      const aimX = puckInCorner ? 170 : (puck.y < 235 ? puck.x : 170);
      const aimY = puckInCorner ? 84 : (puck.y < 195 ? Math.max(46, Math.min(176, puck.y - 14)) : 68);
      const cdx = aimX - cpu.x, cdy = aimY - cpu.y;
      const cd = Math.hypot(cdx, cdy);
      if (cd > 2) {
        const step = Math.min(cd, cpuSpd * dt);
        cpu.x += (cdx / cd) * step;
        cpu.y += (cdy / cd) * step;
      }
      cpu.x = Math.max(cpu.r + 8, Math.min(canvas.width - cpu.r - 8, cpu.x));
      cpu.y = Math.max(cpu.r + 8, Math.min(196, cpu.y));
      cpu.vx = (cpu.x - prevCx) / Math.max(0.004, dt);
      cpu.vy = (cpu.y - prevCy) / Math.max(0.004, dt);

      puck.x += puck.vx * dt;
      puck.y += puck.vy * dt;
      puck.vx *= Math.pow(0.92, dt);
      puck.vy *= Math.pow(0.92, dt);

      // Anti-stuck: se la palla è quasi ferma (< 26 px/s) per più di 3 secondi -> respawn al centro!
      if (Math.hypot(puck.vx, puck.vy) < 26) {
        stuckTimer += dt;
        if (stuckTimer >= 3.0) {
          servePuck(true);
          respawnFlash = 0.7;
          popups.push({ x: 170, y: 190, text: 'RESPAWN!', col: '#38bdf8', life: 0.9 });
          playTone(620, 0.12, 'sine', 0.07);
        }
      } else {
        stuckTimer = 0;
      }

      trail.push({ x: puck.x, y: puck.y, life: 0.22 });
      trail.forEach((t) => { t.life -= dt; });
      trail = trail.filter((t) => t.life > 0);

      if (puck.x - puck.r < 8) { puck.x = 8 + puck.r; puck.vx = Math.abs(puck.vx) * 0.94; playTone(320, 0.03, 'sine', 0.04); }
      if (puck.x + puck.r > canvas.width - 8) { puck.x = canvas.width - 8 - puck.r; puck.vx = -Math.abs(puck.vx) * 0.94; playTone(320, 0.03, 'sine', 0.04); }

      const inGoalX = puck.x > GOAL_L + 4 && puck.x < GOAL_R - 4;
      if (puck.y - puck.r < 8) {
        if (inGoalX) {
          goalCombo += 1;
          const mult = isHard ? 2 : 1;
          const comboBonus = goalCombo >= 3 ? 1 : 0;
          const pts = mult + comboBonus;
          score += pts;
          scoreEl.textContent = score;
          if (score > Number(bestEl.textContent)) bestEl.textContent = score;
          updateHud();
          ctx.onScore(score);
          popups.push({ x: 170, y: 120, text: goalCombo >= 2 ? `GOL ×${goalCombo}! +${pts}` : `GOL! +${pts}`, col: '#4ade80', life: 0.95 });
          playChord([523, 659, 784], 0.16, 0.08);
          servePuck(false);
        } else {
          puck.y = 8 + puck.r; puck.vy = Math.abs(puck.vy) * 0.94;
        }
      }
      if (puck.y + puck.r > canvas.height - 8) {
        if (inGoalX) {
          cpuGoals += 1;
          goalCombo = 0;
          updateHud();
          playTone(165, 0.2, 'sawtooth', 0.07);
          if (cpuGoals >= 3) {
            over = true;
            ctx.onScore(score);
            ctx.onGameComplete?.();
          } else {
            servePuck(true);
          }
        } else {
          puck.y = canvas.height - 8 - puck.r; puck.vy = -Math.abs(puck.vy) * 0.94;
        }
      }

      collideMallet(player);
      collideMallet(cpu);
    }

    for (const po of popups) { po.y -= 28 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    c2d.fillStyle = '#070e1d';
    c2d.fillRect(0, 0, canvas.width, canvas.height);
    c2d.strokeStyle = difficulty === 'hard' ? 'rgba(244, 63, 94, 0.45)' : 'rgba(56, 189, 248, 0.35)';
    c2d.lineWidth = 4;
    c2d.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
    c2d.strokeStyle = 'rgba(255,255,255,0.12)';
    c2d.lineWidth = 2;
    c2d.beginPath(); c2d.moveTo(8, 210); c2d.lineTo(canvas.width - 8, 210); c2d.stroke();
    c2d.beginPath(); c2d.arc(170, 210, 44, 0, Math.PI * 2); c2d.stroke();

    c2d.fillStyle = 'rgba(244, 63, 94, 0.35)';
    c2d.fillRect(GOAL_L, 2, GOAL_W, 8);
    c2d.fillStyle = 'rgba(56, 189, 248, 0.35)';
    c2d.fillRect(GOAL_L, canvas.height - 10, GOAL_W, 8);

    for (const t of trail) {
      c2d.fillStyle = `rgba(250, 204, 21, ${(t.life / 0.22) * 0.45})`;
      c2d.beginPath(); c2d.arc(t.x, t.y, puck.r * (t.life / 0.22), 0, Math.PI * 2); c2d.fill();
    }
    c2d.fillStyle = respawnFlash > 0 ? '#38bdf8' : '#fde047';
    c2d.shadowColor = '#facc15'; c2d.shadowBlur = 12;
    c2d.beginPath(); c2d.arc(puck.x, puck.y, puck.r, 0, Math.PI * 2); c2d.fill();
    c2d.shadowBlur = 0;

    c2d.fillStyle = '#f43f5e';
    c2d.shadowColor = '#f43f5e'; c2d.shadowBlur = 12;
    c2d.beginPath(); c2d.arc(cpu.x, cpu.y, cpu.r, 0, Math.PI * 2); c2d.fill();
    c2d.shadowBlur = 0;
    c2d.strokeStyle = '#fda4af'; c2d.lineWidth = 3;
    c2d.beginPath(); c2d.arc(cpu.x, cpu.y, 11, 0, Math.PI * 2); c2d.stroke();

    c2d.fillStyle = '#0ea5e9';
    c2d.shadowColor = '#38bdf8'; c2d.shadowBlur = 12;
    c2d.beginPath(); c2d.arc(player.x, player.y, player.r, 0, Math.PI * 2); c2d.fill();
    c2d.shadowBlur = 0;
    c2d.strokeStyle = '#bae6fd'; c2d.lineWidth = 3;
    c2d.beginPath(); c2d.arc(player.x, player.y, 11, 0, Math.PI * 2); c2d.stroke();

    for (const po of popups) {
      c2d.fillStyle = po.col;
      c2d.globalAlpha = Math.max(0, po.life);
      c2d.font = '800 17px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(po.text, po.x, po.y);
    }
    c2d.globalAlpha = 1;

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.72)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Punteggio: ${score} pt`, 170, 196);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per riprovare subito', 170, 226);
    }
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
  };
}

