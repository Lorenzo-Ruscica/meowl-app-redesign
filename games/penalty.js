import { getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 2. RIGORI PRO (Accurate Aiming Reticle + Curve + Goal Combo!)
// ============================================================
export function mountPenalty(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="pn-score">0</strong></span>
      <span id="pn-lives" class="gm-pill">3 vite</span>
      <span>Record: <strong id="pn-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="pn-canvas" width="340" height="420" class="gm-canvas"></canvas>
    </div>
    <p class="gm-hint">Trascina dal pallone verso il punto della porta dove vuoi tirare! Incrocio = +3 pt</p>
  `;

  const canvas = stage.querySelector('#pn-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#pn-score');
  const livesEl = stage.querySelector('#pn-lives');
  const bestEl = stage.querySelector('#pn-best');

  const GOAL = { left: 42, right: 298, top: 72, bottom: 196 };
  let score = 0;
  let lives = 3;
  let goalCombo = 0;
  let over = false;
  let phase = 'aim';
  let phaseTimer = 0;
  let resultBanner = '';
  let resultColor = '#4ade80';

  let ball = { x: 170, y: 356, r: 17, startX: 170, startY: 356, targetX: 170, targetY: 130, curve: 0, t: 0, rot: 0 };
  let keeper = { x: 170, y: 162, targetX: 170, diveDir: 0 };
  let dragging = false;
  let dragPts = [];
  let previewAim = null;
  let particles = [];

  const updateHud = () => {
    const cTxt = goalCombo >= 2 ? ` · Combo ×${goalCombo}` : '';
    livesEl.textContent = `${Math.max(0, lives)} ${lives === 1 ? 'vita' : 'vite'}${cTxt}`;
  };

  // Calcolo preciso e intuitivo del bersaglio in porta dal drag
  const computeAim = (pts) => {
    const first = pts[0];
    const last = pts[pts.length - 1];
    const mid = pts[Math.floor(pts.length / 2)];
    const dy = first.y - last.y;
    const dx = last.x - first.x;
    if (dy < 16) return null;
    // Proiezione lineare naturale dentro l'area porta (con piccolo margine fuori se esageri tantissimo)
    const ratio = Math.min(1.18, dy / 170);
    const tx = Math.max(26, Math.min(314, 170 + dx * 1.15));
    const ty = Math.max(58, Math.min(GOAL.bottom - 10, GOAL.bottom - 12 - ratio * (GOAL.bottom - GOAL.top - 14)));
    const curve = Math.max(-42, Math.min(42, (mid.x - (first.x + last.x) / 2) * 1.1));
    return { tx, ty, curve };
  };

  const resetShot = () => {
    phase = 'aim';
    ball = { x: 170, y: 356, r: 17, startX: 170, startY: 356, targetX: 170, targetY: 130, curve: 0, t: 0, rot: 0 };
    keeper = { x: 170, y: 162, targetX: 170, diveDir: 0 };
    dragPts = [];
    previewAim = null;
  };

  const reset = () => {
    score = 0; lives = 3; goalCombo = 0; over = false; particles = [];
    scoreEl.textContent = '0';
    updateHud();
    resetShot();
  };

  const onDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    if (phase !== 'aim') return;
    const p = getCanvasPoint(canvas, e);
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < 95) {
      dragging = true;
      dragPts = [p];
      previewAim = null;
    }
  };
  const onMove = (e) => {
    if (!dragging) return;
    dragPts.push(getCanvasPoint(canvas, e));
    previewAim = computeAim(dragPts);
  };
  const onUp = () => {
    if (!dragging || phase !== 'aim') return;
    dragging = false;
    const aim = computeAim(dragPts);
    previewAim = null;
    if (!aim) return;

    ball.targetX = aim.tx;
    ball.targetY = aim.ty;
    ball.curve = aim.curve;
    ball.t = 0;
    phase = 'shot';

    // Portiere AI più reattivo: indovina spesso i tiri poco angolati, gli incroci restano battibili!
    const guessAcc = Math.min(0.66, 0.36 + score * 0.018);
    if (randFloat() < guessAcc) {
      keeper.targetX = Math.max(GOAL.left + 24, Math.min(GOAL.right - 24, aim.tx + (randFloat() - 0.5) * 32));
    } else {
      keeper.targetX = GOAL.left + 32 + randFloat() * (GOAL.right - GOAL.left - 64);
    }
    keeper.diveDir = Math.sign(keeper.targetX - keeper.x);
    playTone(185, 0.09, 'triangle', 0.08);
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  reset();
  const stopLoop = create120Loop((dt, ts) => {
    if (phase === 'shot') {
      ball.t = Math.min(1, ball.t + dt * 2.25);
      const t = ball.t;
      const omt = 1 - t;
      const ctrlX = (ball.startX + ball.targetX) / 2 + ball.curve;
      const ctrlY = (ball.startY + ball.targetY) / 2 - 36;
      ball.x = omt * omt * ball.startX + 2 * omt * t * ctrlX + t * t * ball.targetX;
      ball.y = omt * omt * ball.startY + 2 * omt * t * ctrlY + t * t * ball.targetY;
      ball.r = 17 - t * 6.5;
      ball.rot += dt * (8 + Math.abs(ball.curve) * 0.15);

      keeper.x += (keeper.targetX - keeper.x) * Math.min(1, dt * 8.4);

      if (ball.t >= 1) {
        const insideGoal = ball.x > GOAL.left + 6 && ball.x < GOAL.right - 6 && ball.y > GOAL.top + 6 && ball.y < GOAL.bottom;
        const saved = insideGoal && Math.abs(ball.x - keeper.x) < 38 && Math.abs(ball.y - (keeper.y - 4)) < 48;
        if (insideGoal && !saved) {
          goalCombo += 1;
          const isTopBins = ball.y < GOAL.top + 40 && (ball.x < GOAL.left + 58 || ball.x > GOAL.right - 58);
          const basePts = isTopBins ? 3 : 1;
          const comboExtra = Math.floor((goalCombo - 1) / 2);
          const pts = basePts + comboExtra;
          score += pts;
          scoreEl.textContent = score;
          if (score > Number(bestEl.textContent)) bestEl.textContent = score;
          updateHud();
          ctx.onScore(score);
          resultBanner = isTopBins
            ? `INCROCIO! +${pts}`
            : (goalCombo >= 3 ? `GOL ×${goalCombo}! +${pts}` : `GOOOOL! +${pts}`);
          resultColor = isTopBins ? '#fde047' : '#4ade80';
          for (let i = 0; i < 18; i++) {
            const a = randFloat() * Math.PI * 2;
            particles.push({ x: ball.x, y: ball.y, vx: Math.cos(a) * (60 + randFloat() * 120), vy: Math.sin(a) * (60 + randFloat() * 120), life: 0.65, col: resultColor });
          }
          playChord(isTopBins ? [523, 659, 784, 1046] : [523, 659, 784], 0.18, 0.08);
        } else {
          lives = Math.max(0, lives - 1);
          goalCombo = 0;
          updateHud();
          resultBanner = saved ? 'PARATA!' : 'FUORI!';
          resultColor = '#fb7185';
          playTone(160, 0.2, 'sawtooth', 0.07);
        }
        phase = 'result';
        phaseTimer = 0.9;
      }
    } else if (phase === 'result') {
      phaseTimer -= dt;
      if (phaseTimer <= 0) {
        if (lives <= 0) {
          over = true;
          ctx.onScore(score);
          ctx.onGameComplete?.();
        } else {
          resetShot();
        }
      }
    }

    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);

    const sky = c2d.createLinearGradient(0, 0, 0, 196);
    sky.addColorStop(0, '#091021');
    sky.addColorStop(1, '#142038');
    c2d.fillStyle = sky;
    c2d.fillRect(0, 0, canvas.width, 196);

    for (let i = 0; i < 6; i++) {
      c2d.fillStyle = i % 2 === 0 ? '#14532d' : '#166534';
      c2d.fillRect(0, 196 + i * 38, canvas.width, 38);
    }
    c2d.strokeStyle = 'rgba(255,255,255,0.4)';
    c2d.lineWidth = 2;
    c2d.strokeRect(26, 196, 288, 120);
    c2d.fillStyle = '#fff';
    c2d.beginPath(); c2d.arc(170, 356, 3.5, 0, Math.PI * 2); c2d.fill();

    // Goal net
    c2d.fillStyle = 'rgba(255,255,255,0.06)';
    c2d.fillRect(GOAL.left, GOAL.top, GOAL.right - GOAL.left, GOAL.bottom - GOAL.top);
    c2d.strokeStyle = 'rgba(255,255,255,0.16)';
    c2d.lineWidth = 1;
    for (let x = GOAL.left + 16; x < GOAL.right; x += 16) {
      c2d.beginPath(); c2d.moveTo(x, GOAL.top); c2d.lineTo(x, GOAL.bottom); c2d.stroke();
    }
    for (let y = GOAL.top + 16; y < GOAL.bottom; y += 16) {
      c2d.beginPath(); c2d.moveTo(GOAL.left, y); c2d.lineTo(GOAL.right, y); c2d.stroke();
    }
    // Top-bins golden zones
    c2d.fillStyle = 'rgba(250, 204, 21, 0.16)';
    c2d.fillRect(GOAL.left + 4, GOAL.top + 4, 52, 34);
    c2d.fillRect(GOAL.right - 56, GOAL.top + 4, 52, 34);

    c2d.strokeStyle = '#f8fafc';
    c2d.lineWidth = 5;
    c2d.beginPath();
    c2d.moveTo(GOAL.left, GOAL.bottom);
    c2d.lineTo(GOAL.left, GOAL.top);
    c2d.lineTo(GOAL.right, GOAL.top);
    c2d.lineTo(GOAL.right, GOAL.bottom);
    c2d.stroke();

    // Live aiming reticle inside the goal while dragging!
    if (dragging && previewAim) {
      const inG = previewAim.tx > GOAL.left + 6 && previewAim.tx < GOAL.right - 6 && previewAim.ty > GOAL.top + 6;
      const col = inG ? '#fde047' : '#fb7185';
      c2d.strokeStyle = col;
      c2d.lineWidth = 2.2;
      c2d.setLineDash([5, 4]);
      c2d.beginPath();
      c2d.moveTo(ball.x, ball.y);
      c2d.quadraticCurveTo((ball.x + previewAim.tx) / 2 + previewAim.curve, (ball.y + previewAim.ty) / 2 - 36, previewAim.tx, previewAim.ty);
      c2d.stroke();
      c2d.setLineDash([]);
      c2d.beginPath(); c2d.arc(previewAim.tx, previewAim.ty, 11, 0, Math.PI * 2); c2d.stroke();
      c2d.beginPath(); c2d.arc(previewAim.tx, previewAim.ty, 3, 0, Math.PI * 2); c2d.fillStyle = col; c2d.fill();
    }

    // Goalkeeper
    c2d.save();
    c2d.translate(keeper.x, keeper.y);
    if (phase !== 'aim') c2d.rotate(keeper.diveDir * 0.42);
    c2d.fillStyle = '#ef4444';
    c2d.beginPath(); c2d.roundRect(-14, -22, 28, 38, 8); c2d.fill();
    c2d.fillStyle = '#fde68a';
    c2d.beginPath(); c2d.arc(0, -32, 11, 0, Math.PI * 2); c2d.fill();
    c2d.fillStyle = '#38bdf8';
    c2d.beginPath(); c2d.arc(-22, -10, 7, 0, Math.PI * 2); c2d.arc(22, -10, 7, 0, Math.PI * 2); c2d.fill();
    c2d.restore();

    // Football
    c2d.save();
    c2d.translate(ball.x, ball.y);
    c2d.rotate(ball.rot);
    if (goalCombo >= 3) { c2d.shadowColor = '#facc15'; c2d.shadowBlur = 16; }
    c2d.fillStyle = '#f8fafc';
    c2d.beginPath(); c2d.arc(0, 0, ball.r, 0, Math.PI * 2); c2d.fill();
    c2d.shadowBlur = 0;
    c2d.fillStyle = '#1e293b';
    c2d.beginPath(); c2d.arc(0, 0, ball.r * 0.36, 0, Math.PI * 2); c2d.fill();
    c2d.restore();

    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / 0.65);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, 3, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;

    if (phase === 'result') {
      c2d.fillStyle = resultColor;
      c2d.font = '800 26px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(resultBanner, 170, 274);
    }
    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.68)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Rigori finiti: ${score} pt`, 170, 196);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per riprovare subito', 170, 226);
    }
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
  };
}

