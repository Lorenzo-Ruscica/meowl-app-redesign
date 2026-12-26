import { playTone, playShieldShimmerSfx } from '../game-kit/audio.js';
import { randFloat, create120Loop } from '../game-kit/engine.js';
import { getHiDpi2d, drawPowerupBadge } from '../game-kit/graphics.js';

export function mountFlappy(stage, ctx) {
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="fl-score">0</strong></span>
      <span id="fl-power-pill" class="gm-pill">${ctx.avatarName}</span>
      <span>Record: <strong id="fl-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="fl-canvas" width="340" height="450" class="gm-canvas"></canvas>
    </div>
    <p class="gm-hint">Raccogli Scudo (blu), Esplosivo (rosso, +5 pt) e Stelle d'oro (+3 pt)!</p>
  `;

  const canvas = stage.querySelector('#fl-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#fl-score');
  const bestEl = stage.querySelector('#fl-best');
  const powerPill = stage.querySelector('#fl-power-pill');

  // Pre-cached sky gradients (zero per-frame gradient allocation!)
  const skyGrads = [0, 1, 2].map((idx) => {
    const g = c2d.createLinearGradient(0, 0, 0, canvas.height);
    if (idx === 0) { g.addColorStop(0, '#0f172a'); g.addColorStop(0.65, '#1e1b4b'); g.addColorStop(1, '#312e81'); }
    else if (idx === 1) { g.addColorStop(0, '#1e1b4b'); g.addColorStop(0.6, '#4c1d95'); g.addColorStop(1, '#831843'); }
    else { g.addColorStop(0, '#042f2e'); g.addColorStop(0.65, '#0f172a'); g.addColorStop(1, '#1e293b'); }
    return g;
  });

  const avatarImg = new Image();
  avatarImg.src = ctx.avatarImg;

  let state = 'ready'; // 'ready' | 'playing' | 'over'
  let birdY = 215;
  let birdVy = 0;
  let pipes = [];
  let powerups = []; // { x, y, type: 'shield'|'bomb'|'star', r, phase }
  let particles = [];
  let explosions = []; // { x, y, r, maxR, life, maxLife, color }
  let debris = [];     // { x, y, vx, vy, w, h, rot, vrot, life, color }
  let popups = [];
  let trail = [];
  let score = 0;
  let spawnTimer = 0;
  let pipeCount = 0;

  // Power-up states
  let hasShield = false, rocketLeft = 0;
  let shakeTimer = 0;

  // Parallax stars & clouds
  const stars = Array.from({ length: 28 }, () => ({
    x: randFloat() * 340,
    y: randFloat() * 260,
    r: 0.8 + randFloat() * 1.6,
    sp: 10 + randFloat() * 18,
    ph: randFloat() * Math.PI * 2
  }));
  const clouds = Array.from({ length: 5 }, (_, i) => ({
    x: i * 85 + randFloat() * 30,
    y: 45 + randFloat() * 130,
    w: 54 + randFloat() * 36,
    sp: 18 + randFloat() * 14
  }));

  const GRAVITY = 1040;
  const FLAP_V = -335;
  const speedMode = ctx.config?.speedMode || 'normal';
  const BASE_SPEED = speedMode === 'turbo' ? 188 : speedMode === 'zen' ? 124 : 152;
  const powerupsEnabled = ctx.config?.powerups !== false;
  const PIPE_GAP = speedMode === 'zen' ? 152 : 136;
  const BIRD_X = 92;
  const BIRD_R = 17;

  const spawnBurst = (x, y, color, count = 12) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + randFloat() * 0.4;
      const sp = 55 + randFloat() * 140;
      particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.55 + randFloat() * 0.3, maxLife: 0.85, r: 2 + randFloat() * 3, color });
    }
  };

  const addPopup = (x, y, text, color = '#fef08a') => {
    popups.push({ x, y, text, color, life: 0.95 });
  };

  const updatePowerHud = () => {
    if (rocketLeft) powerPill.textContent = 'Razzo · '+rocketLeft+' tubi';
    else if (hasShield) powerPill.textContent = 'Scudo Attivo';
    else powerPill.textContent = ctx.avatarName;
  };

  const reset = () => {
    state = 'ready';
    birdY = 215; birdVy = 0;
    pipes = []; powerups = []; particles = []; explosions = []; debris = []; popups = []; trail = [];
    score = 0; spawnTimer = 0.2; pipeCount = 0;
    hasShield = false; rocketLeft = 0; shakeTimer = 0;
    scoreEl.textContent = '0';
    updatePowerHud();
  };

  const triggerGameOver = () => {
    state = 'over';
    shakeTimer = 0.25;
    spawnBurst(BIRD_X, birdY, '#fb7185', 18);
    playTone(165, 0.24, 'sawtooth', 0.07);
    if (navigator.vibrate) navigator.vibrate(40);
    ctx.onScore(score);
    ctx.onGameComplete?.();
    if (score > Number(bestEl.textContent)) bestEl.textContent = score;
  };

  const flap = () => {
    if (state === 'over') {
      reset();
      state = 'playing';
      birdVy = FLAP_V;
      spawnBurst(BIRD_X - 8, birdY + 6, '#a78bfa', 6);
      playTone(520, 0.07, 'sine', 0.06);
      return;
    }
    if (state === 'ready') state = 'playing';
    birdVy = FLAP_V;
    spawnBurst(BIRD_X - 8, birdY + 8, hasShield ? '#38bdf8' : '#e2e8f0', 5);
    playTone(540, 0.06, 'sine', 0.055);
  };

  const onPointer = (e) => { e.preventDefault(); flap(); };
  const onKey = (e) => { if (!stage.isConnected) return; if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); flap(); } };
  canvas.addEventListener('pointerdown', onPointer);
  window.addEventListener('keydown', onKey);

  const stopLoop = create120Loop((dt, ts) => {
    const curSpeed = (BASE_SPEED + Math.min(55, score * 1.4)) * (rocketLeft ? 2.15 : 1);

    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    // Update ambient sky
    for (const s of stars) {
      s.x -= s.sp * dt;
      if (s.x < -4) { s.x = canvas.width + 4; s.y = randFloat() * 250; }
    }
    for (const cl of clouds) {
      cl.x -= cl.sp * dt;
      if (cl.x + cl.w < -10) { cl.x = canvas.width + 20; cl.y = 40 + randFloat() * 140; }
    }

    if (state === 'playing') {
      if(rocketLeft){
        const ahead=pipes.find(p=>!p.passed); const target=ahead ? ahead.topH+PIPE_GAP*.5 : 210;
        birdY+=(target-birdY)*Math.min(1,dt*4); birdVy=0;
      }else{birdVy += GRAVITY * dt; birdY += birdVy * dt;}

      trail.push({ x: BIRD_X - 6, y: birdY, life: 0.32 });
      trail.forEach((t) => { t.x -= curSpeed * dt; t.life -= dt; });
      trail = trail.filter((t) => t.life > 0);

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        pipeCount += 1;
        const minTop = 62;
        const maxTop = canvas.height - PIPE_GAP - 84;
        const topH = minTop + randFloat() * (maxTop - minTop);
        pipes.push({ x: canvas.width + 28, topH, passed: false, broken: false });

        // Fair power-up spawn: Stella (46%), Scudo (36%), Esplosivo raro (18%)
        if (powerupsEnabled && (pipeCount % 2 === 0 || randFloat() < 0.35)) {
          const r = randFloat();
          const shieldAvailable=!hasShield&&!powerups.some(p=>p.type==='shield'&&!p.collected);
          const type=rocketLeft?'star':r<.04?'rocket':shieldAvailable?(r<.48?'star':r<.82?'shield':'bomb'):(r<.72?'star':'bomb');
          powerups.push({
            x: canvas.width + 28 + (randFloat() < 0.5 ? 26 : 112),
            y: topH + PIPE_GAP * (0.28 + randFloat() * 0.44),
            type,
            r: 13,
            phase: randFloat() * Math.PI * 2
          });
        }
        spawnTimer = rocketLeft ? .82 : 1.52;
      }

      // Move & check pipes
      for (const p of pipes) {
        p.x -= curSpeed * dt;
        if(rocketLeft && !p.passed && !p.broken && p.x<BIRD_X+BIRD_R){
          p.broken=true;spawnBurst(p.x+27,p.topH,'#5eead4',14);spawnBurst(p.x+27,p.topH+PIPE_GAP,'#fb923c',14);
          explosions.push({x:p.x+27,y:birdY,r:8,maxR:65,life:.32,maxLife:.32,color:'#fb923c'});
          playTone(180,.09,'triangle',.05);
        }
        if (!p.passed && p.x + 54 < BIRD_X) {
          p.passed = true;
          if(rocketLeft){rocketLeft--;updatePowerHud();if(!rocketLeft){birdVy=-80;addPopup(BIRD_X+38,birdY-25,'RAZZO COMPLETATO','#fde68a');}}
          score += 1;
          scoreEl.textContent = score;
          if (score > Number(bestEl.textContent)) bestEl.textContent = score;
          playTone(760, 0.07, 'triangle', 0.055);
        }
        if (p.broken || rocketLeft) continue;
        const hitX = BIRD_X + BIRD_R - 4 > p.x && BIRD_X - BIRD_R + 4 < p.x + 54;
        const hitY = birdY - BIRD_R + 4 < p.topH || birdY + BIRD_R - 4 > p.topH + PIPE_GAP;
        if (hitX && hitY) {
          if (hasShield) {
            hasShield = false;
            p.broken = true;
            shakeTimer = 0.2;
            updatePowerHud();
            spawnBurst(p.x + 26, birdY, '#38bdf8', 22);
            addPopup(BIRD_X + 12, birdY - 24, 'SCUDO SALVATO!', '#38bdf8');
            playTone(320, 0.16, 'triangle', 0.09);
            if (navigator.vibrate) navigator.vibrate([20, 20, 20]);
          } else {
            triggerGameOver();
          }
        }
      }
      pipes = pipes.filter((p) => p.x > -80);

      // Move & collect power-ups (with gentle magnetic pull!)
      for (const pu of powerups) {
        if(pu.collected)continue;
        if(rocketLeft&&pu.type!=='star'){pu.collected=true;continue;}
        pu.x -= curSpeed * dt;
        pu.phase += dt * 4.5;
        const py = pu.y + Math.sin(pu.phase) * 7;
        const dx = BIRD_X - pu.x;
        const dy = birdY - py;
        const dist = Math.hypot(dx, dy);
        if (dist < 62) {
          pu.x += dx * dt * 5;
          pu.y += dy * dt * 5;
        }
        if (dist < BIRD_R + pu.r + 4) {
          pu.collected = true;
          if (pu.type === 'star') {
            score += 3;
            scoreEl.textContent = score;
            if (score > Number(bestEl.textContent)) bestEl.textContent = score;
            spawnBurst(pu.x, py, '#facc15', 16);
            addPopup(pu.x, py - 12, '+3 STELLA!', '#fef08a');
            playTone(880, 0.11, 'sine', 0.08);
          } else if (pu.type === 'rocket') {
            rocketLeft=10;birdVy=0;updatePowerHud();
            for(const other of powerups)if(other.type!=='star')other.collected=true;
            addPopup(BIRD_X+42,birdY-25,'RAZZO · 10 TUBI','#fdba74');
            spawnBurst(BIRD_X,birdY,'#fb923c',20);playTone(480,.18,'triangle',.08);
          } else if (pu.type === 'shield') {
            hasShield = true;
            updatePowerHud();
            spawnBurst(pu.x, py, '#38bdf8', 16);
            addPopup(pu.x, py - 12, 'SCUDO BOLLA!', '#7dd3fc');
            playShieldShimmerSfx();
          } else if (pu.type === 'bomb') {
            // Trova il prossimo tubo integro davanti al giocatore e fallo esplodere (+5 punti!)
            const targetPipe = pipes.find((p) => !p.broken && p.x + 54 > BIRD_X - 10);
            const bx = targetPipe ? targetPipe.x + 27 : pu.x + 40;
            const byTop = targetPipe ? Math.max(40, targetPipe.topH - 18) : py - 35;
            const byBot = targetPipe ? Math.min(canvas.height - 50, targetPipe.topH + PIPE_GAP + 24) : py + 35;
            if (targetPipe) {
              targetPipe.broken = true;
              targetPipe.passed = true;
            }
            score += 5;
            scoreEl.textContent = score;
            if (score > Number(bestEl.textContent)) bestEl.textContent = score;
            shakeTimer = 0.24;
            explosions.push(
              { x: bx, y: byTop, r: 10, maxR: 88, life: 0.42, maxLife: 0.42, color: '#fb923c' },
              { x: bx, y: byBot, r: 10, maxR: 88, life: 0.42, maxLife: 0.42, color: '#facc15' }
            );
            spawnBurst(bx, byTop, '#fb923c', 14);
            spawnBurst(bx, byBot, '#facc15', 14);
            // Frammenti del tubo che volano via
            for (let k = 0; k < 12; k++) {
              const fromTop = k < 6;
              debris.push({
                x: bx + (randFloat() - 0.5) * 34,
                y: (fromTop ? byTop : byBot) + (randFloat() - 0.5) * 28,
                vx: (randFloat() - 0.35) * 220,
                vy: -90 - randFloat() * 170,
                w: 8 + randFloat() * 10,
                h: 6 + randFloat() * 8,
                rot: randFloat() * Math.PI * 2,
                vrot: (randFloat() - 0.5) * 11,
                life: 0.72,
                color: k % 3 === 0 ? '#5eead4' : '#14b8a6'
              });
            }
            addPopup(bx, (byTop + byBot) * 0.5, '+5 BOOM!', '#fb923c');
            playTone(135, 0.2, 'triangle', 0.1);
            setTimeout(() => playTone(260, 0.11, 'sine', 0.065), 45);
          }
        }
      }
      powerups = powerups.filter((pu) => !pu.collected && pu.x > -30);

      // Floor / ceiling
      if (!rocketLeft && birdY + BIRD_R > canvas.height - 20) {
        if (hasShield) {
          hasShield = false;
          birdY = canvas.height - 40;
          birdVy = FLAP_V * 0.9;
          updatePowerHud();
          spawnBurst(BIRD_X, birdY, '#38bdf8', 18);
          addPopup(BIRD_X, birdY - 20, 'RIMBALZO SCUDO!', '#38bdf8');
        } else {
          triggerGameOver();
        }
      }
      if (birdY - BIRD_R < 0) { birdY = BIRD_R; birdVy = 40; }
    } else if (state === 'ready') {
      birdY = 215 + Math.sin(ts * 0.005) * 9;
    }

    // Update particles, explosions, pipe debris & popups
    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const ex of explosions) {
      ex.life -= dt;
      const t = 1 - Math.max(0, ex.life / ex.maxLife);
      ex.r = 10 + (ex.maxR - 10) * (1 - (1 - t) * (1 - t));
    }
    explosions = explosions.filter((ex) => ex.life > 0);
    for (const d of debris) {
      d.vy += 680 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      d.life -= dt;
    }
    debris = debris.filter((d) => d.life > 0);
    for (const po of popups) { po.y -= 36 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    // ==================== RENDER ATMOSPHERIC WORLD ====================
    c2d.save();
    if (shakeTimer > 0) {
      c2d.translate((randFloat() - 0.5) * 7, (randFloat() - 0.5) * 7);
    }

    // Dynamic sky shifting with score (pre-cached gradients!)
    const phaseIdx = Math.floor(score / 12) % 3;
    c2d.fillStyle = skyGrads[phaseIdx];
    c2d.fillRect(0, 0, canvas.width, canvas.height);

    // Twinkling stars
    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(ts * 0.002 + s.ph));
      c2d.fillStyle = `rgba(248, 250, 252, ${a})`;
      c2d.beginPath();
      c2d.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      c2d.fill();
    }

    // Layered city horizon and drifting vapor, behind the obstacle silhouettes.
    const horizon=c2d.createLinearGradient(0,170,0,350);horizon.addColorStop(0,'rgba(99,102,241,0)');horizon.addColorStop(1,'rgba(34,211,238,.18)');
    c2d.fillStyle=horizon;c2d.fillRect(0,170,canvas.width,180);
    const cityOffset=(ts*.013)%38;
    for(let i=0;i<12;i++){
      const x=i*38-cityOffset, h=24+((i*71)%64);
      c2d.fillStyle=i%2?'#101b38':'#132542';c2d.fillRect(x,330-h,30,h);
      c2d.fillStyle='rgba(125,211,252,.23)';for(let j=0;j<3;j++)for(let row=0;row<Math.floor(h/13);row++)c2d.fillRect(x+5+j*8,336-h+row*13,3,4);
    }
    for (const cl of clouds) {
      const vap=c2d.createLinearGradient(cl.x,cl.y,cl.x+cl.w,cl.y);vap.addColorStop(0,'rgba(125,211,252,0)');vap.addColorStop(.55,'rgba(174,217,255,.13)');vap.addColorStop(1,'rgba(125,211,252,0)');
      c2d.fillStyle=vap;c2d.beginPath();c2d.roundRect(cl.x,cl.y,cl.w,9,5);c2d.fill();
    }

    // Distant mountain silhouettes
    c2d.fillStyle = 'rgba(7, 10, 22, 0.55)';
    c2d.beginPath();
    c2d.moveTo(0, canvas.height - 20);
    c2d.lineTo(55, canvas.height - 105);
    c2d.lineTo(130, canvas.height - 52);
    c2d.lineTo(220, canvas.height - 125);
    c2d.lineTo(300, canvas.height - 64);
    c2d.lineTo(350, canvas.height - 95);
    c2d.lineTo(350, canvas.height - 20);
    c2d.closePath();
    c2d.fill();

    // Crystal-Neon Pillars with glowing caps
    for (const p of pipes) {
      if (p.broken) continue;
      const pGrad = c2d.createLinearGradient(p.x, 0, p.x + 54, 0);
      pGrad.addColorStop(0, '#14243c');pGrad.addColorStop(.14,'#276b7b');pGrad.addColorStop(.44,'#56bbca');pGrad.addColorStop(.63,'#194d67');pGrad.addColorStop(1,'#101d35');
      c2d.fillStyle = pGrad;
      c2d.beginPath();
      c2d.roundRect(p.x + 3, -6, 48, p.topH + 2, 8);
      c2d.roundRect(p.x + 3, p.topH + PIPE_GAP + 4, 48, canvas.height - (p.topH + PIPE_GAP) + 6, 8);
      c2d.fill();

      // Slim inset glass rails and luminous obstacle ends.
      c2d.fillStyle='rgba(199,255,255,.25)';c2d.fillRect(p.x+8,0,2,Math.max(0,p.topH-14));c2d.fillRect(p.x+8,p.topH+PIPE_GAP+14,2,Math.max(0,canvas.height-p.topH-PIPE_GAP-14));
      c2d.fillStyle = '#8bf3ef';
      c2d.beginPath();
      c2d.roundRect(p.x, p.topH - 14, 54, 14, 6);
      c2d.roundRect(p.x, p.topH + PIPE_GAP, 54, 14, 6);
      c2d.fill();
    }

    // Exploding pipe shockwaves & flying debris
    for (const ex of explosions) {
      const a = Math.max(0, ex.life / ex.maxLife);
      c2d.save();
      c2d.globalAlpha = a * 0.85;
      c2d.strokeStyle = ex.color;
      c2d.lineWidth = 4 * a + 1.5;
      c2d.beginPath();
      c2d.arc(ex.x, ex.y, ex.r, 0, Math.PI * 2);
      c2d.stroke();
      c2d.fillStyle = ex.color;
      c2d.globalAlpha = a * 0.22;
      c2d.fill();
      c2d.restore();
    }
    for (const d of debris) {
      c2d.save();
      c2d.globalAlpha = Math.max(0, d.life / 0.72);
      c2d.translate(d.x, d.y);
      c2d.rotate(d.rot);
      c2d.fillStyle = d.color;
      c2d.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      c2d.restore();
    }

    // Power-ups (vector badges: Stella, Scudo, Esplosivo)
    for (const pu of powerups) {
      const py = pu.y + Math.sin(pu.phase) * 7;
      drawPowerupBadge(c2d, pu.type, pu.x, py, pu.r+1,{bg:'#101d35',lineWidth:1.5});
    }

    // Luminous Avatar Ribbon Trail
    for (const t of trail) {
      const a = Math.max(0, t.life / 0.32) * 0.45;
      c2d.fillStyle = rocketLeft ? `rgba(251,146,60,${a})` : hasShield ? `rgba(56, 189, 248, ${a})` : `rgba(74, 222, 128, ${a})`;
      c2d.beginPath();
      c2d.arc(t.x, t.y, 7 * (t.life / 0.32), 0, Math.PI * 2);
      c2d.fill();
    }

    // Ground strip
    c2d.fillStyle='#0a142a';c2d.fillRect(0,canvas.height-20,canvas.width,20);
    c2d.fillStyle='#5be6e7';c2d.fillRect(0,canvas.height-20,canvas.width,2);
    c2d.fillStyle='#223753';for(let x=-(ts*.05%30);x<canvas.width;x+=30)c2d.fillRect(x,canvas.height-11,17,3);

    // Avatar + Shield Bubble
    c2d.save();
    c2d.translate(BIRD_X, birdY);
    const tilt = Math.max(-0.42, Math.min(0.62, birdVy / 450));
    c2d.rotate(state === 'playing' ? tilt : 0);
    c2d.beginPath();
    c2d.arc(0, 0, BIRD_R, 0, Math.PI * 2);
    c2d.closePath();
    c2d.save();
    c2d.clip();
    if (avatarImg.complete && avatarImg.naturalWidth > 0) {
      c2d.drawImage(avatarImg, -BIRD_R, -BIRD_R, BIRD_R * 2, BIRD_R * 2);
    } else {
      c2d.fillStyle = '#a78bfa';
      c2d.fillRect(-BIRD_R, -BIRD_R, BIRD_R * 2, BIRD_R * 2);
    }
    c2d.restore();
    c2d.strokeStyle = hasShield ? '#38bdf8' : '#b5e7ff';
    c2d.lineWidth = 2.5;
    c2d.stroke();
    if (hasShield) {
      c2d.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      c2d.fillStyle = 'rgba(56, 189, 248, 0.18)';
      c2d.lineWidth = 2;
      c2d.beginPath();
      c2d.arc(0, 0, BIRD_R + 7, 0, Math.PI * 2);
      c2d.fill();
      c2d.stroke();
    }
    c2d.restore();

    // Particles & Floating Popups
    for (const pt of particles) {
      c2d.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      c2d.fillStyle = pt.color;
      c2d.beginPath();
      c2d.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      c2d.fill();
    }
    c2d.globalAlpha = 1;
    for (const po of popups) {
      c2d.globalAlpha = Math.min(1, po.life * 1.4);
      c2d.fillStyle = po.color;
      c2d.font = '800 14px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(po.text, po.x, po.y);
    }
    c2d.globalAlpha = 1;

    // Ready / Game Over overlay
    if (state === 'ready' || state === 'over') {
      c2d.fillStyle = 'rgba(7, 9, 15, 0.56)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(state === 'ready' ? 'Tocca per volare!' : `Game Over · ${score} pt`, canvas.width / 2, 198);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText(
        state === 'ready' ? 'Prendi Scudi (S), Esplosivi (✦ +5) e Stelle (★)!' : 'Tocca per riprovare subito',
        canvas.width / 2,
        228
      );
    }
    c2d.restore();
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('keydown', onKey);
  };
}
