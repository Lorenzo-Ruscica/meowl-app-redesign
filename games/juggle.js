import { drawArcadePopup, drawPowerupBadge, getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 5. PALLEGGI CALCIO (Ceiling Bounce Fix + Combo Tier Multiplier!)
// ============================================================
export function mountJuggle(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="jg-score">0</strong></span>
      <span id="jg-combo" class="gm-pill">×1</span>
      <span>Record: <strong id="jg-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="jg-powers"><span id="jg-power-status">Nessun bonus attivo</span><span id="jg-kicks">0 palleggi</span></div>
    <div class="gm-canvas-wrap">
      <canvas id="jg-canvas" width="340" height="420" class="gm-canvas"></canvas>
    </div>
    <p class="gm-hint">Tocca il pallone per tenerlo in aria! Ogni 10 palleggi sale il moltiplicatore · Raccogli Stella, Scudo, Slow motion e ×2</p>
  `;

  const canvas = stage.querySelector('#jg-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#jg-score');
  const comboEl = stage.querySelector('#jg-combo');
  const bestEl = stage.querySelector('#jg-best');

  let score = 0;
  let kicks = 0;
  let started = false;
  let over = false;
  let lastKickTs = 0;
  let lightningTimer = 5.0;
  let freeBounce = 0, shieldBounce=0, slowTime=0, doubleKicks=0;
  const powerStatus=stage.querySelector('#jg-power-status'),kicksEl=stage.querySelector('#jg-kicks');
  let lightningFlash = 0;
  let boltTimer = 0;
  let boltPts = [];
  let ball = { x: 170, y: 240, vx: 0, vy: 0, r: 28, rot: 0, vrot: 0 };
  let star = null;
  let particles = [];
  let popups = [];

  const getMult = () => Math.min(4, 1 + Math.floor(kicks / 10));

  const spawnStar = () => {
    const r=randFloat(),kind=r<.43?'star':r<.69?(shieldBounce?'star':'shield'):r<.87?'clock':'bolt';
    star = { kind,x: 64 + randFloat() * 212, y: 86 + randFloat() * 140, r: 15, ph: 0 };
  };

  const strikeLightning = () => {
    // Genera tracciato a zig-zag dal cielo al pallone
    boltPts = [{ x: ball.x + (randFloat() - 0.5) * 40, y: 0 }];
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      boltPts.push({
        x: boltPts[0].x + (ball.x - boltPts[0].x) * t + (randFloat() - 0.5) * 42,
        y: ball.y * t
      });
    }
    boltPts.push({ x: ball.x, y: ball.y });
    boltTimer = 0.34;
    lightningFlash = 0.72;
    freeBounce = 1; // 1 rimbalzo sul prato ammesso dopo il fulmine!

    // Spara il pallone completamente via verso il lato opposto del riquadro!
    const dir = ball.x < 170 ? 1 : -1;
    ball.vx = dir * (285 + randFloat() * 75);
    ball.vy = -390 - randFloat() * 80;
    ball.vrot = dir * 13;

    for (let i = 0; i < 18; i++) {
      const a = randFloat() * Math.PI * 2;
      const sp = 70 + randFloat() * 170;
      particles.push({ x: ball.x, y: ball.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.55, col: i % 2 === 0 ? '#e0f2fe' : '#38bdf8' });
    }
    popups.push({ x: ball.x, y: Math.max(54, ball.y - 34), text: '⚡ FULMINE! (1 rimbalzo)', col: '#7dd3fc', life: 1.0 });
    playTone(110, 0.24, 'sawtooth', 0.08);
    setTimeout(() => playTone(840, 0.09, 'triangle', 0.07), 30);
    if (navigator.vibrate) navigator.vibrate([20, 15, 25]);
  };

  const reset = () => {
    score = 0; kicks = 0; started = false; over = false;
    lastKickTs = 0; lightningTimer = 5.0; freeBounce = 0;shieldBounce=0;slowTime=0;doubleKicks=0;
    lightningFlash = 0; boltTimer = 0; boltPts = [];
    ball = { x: 170, y: 240, vx: 0, vy: 0, r: 28, rot: 0, vrot: 0 };
    star = null; particles = []; popups = [];
    scoreEl.textContent = '0';
    comboEl.textContent = '×1 · ⚡ 5.0s';
  };

  const onDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    // Anti-autoclicker cooldown (340ms)
    const now = performance.now();
    if (started && now - lastKickTs < 340) return;

    const p = getCanvasPoint(canvas, e);
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    if (Math.hypot(dx, dy) <= ball.r + 34) {
      lastKickTs = now;
      started = true;
      freeBounce = 0; // Ripreso al volo!
      kicks += 1;
      const mult = getMult()*(doubleKicks>0?2:1);
      if(doubleKicks>0)doubleKicks--;
      score += mult;
      popups.push({x:ball.x,y:Math.max(72,ball.y-26),text:'+'+mult,col:'#86efac',life:.65,total:.65});
      scoreEl.textContent = score;
      if (score > Number(bestEl.textContent)) bestEl.textContent = score;
      ctx.onScore(score);
      if (kicks % 10 === 0) {
        popups.push({ x: ball.x, y: Math.max(60, ball.y - 30), text: `COMBO ×${mult}!`, col: '#fde047', life: 0.95 });
        playChord([523, 659, 784], 0.14, 0.07);
      }
      ball.vy = -485 - Math.min(65, kicks * 1.4);
      ball.vx = Math.max(-210, Math.min(210, dx * 5.2 + (randFloat() - 0.5) * 34));
      ball.vrot = ball.vx * 0.03;
      if (!star && kicks % 5 === 0) spawnStar();
      for (let i = 0; i < 8; i++) {
        const a = randFloat() * Math.PI * 2;
        particles.push({ x: p.x, y: p.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, life: 0.4, col: mult >= 2 ? '#fde047' : '#e2e8f0' });
      }
      playTone(340 + Math.min(260, kicks * 8), 0.06, 'sine', 0.06);
    }
  };

  canvas.addEventListener('pointerdown', onDown);
  reset();

  const stopLoop = create120Loop((dt, ts) => {
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 2.4);
    if (boltTimer > 0) boltTimer = Math.max(0, boltTimer - dt);

    if (started && !over) {
      lightningTimer -= dt;slowTime=Math.max(0,slowTime-dt);
      comboEl.textContent = `×${getMult()} · ⚡ ${Math.max(0, lightningTimer).toFixed(1)}s`;
      if (lightningTimer <= 0) {
        lightningTimer = 5.0;
        strikeLightning();
      }

      const physicsDt=dt*(slowTime>0?.66:1);
      ball.vy += 1040 * physicsDt;
      ball.x += ball.vx * physicsDt;
      ball.y += ball.vy * physicsDt;
      ball.rot += ball.vrot * physicsDt;

      if (ball.x - ball.r < 6) { ball.x = 6 + ball.r; ball.vx = Math.abs(ball.vx) * 0.78; }
      if (ball.x + ball.r > canvas.width - 6) { ball.x = canvas.width - 6 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.78; }
      if (ball.y - ball.r < 6) { ball.y = 6 + ball.r; ball.vy = Math.abs(ball.vy) * 0.55; playTone(260, 0.04, 'triangle', 0.04); }

      if (star) {
        star.ph += dt * 4;
        if (Math.hypot(ball.x - star.x, ball.y - (star.y+Math.sin(star.ph)*6)) < ball.r + star.r) {
          let text,label,col;
          if(star.kind==='star'){const pts=3*getMult();score+=pts;scoreEl.textContent=score;if(score>Number(bestEl.textContent))bestEl.textContent=score;ctx.onScore(score);text='+'+pts;label='STELLA';col='#fde047';}
          else if(star.kind==='shield'){shieldBounce=1;text='SCUDO';label='RIMBALZO EXTRA';col='#7dd3fc';}
          else if(star.kind==='clock'){slowTime=8;text='SLOW';label='8 SECONDI';col='#c4b5fd';}
          else{doubleKicks=5;text='×2';label='5 PALLEGGI';col='#facc15';}
          popups.push({x:star.x,y:star.y-14,text,label,col,life:1.2,total:1.2});
          for(let i=0;i<16;i++){const a=i*Math.PI/8;particles.push({x:star.x,y:star.y,vx:Math.cos(a)*100,vy:Math.sin(a)*100,life:.5,col});}
          playChord([659, 880, 1046], 0.16, 0.08);
          star = null;
        }
      }

      if (ball.y + ball.r >= canvas.height - 16) {
        ball.y = canvas.height - 16 - ball.r;
        if (freeBounce > 0 || shieldBounce>0) {
          if(!freeBounce)shieldBounce=0;
          // Rimbalzo gratuito: torna bene in alto e a velocità laterale originale/controllabile!
          freeBounce = 0;
          ball.vy = -565;
          ball.vx = Math.max(-120, Math.min(120, ball.vx * 0.4));
          ball.vrot *= 0.45;
          popups.push({ x: ball.x, y: ball.y - 30, text: 'RIMBALZO SALVO!', col: '#7dd3fc', life: 0.9 });
          playTone(520, 0.1, 'triangle', 0.07);
        } else {
          over = true;
          playTone(165, 0.22, 'sawtooth', 0.07);
          ctx.onScore(score);
          ctx.onGameComplete?.();
        }
      }
    } else if (!started) {
      ball.y = 240 + Math.sin(ts * 0.004) * 8;
    }

    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const po of popups) { po.y -= 34 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    const labels=[shieldBounce?'Scudo':null,slowTime>0?'Slow '+Math.ceil(slowTime)+'s':null,doubleKicks>0?'×2 · '+doubleKicks:null,freeBounce?'Rimbalzo':null].filter(Boolean).join(' · ')||'Nessun bonus attivo';
    if(powerStatus.textContent!==labels)powerStatus.textContent=labels;
    const kickText=kicks+' palleggi';if(kicksEl.textContent!==kickText)kicksEl.textContent=kickText;
    const sky = c2d.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, '#0a1428');
    sky.addColorStop(0.85, '#132642');
    sky.addColorStop(1, '#14532d');
    c2d.fillStyle = sky;
    c2d.fillRect(0, 0, canvas.width, canvas.height);
    c2d.fillStyle = '#15803d';
    c2d.fillRect(0, canvas.height - 18, canvas.width, 18);

    if (star) {
      const sy = star.y + Math.sin(star.ph) * 6;
      drawPowerupBadge(c2d, star.kind, star.x, sy, star.r+1,{bg:'#11243b'});
    }

    const shScale = Math.max(0.25, 1 - (canvas.height - 18 - ball.y) / 380);
    c2d.fillStyle = 'rgba(0,0,0,0.35)';
    c2d.beginPath(); c2d.ellipse(ball.x, canvas.height - 12, ball.r * shScale, 5 * shScale, 0, 0, Math.PI * 2); c2d.fill();

    c2d.save();
    c2d.translate(ball.x, ball.y);
    c2d.rotate(ball.rot);
    if (freeBounce > 0 || shieldBounce>0) {
      c2d.shadowColor = '#38bdf8'; c2d.shadowBlur = 22;
    } else if (started && lightningTimer < 0.75) {
      c2d.shadowColor = '#7dd3fc'; c2d.shadowBlur = 14 + Math.sin(ts * 0.04) * 8;
    } else if (getMult() >= 2) {
      c2d.shadowColor = '#facc15'; c2d.shadowBlur = 16;
    }
    c2d.fillStyle = getMult() >= 3 ? '#fef08a' : '#f8fafc';
    c2d.beginPath(); c2d.arc(0, 0, ball.r, 0, Math.PI * 2); c2d.fill();
    c2d.shadowBlur = 0;
    c2d.fillStyle = '#1e293b';
    c2d.beginPath(); c2d.arc(0, 0, 9, 0, Math.PI * 2); c2d.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      c2d.beginPath(); c2d.arc(Math.cos(a) * 20, Math.sin(a) * 20, 6.5, 0, Math.PI * 2); c2d.fill();
    }
    c2d.restore();

    // Aura elettrica quando hai 1 rimbalzo salvo dopo il fulmine
    if (freeBounce > 0) {
      c2d.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      c2d.lineWidth = 2.5;
      c2d.beginPath(); c2d.arc(ball.x, ball.y, ball.r + 6, 0, Math.PI * 2); c2d.stroke();
    }

    // Fulmine a zig-zag luminoso dal cielo al pallone!
    if (boltTimer > 0 && boltPts.length > 1) {
      const a = Math.min(1, boltTimer / 0.25);
      c2d.save();
      c2d.globalAlpha = a;
      c2d.strokeStyle = '#38bdf8';
      c2d.shadowColor = '#38bdf8';
      c2d.shadowBlur = 20;
      c2d.lineWidth = 7;
      c2d.lineJoin = 'round';
      c2d.beginPath();
      c2d.moveTo(boltPts[0].x, boltPts[0].y);
      for (let i = 1; i < boltPts.length; i++) c2d.lineTo(boltPts[i].x, boltPts[i].y);
      c2d.stroke();
      c2d.strokeStyle = '#ffffff';
      c2d.lineWidth = 2.6;
      c2d.stroke();
      c2d.restore();
    }

    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / 0.55);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;
    for (const po of popups) drawArcadePopup(c2d,po,340);

    // Flash visivo del fulmine
    if (lightningFlash > 0) {
      c2d.fillStyle = `rgba(224, 242, 254, ${lightningFlash * 0.65})`;
      c2d.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (!started) {
      c2d.fillStyle = 'rgba(255,255,255,0.85)';
      c2d.textAlign = 'center';
      c2d.font = '700 15px "Space Grotesk", sans-serif';
      c2d.fillText('Tocca il pallone per iniziare!', 170, 150);
    }
    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.68)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Palleggi: ${score} pt`, 170, 196);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per riprovare subito', 170, 226);
    }
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onDown);
  };
}

