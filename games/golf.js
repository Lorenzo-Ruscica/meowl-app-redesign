import { drawPowerupBadge, getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 3. MINI-GOLF NEON (Low Friction + Magnet, Speed Boost & Mines + Combo!)
// ============================================================
export function mountGolf(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="gf-score">0</strong></span>
      <span id="gf-strokes" class="gm-pill">Buca 1 · 3 colpi</span>
      <span>Record: <strong id="gf-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="gf-canvas" width="340" height="420" class="gm-canvas"></canvas>
    </div>
    <p class="gm-hint">Trascina indietro dalla pallina! Magnete (viola), Speed (⚡) e occhio alle Mine rosse!</p>
  `;

  const canvas = stage.querySelector('#gf-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#gf-score');
  const strokesEl = stage.querySelector('#gf-strokes');
  const bestEl = stage.querySelector('#gf-best');

  let score = 0;
  let holeNum = 1;
  let strokesLeft = 3;
  let birdieCombo = 0;
  let magnetTimer = 0;
  let boostTrailTimer = 0;
  let shake = 0;
  let over = false;
  let ball = { x: 170, y: 360, vx: 0, vy: 0, r: 9 };
  let hole = { x: 170, y: 74, r: 15 };
  let walls = [];
  let items = []; // { x, y, r, type: 'magnet'|'boost'|'mine', used: false, ph }
  let particles = [];
  let rings = [];
  let trail = [];
  let dragging = false;
  let dragCurr = null;
  let popups = [];

  const updateHud = () => {
    const cTxt = birdieCombo >= 2 ? ` · ×${birdieCombo}` : '';
    const mTxt = magnetTimer > 0 ? ` · 🧲 ${magnetTimer.toFixed(1)}s` : '';
    strokesEl.textContent = `Buca ${holeNum} · ${strokesLeft} colpi${cTxt}${mTxt}`;
  };

  const buildHole = (n) => {
    strokesLeft = 3;
    magnetTimer = 0;
    boostTrailTimer = 0;
    trail = [];
    ball = { x: 80 + randFloat() * 180, y: 360, vx: 0, vy: 0, r: 9 };
    hole = { x: 70 + randFloat() * 200, y: 66 + randFloat() * 44, r: 15 };
    walls = [];
    const count = Math.min(3, 1 + Math.floor(n / 2));
    for (let i = 0; i < count; i++) {
      const w = 78 + randFloat() * 54;
      const y = 156 + i * 68;
      const x = 34 + randFloat() * (canvas.width - 68 - w);
      const moving = n >= 2 && i === 0;
      walls.push({ x, y, w, h: 14, vx: moving ? (52 + n * 7) : 0 });
    }
    // Spawn 1 Magnete o Speed Boost + 1-2 Mine in posizioni libere
    items = [];
    const tryPlace = (type) => {
      for (let tries = 0; tries < 18; tries++) {
        const ix = 42 + randFloat() * (canvas.width - 84);
        const iy = 128 + randFloat() * 190;
        if (Math.hypot(ix - ball.x, iy - ball.y) < 55) continue;
        if (Math.hypot(ix - hole.x, iy - hole.y) < 52) continue;
        if (walls.some((w) => ix > w.x - 18 && ix < w.x + w.w + 18 && iy > w.y - 18 && iy < w.y + w.h + 18)) continue;
        if (items.some((it) => Math.hypot(ix - it.x, iy - it.y) < 42)) continue;
        items.push({ x: ix, y: iy, r: 13, type, used: false, ph: randFloat() * Math.PI * 2 });
        return;
      }
    };
    tryPlace(randFloat() < 0.5 ? 'magnet' : 'boost');
    if (n >= 2) tryPlace(randFloat() < 0.5 ? 'boost' : 'magnet');
    tryPlace('mine');
    if (n >= 3) tryPlace('mine');
    updateHud();
  };

  const reset = () => {
    score = 0; holeNum = 1; birdieCombo = 0; over = false;
    popups = []; particles = []; rings = []; trail = []; shake = 0;
    scoreEl.textContent = '0';
    buildHole(1);
  };

  const isStopped = () => Math.hypot(ball.vx, ball.vy) < 7;

  const onDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    if (!isStopped()) return;
    const p = getCanvasPoint(canvas, e);
    if (Math.hypot(p.x - ball.x, p.y - ball.y) < 68) {
      dragging = true;
      dragCurr = p;
    }
  };
  const onMove = (e) => { if (dragging) dragCurr = getCanvasPoint(canvas, e); };
  const onUp = () => {
    if (!dragging || !dragCurr) return;
    dragging = false;
    const dx = ball.x - dragCurr.x;
    const dy = ball.y - dragCurr.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 14) return;
    const clamped = Math.min(130, dist);
    const scale = (clamped / dist) * 5.0;
    ball.vx = dx * scale;
    ball.vy = dy * scale;
    strokesLeft -= 1;
    updateHud();
    playTone(340, 0.06, 'sine', 0.06);
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  reset();
  const stopLoop = create120Loop((dt, ts) => {
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (boostTrailTimer > 0) boostTrailTimer = Math.max(0, boostTrailTimer - dt);
    if (magnetTimer > 0) {
      magnetTimer = Math.max(0, magnetTimer - dt);
      updateHud();
    }

    for (const w of walls) {
      if (w.vx !== 0) {
        w.x += w.vx * dt;
        if (w.x < 18) { w.x = 18; w.vx = Math.abs(w.vx); }
        if (w.x + w.w > canvas.width - 18) { w.x = canvas.width - 18 - w.w; w.vx = -Math.abs(w.vx); }
      }
    }

    if (!over && !isStopped()) {
      // Magnete attivo per 2.0 secondi: attira verso la buca!
      if (magnetTimer > 0) {
        const mdx = hole.x - ball.x;
        const mdy = hole.y - ball.y;
        const md = Math.hypot(mdx, mdy);
        if (md > 4) {
          const pull = md < 120 ? 480 : 250;
          ball.vx += (mdx / md) * pull * dt;
          ball.vy += (mdy / md) * pull * dt;
        }
      }

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      // Attrito ridotto (molto più scorrevole e fluido!)
      const damp = Math.pow(0.54, dt);
      ball.vx *= damp;
      ball.vy *= damp;

      trail.push({ x: ball.x, y: ball.y, life: 0.28, col: boostTrailTimer > 0 ? '#fde047' : magnetTimer > 0 ? '#c084fc' : '#34d399' });
      trail.forEach((t) => { t.life -= dt; });
      trail = trail.filter((t) => t.life > 0);

      if (Math.hypot(ball.vx, ball.vy) < 7) {
        ball.vx = 0; ball.vy = 0;
        if (strokesLeft <= 0) {
          over = true;
          playTone(170, 0.2, 'sawtooth', 0.07);
          ctx.onScore(score);
          ctx.onGameComplete?.();
        }
      }

      if (ball.x - ball.r < 16) { ball.x = 16 + ball.r; ball.vx = Math.abs(ball.vx) * 0.9; playTone(260, 0.04, 'triangle', 0.04); }
      if (ball.x + ball.r > canvas.width - 16) { ball.x = canvas.width - 16 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.9; playTone(260, 0.04, 'triangle', 0.04); }
      if (ball.y - ball.r < 16) { ball.y = 16 + ball.r; ball.vy = Math.abs(ball.vy) * 0.9; playTone(260, 0.04, 'triangle', 0.04); }
      if (ball.y + ball.r > canvas.height - 16) { ball.y = canvas.height - 16 - ball.r; ball.vy = -Math.abs(ball.vy) * 0.9; playTone(260, 0.04, 'triangle', 0.04); }

      for (const w of walls) {
        const cx = Math.max(w.x, Math.min(ball.x, w.x + w.w));
        const cy = Math.max(w.y, Math.min(ball.y, w.y + w.h));
        const dx = ball.x - cx, dy = ball.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < ball.r && d > 0.01) {
          const nx = dx / d, ny = dy / d;
          ball.x += nx * (ball.r - d);
          ball.y += ny * (ball.r - d);
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx = (ball.vx - 2 * dot * nx) * 0.88;
            ball.vy = (ball.vy - 2 * dot * ny) * 0.88;
            playTone(300, 0.05, 'triangle', 0.05);
          }
        }
      }

      // Collisioni Power-up & Mine!
      for (const it of items) {
        if (it.used) continue;
        if (Math.hypot(ball.x - it.x, ball.y - it.y) < ball.r + it.r) {
          it.used = true;
          if (it.type === 'magnet') {
            magnetTimer = 2.0;
            updateHud();
            rings.push({ x: it.x, y: it.y, r: 10, maxR: 85, life: 0.45, maxLife: 0.45, col: '#c084fc' });
            popups.push({ x: it.x, y: it.y - 12, text: 'MAGNETE 2s!', col: '#e9d5ff', life: 0.95 });
            playChord([523, 659, 880], 0.14, 0.07);
          } else if (it.type === 'boost') {
            const curSpd = Math.hypot(ball.vx, ball.vy);
            const targetSpd = Math.min(720, Math.max(380, curSpd * 1.65));
            const ang = Math.atan2(ball.vy, ball.vx);
            ball.vx = Math.cos(ang) * targetSpd;
            ball.vy = Math.sin(ang) * targetSpd;
            boostTrailTimer = 0.7;
            rings.push({ x: it.x, y: it.y, r: 8, maxR: 75, life: 0.4, maxLife: 0.4, col: '#fde047' });
            for (let i = 0; i < 12; i++) {
              const a = randFloat() * Math.PI * 2;
              particles.push({ x: it.x, y: it.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 0.45, col: '#fde047' });
            }
            popups.push({ x: it.x, y: it.y - 12, text: '⚡ SPEED BOOST!', col: '#fef08a', life: 0.9 });
            playTone(760, 0.12, 'triangle', 0.08);
          } else if (it.type === 'mine') {
            // MINA: esplode e fa schizzare via la pallina!
            const blastAng = randFloat() * Math.PI * 2;
            const blastSpd = 460 + randFloat() * 140;
            ball.vx = Math.cos(blastAng) * blastSpd;
            ball.vy = Math.sin(blastAng) * blastSpd;
            shake = 0.3;
            rings.push({ x: it.x, y: it.y, r: 10, maxR: 95, life: 0.5, maxLife: 0.5, col: '#f43f5e' });
            for (let i = 0; i < 20; i++) {
              const a = randFloat() * Math.PI * 2;
              const sp = 80 + randFloat() * 180;
              particles.push({ x: it.x, y: it.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.55, col: i % 2 === 0 ? '#f43f5e' : '#fb923c' });
            }
            popups.push({ x: it.x, y: it.y - 14, text: '💥 MINA!', col: '#fda4af', life: 0.95 });
            playTone(125, 0.24, 'sawtooth', 0.09);
            if (navigator.vibrate) navigator.vibrate([25, 15, 25]);
          }
        }
      }

      if (Math.hypot(ball.x - hole.x, ball.y - hole.y) < hole.r + (magnetTimer > 0 ? 3 : 0) && Math.hypot(ball.vx, ball.vy) < 480) {
        const used = 3 - strokesLeft;
        birdieCombo = used <= 2 ? birdieCombo + 1 : 0;
        const basePts = used === 1 ? 5 : used === 2 ? 3 : 1;
        const bonus = birdieCombo >= 2 ? (birdieCombo - 1) * 2 : 0;
        const pts = basePts + bonus;
        score += pts;
        scoreEl.textContent = score;
        if (score > Number(bestEl.textContent)) bestEl.textContent = score;
        ctx.onScore(score);
        popups.push({
          x: hole.x, y: hole.y,
          text: used === 1 ? `HOLE IN ONE! +${pts}` : (birdieCombo >= 2 ? `COMBO ×${birdieCombo}! +${pts}` : `BUCA! +${pts}`),
          col: '#fde047', life: 1.0
        });
        playChord(used === 1 ? [587, 740, 880, 1175] : [523, 659, 784], 0.18, 0.08);
        holeNum += 1;
        buildHole(holeNum);
      }
    }

    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const rg of rings) { rg.life -= dt; rg.r = 10 + (rg.maxR - 10) * (1 - Math.max(0, rg.life / rg.maxLife)); }
    rings = rings.filter((rg) => rg.life > 0);
    for (const po of popups) { po.y -= 30 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    c2d.save();
    if (shake > 0) c2d.translate((randFloat() - 0.5) * 12 * shake * 3, (randFloat() - 0.5) * 12 * shake * 3);

    const turf=c2d.createLinearGradient(0,0,canvas.width,canvas.height);turf.addColorStop(0,'#08132f');turf.addColorStop(.48,'#103b40');turf.addColorStop(1,'#071923');c2d.fillStyle=turf;c2d.fillRect(0,0,canvas.width,canvas.height);
    c2d.strokeStyle='rgba(97,232,218,.08)';c2d.lineWidth=1;
    for(let x=20;x<canvas.width-10;x+=20){c2d.beginPath();c2d.moveTo(x,18);c2d.lineTo(x,canvas.height-18);c2d.stroke();}
    for(let y=20;y<canvas.height-10;y+=20){c2d.beginPath();c2d.moveTo(18,y);c2d.lineTo(canvas.width-18,y);c2d.stroke();}
    c2d.strokeStyle='#2dd4bf';c2d.lineWidth=2;c2d.beginPath();c2d.roundRect(14,14,canvas.width-28,canvas.height-28,10);c2d.stroke();
    c2d.strokeStyle='rgba(45,212,191,.16)';c2d.lineWidth=7;c2d.stroke();

    // Onde magnetiche verso la buca quando il magnete è attivo!
    if (magnetTimer > 0) {
      const mPulse = (ts * 0.002) % 1;
      c2d.strokeStyle = `rgba(192, 132, 252, ${0.65 * (1 - mPulse)})`;
      c2d.lineWidth = 2.5;
      c2d.beginPath(); c2d.arc(hole.x, hole.y, hole.r + (1 - mPulse) * 48, 0, Math.PI * 2); c2d.stroke();
    }

    c2d.fillStyle = '#020617';
    c2d.beginPath(); c2d.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2); c2d.fill();
    c2d.strokeStyle = magnetTimer > 0 ? '#c084fc' : 'rgba(16,185,129,0.55)'; c2d.lineWidth = 2.2; c2d.stroke();
    c2d.strokeStyle = '#f8fafc'; c2d.lineWidth = 2;
    c2d.beginPath(); c2d.moveTo(hole.x, hole.y); c2d.lineTo(hole.x, hole.y - 32); c2d.stroke();
    c2d.fillStyle = '#f43f5e';
    c2d.beginPath(); c2d.moveTo(hole.x, hole.y - 32); c2d.lineTo(hole.x + 18, hole.y - 25); c2d.lineTo(hole.x, hole.y - 18); c2d.fill();

    for (const w of walls) {
      const moving=w.vx!==0, face=c2d.createLinearGradient(w.x,w.y,w.x,w.y+w.h);
      face.addColorStop(0,moving?'#c48c4d':'#258a8e');face.addColorStop(1,moving?'#4a2d36':'#132d49');c2d.fillStyle=face;
      c2d.beginPath();c2d.roundRect(w.x,w.y,w.w,w.h,5);c2d.fill();
      c2d.strokeStyle=moving?'#ffcd82':'#82f8e9';c2d.lineWidth=1.5;c2d.stroke();
    }

    // Disegna Power-up & Mine animati sul campo
    for (const it of items) {
      if (it.used) continue;
      const pulse = Math.sin(ts * 0.006 + it.ph);
      c2d.save();
      c2d.translate(it.x, it.y);
      if (it.type === 'magnet') {
        drawPowerupBadge(c2d, 'magnet', 0, 0, it.r + pulse * 1.1);
      } else if (it.type === 'boost') {
        drawPowerupBadge(c2d, 'bolt', 0, 0, it.r + pulse * 1.1);
      } else {
        // Mina rossa con spia lampeggiante
        c2d.shadowColor = '#ef4444'; c2d.shadowBlur = 10 + pulse * 4;
        c2d.fillStyle = '#991b1b';
        c2d.strokeStyle = '#f87171'; c2d.lineWidth = 2;
        c2d.beginPath(); c2d.arc(0, 0, it.r - 1, 0, Math.PI * 2); c2d.fill(); c2d.stroke();
        c2d.shadowBlur = 0;
        c2d.fillStyle = pulse > 0 ? '#fef08a' : '#ef4444';
        c2d.beginPath(); c2d.arc(0, 0, 4, 0, Math.PI * 2); c2d.fill();
      }
      c2d.restore();
    }

    // Onde di impatto/powerup
    for (const rg of rings) {
      c2d.strokeStyle = rg.col;
      c2d.globalAlpha = Math.max(0, rg.life / rg.maxLife);
      c2d.lineWidth = 3;
      c2d.beginPath(); c2d.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); c2d.stroke();
    }
    c2d.globalAlpha = 1;

    // Scia pallina
    for (const t of trail) {
      c2d.fillStyle = t.col;
      c2d.globalAlpha = (t.life / 0.28) * 0.45;
      c2d.beginPath(); c2d.arc(t.x, t.y, ball.r * (t.life / 0.28), 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;

    if (dragging && dragCurr) {
      const dx = ball.x - dragCurr.x;
      const dy = ball.y - dragCurr.y;
      const dist = Math.min(130, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      c2d.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      c2d.lineWidth = 3;
      c2d.setLineDash([6, 5]);
      c2d.beginPath();
      c2d.moveTo(ball.x, ball.y);
      c2d.lineTo(ball.x + Math.cos(ang) * dist * 1.15, ball.y + Math.sin(ang) * dist * 1.15);
      c2d.stroke();
      c2d.setLineDash([]);
    }

    c2d.fillStyle = boostTrailTimer > 0 ? '#fef08a' : '#f8fafc';
    c2d.shadowColor = magnetTimer > 0 ? '#c084fc' : (birdieCombo >= 2 ? '#facc15' : '#fff');
    c2d.shadowBlur = magnetTimer > 0 || birdieCombo >= 2 ? 15 : 8;
    c2d.beginPath(); c2d.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); c2d.fill();
    c2d.shadowBlur = 0;

    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / 0.55);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;
    for (const po of popups) {
      c2d.fillStyle = po.col;
      c2d.globalAlpha = Math.max(0, po.life);
      c2d.font = '800 15px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(po.text, po.x, po.y);
    }
    c2d.globalAlpha = 1;
    c2d.restore();

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.7)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Colpi finiti: ${score} pt`, 170, 196);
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

