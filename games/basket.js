import { getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 1. BASKET FLICK (Fixed lives bug + Swish & Make Combo)
// ============================================================
export function mountBasket(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="bk-score">0</strong></span>
      <span id="bk-lives" class="gm-pill">5 vite</span>
      <span>Record: <strong id="bk-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="bk-canvas" width="340" height="420" class="gm-canvas"></canvas>
    </div>
    <p class="gm-hint">Flick verso il canestro: la traiettoria assistita ti aiuta! Swish consecutivi = combo fiamma</p>
  `;

  const canvas = stage.querySelector('#bk-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#bk-score');
  const livesEl = stage.querySelector('#bk-lives');
  const bestEl = stage.querySelector('#bk-best');

  const bgGrad = c2d.createLinearGradient(0, 0, 0, canvas.height);
  bgGrad.addColorStop(0, '#0d1328');
  bgGrad.addColorStop(1, '#1d142c');

  let score = 0;
  let lives = 5;
  let swishCombo = 0;
  let makeCombo = 0;
  let over = false;
  let hoopX = 170;
  const hoopY = 128;
  const hoopW = 104;
  let hoopVx = 0;
  let netWave = 0;

  let ball = null;
  let dragging = false;
  let dragStart = null;
  let dragCurr = null;
  let particles = [];
  let popups = [];

  const updateHud = () => {
    const cTxt = makeCombo >= 2 ? ` · ×${makeCombo}` : '';
    livesEl.textContent = `${Math.max(0, lives)} ${lives === 1 ? 'vita' : 'vite'}${cTxt}`;
  };

  const spawnBall = () => {
    const startX = score >= 12 ? 110 + randFloat() * 120 : 170;
    ball = {
      x: startX, y: 362, vx: 0, vy: 0, r: 17,
      inFlight: false, scored: false, hitRim: false, rot: 0
    };
  };

  const reset = () => {
    score = 0; lives = 5; swishCombo = 0; makeCombo = 0; over = false;
    hoopX = 170; hoopVx = 0; netWave = 0;
    particles = []; popups = [];
    scoreEl.textContent = '0';
    updateHud();
    spawnBall();
  };

  const burst = (x, y, col, n = 14) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + randFloat() * 0.4;
      const sp = 50 + randFloat() * 140;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6, col, r: 2 + randFloat() * 2.5 });
    }
  };

  const onDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    if (!ball || ball.inFlight) return;
    const p = getCanvasPoint(canvas, e);
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < 115) {
      dragging = true;
      dragStart = { x: ball.x, y: ball.y };
      dragCurr = p;
    }
  };
  const onMove = (e) => {
    if (!dragging) return;
    dragCurr = getCanvasPoint(canvas, e);
  };
  const shotVelocity = (dx,dy) => {
    // Assist preserves the flick direction but normalizes power and gently steers toward the hoop.
    const flight = .91 + Math.min(.25,Math.max(0,-dy)/900);
    const predicted = Math.max(74,Math.min(266,hoopX+hoopVx*flight));
    const raw = ball.x + dx*1.35;
    const target = predicted + Math.max(-65,Math.min(65,(raw-predicted)*.44));
    return {vx:(target-ball.x)/flight,vy:(hoopY-ball.y-.5*980*flight*flight)/flight,flight};
  };
  const onUp = () => {
    if (!dragging || !ball || ball.inFlight) return;
    dragging = false;
    const dx=dragCurr.x-dragStart.x,dy=dragCurr.y-dragStart.y;
    if (dy > -8) return;
    const v=shotVelocity(dx,dy);
    ball.vx=v.vx;ball.vy=v.vy;ball.inFlight=true;
    playTone(320,.08,'sine',.06);
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  reset();
  const stopLoop = create120Loop((dt, ts) => {
    if (!over && score >= 10) {
      if (hoopVx === 0) hoopVx = 30;
      const targetSpd = Math.min(80, 28 + score * 1.3);
      hoopVx = Math.sign(hoopVx) * targetSpd;
      hoopX += hoopVx * dt;
      if (hoopX < 74) { hoopX = 74; hoopVx = Math.abs(hoopVx); }
      if (hoopX > canvas.width - 74) { hoopX = canvas.width - 74; hoopVx = -Math.abs(hoopVx); }
    }
    if (netWave > 0) netWave = Math.max(0, netWave - dt * 2.5);

    if (!over && ball && ball.inFlight) {
      const prevY = ball.y;
      ball.vy += 980 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.rot += ball.vx * dt * 0.025;

      if (ball.x - ball.r < 6) { ball.x = 6 + ball.r; ball.vx = Math.abs(ball.vx) * 0.72; }
      if (ball.x + ball.r > canvas.width - 6) { ball.x = canvas.width - 6 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.72; }

      const rimL = { x: hoopX - hoopW / 2, y: hoopY };
      const rimR = { x: hoopX + hoopW / 2, y: hoopY };
      for (const rim of [rimL, rimR]) {
        const dx = ball.x - rim.x;
        const dy = ball.y - rim.y;
        const d = Math.hypot(dx, dy);
        if (d < ball.r + 2 && d > 0.1) {
          const nx = dx / d, ny = dy / d;
          const overlap = ball.r + 2 - d;
          ball.x += nx * overlap;
          ball.y += ny * overlap;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx = (ball.vx - 2 * dot * nx) * 0.68;
            ball.vy = (ball.vy - 2 * dot * ny) * 0.68;
            ball.hitRim = true;
            playTone(210, 0.06, 'triangle', 0.06);
          }
        }
      }

      if (!ball.scored && ball.vy > 0 && prevY <= hoopY && ball.y >= hoopY && Math.abs(ball.x - hoopX) < hoopW / 2 + 5) {
        ball.scored = true;
        netWave = 1;
        makeCombo += 1;
        const isSwish = !ball.hitRim;
        swishCombo = isSwish ? swishCombo + 1 : 0;
        const comboBonus = Math.floor((makeCombo - 1) / 2);
        const pts = (isSwish ? 2 + Math.min(3, swishCombo - 1) : 1) + comboBonus;
        score += pts;
        scoreEl.textContent = score;
        if (score > Number(bestEl.textContent)) bestEl.textContent = score;
        updateHud();
        ctx.onScore(score);
        burst(hoopX, hoopY + 14, isSwish ? '#facc15' : '#fb923c', isSwish ? 22 : 12);
        const label = isSwish
          ? `SWISH${swishCombo > 1 ? ` ×${swishCombo}` : ''} +${pts}!`
          : (makeCombo >= 3 ? `SERIE ×${makeCombo} +${pts}` : `+${pts}`);
        popups.push({ x: hoopX, y: hoopY - 14, text: label, col: isSwish ? '#fef08a' : '#fff', life: 0.95 });
        playChord(isSwish ? [587, 740, 880] : [523, 659], 0.16, 0.07);
      }

      if (ball.y - ball.r > canvas.height + 24) {
        if (!ball.scored) {
          lives = Math.max(0, lives - 1);
          swishCombo = 0;
          makeCombo = 0;
          updateHud();
          playTone(170, 0.16, 'sawtooth', 0.06);
          if (lives <= 0) {
            over = true;
            ball = null; // Ferma subito la palla: mai più vite negative!
            ctx.onScore(score);
            ctx.onGameComplete?.();
          } else {
            spawnBall();
          }
        } else {
          spawnBall();
        }
      }
    }

    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 320 * dt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const po of popups) { po.y -= 36 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    c2d.fillStyle = bgGrad;
    c2d.fillRect(0, 0, canvas.width, canvas.height);

    c2d.strokeStyle = 'rgba(255,255,255,0.06)';
    c2d.lineWidth = 2;
    c2d.beginPath(); c2d.arc(170, 420, 125, Math.PI, 0); c2d.stroke();

    c2d.fillStyle = 'rgba(255,255,255,0.12)';
    c2d.strokeStyle = 'rgba(255,255,255,0.45)';
    c2d.lineWidth = 2.5;
    c2d.beginPath(); c2d.roundRect(hoopX - 54, hoopY - 62, 108, 66, 8); c2d.fill(); c2d.stroke();
    c2d.strokeStyle = '#f97316';
    c2d.strokeRect(hoopX - 24, hoopY - 34, 48, 30);

    if (dragging && ball && dragCurr && dragStart && dragCurr.y < dragStart.y - 12) {
      const dx = dragCurr.x - dragStart.x;
      const dy = dragCurr.y - dragStart.y;
      const {vx,vy,flight}=shotVelocity(dx,dy);
      c2d.fillStyle = 'rgba(250, 204, 21, 0.72)';
      for (let i = 1; i <= 13; i++) {
        const t = i * flight / 13;
        const px = ball.x + vx * t;
        const py = ball.y + vy * t + 0.5 * 980 * t * t;
        c2d.beginPath(); c2d.arc(px, py, Math.max(2, 5 - i * 0.45), 0, Math.PI * 2); c2d.fill();
      }
    }

    if (ball) {
      c2d.save();
      c2d.translate(ball.x, ball.y);
      c2d.rotate(ball.rot);
      if (swishCombo >= 2 || makeCombo >= 3) {
        c2d.shadowColor = '#f97316';
        c2d.shadowBlur = 20;
      }
      const bGrad = c2d.createRadialGradient(-5, -5, 3, 0, 0, ball.r);
      bGrad.addColorStop(0, swishCombo >= 2 ? '#fde047' : '#fb923c');
      bGrad.addColorStop(1, '#c2410c');
      c2d.fillStyle = bGrad;
      c2d.beginPath(); c2d.arc(0, 0, ball.r, 0, Math.PI * 2); c2d.fill();
      c2d.shadowBlur = 0;
      c2d.strokeStyle = 'rgba(20,10,4,0.6)';
      c2d.lineWidth = 1.6;
      c2d.beginPath();
      c2d.moveTo(-ball.r, 0); c2d.lineTo(ball.r, 0);
      c2d.moveTo(0, -ball.r); c2d.lineTo(0, ball.r);
      c2d.stroke();
      c2d.restore();
    }

    const sway = Math.sin(netWave * Math.PI * 3) * 8 * netWave;
    c2d.strokeStyle = 'rgba(241,245,249,0.72)';
    c2d.lineWidth = 1.6;
    for (let i = 0; i <= 5; i++) {
      const topX = hoopX - hoopW / 2 + (i / 5) * hoopW;
      const botX = hoopX - hoopW * 0.34 + (i / 5) * (hoopW * 0.68) + sway;
      c2d.beginPath(); c2d.moveTo(topX, hoopY + 2); c2d.lineTo(botX, hoopY + 42); c2d.stroke();
    }
    c2d.strokeStyle = '#f97316';
    c2d.lineWidth = 6;
    c2d.lineCap = 'round';
    c2d.beginPath(); c2d.moveTo(hoopX - hoopW / 2, hoopY); c2d.lineTo(hoopX + hoopW / 2, hoopY); c2d.stroke();

    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / 0.6);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;
    for (const po of popups) {
      c2d.fillStyle = po.col;
      c2d.globalAlpha = Math.max(0, po.life / 0.95);
      c2d.font = '800 16px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(po.text, po.x, po.y);
    }
    c2d.globalAlpha = 1;

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.68)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Partita finita: ${score} pt`, 170, 196);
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

