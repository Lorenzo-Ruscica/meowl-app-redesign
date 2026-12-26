import { createSilbonFight } from './skeet/el-silbon.js';
import { drawPowerupBadge, getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 10. TIRO AL PIATTELLO (Balanced Speed + Rapid Reload 10s + Rare Slow-Mo Frenzy 5s!)
// ============================================================
export function mountSkeet(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="sk-score">0</strong></span>
      <span id="sk-lives" class="gm-pill">3 vite · PRONTO</span>
      <span>Record: <strong id="sk-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="sk-canvas" width="340" height="420" class="gm-canvas" style="touch-action:none"></canvas>
    </div>
    <p class="gm-hint">Spara ai piattelli arancioni! Colpisci ⚡ (Ricarica Rapida 10s) e ⏱ (Slow-Mo Frenzy 5s)!</p>
  `;

  const canvas = stage.querySelector('#sk-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#sk-score');
  const livesEl = stage.querySelector('#sk-lives');
  const bestEl = stage.querySelector('#sk-best');

  let score = 0;
  let lives = 3;
  let hitCombo = 0;
  let over = false;
  let aim = { x: 170, y: 180 };
  let recoil = 0;
  let muzzleFlash = 0;
  let reloadTimer = 0;
  let reloadTotal = 0.50;
  let reloadSfxPlayed = false;

  // Power-ups!
  let fastReloadTimer = 0; // 10s ricarica rapida (0.14s)
  let frenzyTimer = 0;     // 5s slow-mo + ricarica istantanea + pioggia di dischi senza perdere vite!
  let frenzySpawnAcc = 0;

  let clays = []; // { x, y, vx, vy, r, rot, alive, kind: 'clay'|'bonus'|'pu_fast'|'pu_frenzy' }
  let spawnTimer = 0.7, moonShots=0, bossTriggered=false,bossVictory=false;
  const boss=createSilbonFight(c2d,stage,randFloat,()=>{
    score+=25;scoreEl.textContent=score;if(score>Number(bestEl.textContent))bestEl.textContent=score;ctx.onScore(score);
    bossVictory=true;over=true;clays=[];reloadTimer=0;updateHud();ctx.onGameComplete?.();
  },()=>{over=true;lives=0;updateHud();ctx.onScore(score);ctx.onGameComplete?.();},()=>playShotgunSfx());
  let shards = [];
  let smoke = [];
  let popups = [];

  const updateHud = () => {
    const modeTxt = frenzyTimer > 0
      ? `⏱ FRENZY ${frenzyTimer.toFixed(1)}s`
      : fastReloadTimer > 0
        ? `⚡ RAPIDA ${fastReloadTimer.toFixed(0)}s`
        : reloadTimer > 0
          ? 'RICARICA...'
          : (hitCombo >= 2 ? `×${hitCombo}` : 'PRONTO');
    livesEl.textContent = `${Math.max(0, lives)} ${lives === 1 ? 'vita' : 'vite'} · ${modeTxt}`;
  };

  const spawnClayWave = () => {
    // Ritmo molto più giocabile e progressivo!
    const multiChance = Math.min(0.42, 0.08 + score * 0.01);
    const count = score >= 28 && randFloat() < 0.2 ? 3 : (randFloat() < multiChance ? 2 : 1);
    const spdScale = 1 + Math.min(0.55, score * 0.014);
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0 ? (randFloat() < 0.5) : !(randFloat() < 0.5);
      clays.push({
        x: fromLeft ? -18 : canvas.width + 18,
        y: 205 + randFloat() * 95,
        vx: (fromLeft ? 1 : -1) * (88 + randFloat() * 52) * spdScale,
        vy: (-205 - randFloat() * 65) * Math.min(1.22, spdScale),
        r: 18,
        rot: 0,
        alive: true,
        kind: 'clay'
      });
    }
    // Power-up volante: 14% Ricarica Rapida (10s), 6% Slow-Mo Frenzy (raro!)
    const puRoll = randFloat();
    if (frenzyTimer <= 0 && puRoll < 0.20) {
      const fromLeft = randFloat() < 0.5;
      clays.push({
        x: fromLeft ? -18 : canvas.width + 18,
        y: 195 + randFloat() * 80,
        vx: (fromLeft ? 1 : -1) * 95,
        vy: -210,
        r: 16,
        rot: 0,
        alive: true,
        kind: puRoll < 0.06 ? 'pu_frenzy' : 'pu_fast'
      });
    }
  };

  const playShotgunSfx = () => {
    playTone(95, 0.14, 'sawtooth', 0.11);
    playTone(185, 0.08, 'triangle', 0.085);
  };
  const playReloadSfx = () => {
    playTone(540, 0.04, 'square', 0.038);
    setTimeout(() => { if (!over) playTone(760, 0.05, 'triangle', 0.045); }, 95);
  };

  const reset = () => {
    score = 0; lives = 3; hitCombo = 0; over = false;moonShots=0;bossTriggered=false;bossVictory=false;boss.stop();
    recoil = 0; muzzleFlash = 0; reloadTimer = 0; reloadSfxPlayed = false;
    fastReloadTimer = 0; frenzyTimer = 0; frenzySpawnAcc = 0;
    clays = []; shards = []; smoke = []; popups = [];
    spawnTimer = 0.6;
    scoreEl.textContent = '0';
    updateHud();
  };

  const onMove = (e) => { aim = getCanvasPoint(canvas, e);if(boss.active)boss.pointerMove(aim,e); };
  const onUp=e=>{if(boss.active)boss.pointerUp(getCanvasPoint(canvas,e),e);};
  const onCancel=()=>boss.clearInput();
  const onKeyDown=e=>boss.keyDown(e);
  const onKeyUp=e=>boss.keyUp(e);
  const onDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    aim = getCanvasPoint(canvas, e);
    if(boss.active){if(e.pointerType==='touch'||e.pointerType==='pen'){try{canvas.setPointerCapture?.(e.pointerId);}catch{}}boss.pointerDown(aim,e);return;}
    if (reloadTimer > 0) return;

    recoil = 1.0;
    muzzleFlash = 0.11;
    // Ricarica istantanea in Frenzy, 0.14s con Ricarica Rapida, 0.50s normale!
    reloadTotal = frenzyTimer > 0 ? 0 : (fastReloadTimer > 0 ? 0.14 : 0.50);
    reloadTimer = reloadTotal;
    reloadSfxPlayed = false;
    playShotgunSfx();
    if (navigator.vibrate) navigator.vibrate(15);
    updateHud();

    const ang = Math.atan2(aim.y - 408, aim.x - 170);
    const tipX = 170 + Math.cos(ang) * 72;
    const tipY = 408 + Math.sin(ang) * 72;
    for (let i = 0; i < 6; i++) {
      smoke.push({ x: tipX, y: tipY, vx: Math.cos(ang) * 50 + (randFloat() - 0.5) * 40, vy: Math.sin(ang) * 50 - 20, r: 5 + randFloat() * 5, life: 0.42 });
    }

    if(!bossTriggered){
      moonShots=Math.hypot(aim.x-251,aim.y-77)<=20?moonShots+1:0;
      if(moonShots>=5){bossTriggered=true;clays=[];shards=[];smoke=[];popups=[];boss.start(e.pointerType);return;}
    }
    let hitAny = false;
    for (const c of clays) {
      if (!c.alive) continue;
      if (Math.hypot(aim.x - c.x, aim.y - c.y) <= c.r + 24) {
        c.alive = false;
        hitAny = true;
        if (c.kind === 'pu_fast') {
          fastReloadTimer = 10.0;
          reloadTimer = 0;
          popups.push({ x: c.x, y: c.y - 12, text: '⚡ RICARICA RAPIDA 10s!', col: '#fde047', life: 1.1 });
          playChord([587, 784, 1046], 0.16, 0.08);
        } else if (c.kind === 'pu_frenzy') {
          frenzyTimer = 5.0;
          reloadTimer = 0;
          frenzySpawnAcc = 0;
          // Riempie subito il campo di dischi bonus!
          for (let k = 0; k < 6; k++) {
            const fromLeft = k % 2 === 0;
            clays.push({
              x: fromLeft ? -10 - k * 14 : canvas.width + 10 + k * 14,
              y: 160 + randFloat() * 130,
              vx: (fromLeft ? 1 : -1) * (95 + randFloat() * 65),
              vy: -195 - randFloat() * 75,
              r: 18, rot: 0, alive: true, kind: 'bonus'
            });
          }
          popups.push({ x: 170, y: 150, text: '⏱ SLOW-MO FRENZY 5s!', col: '#e9d5ff', life: 1.3 });
          playChord([523, 659, 784, 1046], 0.22, 0.09);
        } else {
          hitCombo += 1;
          const pts = (c.kind === 'bonus' ? 2 : 1) + Math.floor((hitCombo - 1) / 3);
          score += pts;
          scoreEl.textContent = score;
          if (score > Number(bestEl.textContent)) bestEl.textContent = score;
          ctx.onScore(score);
          for (let k = 0; k < 14; k++) {
            const a = randFloat() * Math.PI * 2;
            const sp = 70 + randFloat() * 170;
            shards.push({ x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, rot: randFloat() * 6, vrot: (randFloat() - 0.5) * 14, life: 0.65, col: c.kind === 'bonus' ? '#fde047' : (k % 2 === 0 ? '#f97316' : '#fde047') });
          }
          popups.push({ x: c.x, y: c.y - 12, text: hitCombo >= 3 ? `×${hitCombo} +${pts}!` : `+${pts}`, col: '#fde047', life: 0.85 });
          playChord([587, 880], 0.1, 0.06);
        }
      }
    }
    if (!hitAny && frenzyTimer <= 0) {
      hitCombo = 0;
      popups.push({ x: aim.x, y: aim.y - 10, text: 'VUOTO', col: '#94a3b8', life: 0.5 });
    }
    updateHud();
  };

  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onCancel);

  reset();
  const stopLoop = create120Loop((dt, ts) => {
    if(boss.active){boss.step(dt);boss.draw();return;}
    if (recoil > 0) recoil = Math.max(0, recoil - dt * 5);
    if (muzzleFlash > 0) muzzleFlash = Math.max(0, muzzleFlash - dt);
    if (fastReloadTimer > 0) { fastReloadTimer = Math.max(0, fastReloadTimer - dt); updateHud(); }
    if (frenzyTimer > 0) { frenzyTimer = Math.max(0, frenzyTimer - dt); updateHud(); }

    if (reloadTimer > 0) {
      reloadTimer = Math.max(0, reloadTimer - dt);
      if (!reloadSfxPlayed && reloadTotal > 0.2 && reloadTimer < reloadTotal * 0.55) {
        reloadSfxPlayed = true;
        playReloadSfx();
      }
      if (reloadTimer === 0) updateHud();
    }

    const timeScale = frenzyTimer > 0 ? 0.42 : 1.0;

    if (!over) {
      if (frenzyTimer > 0) {
        // Continua a riempire il campo di dischi bonus in slow-mo!
        frenzySpawnAcc += dt;
        if (frenzySpawnAcc >= 0.45) {
          frenzySpawnAcc = 0;
          const fromLeft = randFloat() < 0.5;
          clays.push({
            x: fromLeft ? -18 : canvas.width + 18,
            y: 170 + randFloat() * 120,
            vx: (fromLeft ? 1 : -1) * (95 + randFloat() * 65),
            vy: -200 - randFloat() * 70,
            r: 18, rot: 0, alive: true, kind: 'bonus'
          });
        }
      } else {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnClayWave();
          spawnTimer = Math.max(1.05, 1.95 - score * 0.016);
        }
      }

      const grav = 210 + Math.min(130, score * 3.2);
      for (const c of clays) {
        if (!c.alive) continue;
        c.vy += grav * dt * timeScale;
        c.x += c.vx * dt * timeScale;
        c.y += c.vy * dt * timeScale;
        c.rot += dt * 7 * timeScale;

        if (c.y > canvas.height + 24 || (c.vx > 0 && c.x > canvas.width + 40) || (c.vx < 0 && c.x < -40)) {
          c.alive = false;
          // Power-up e dischi bonus del Frenzy NON fanno MAI perdere vite se mancati!
          if (c.kind === 'clay' && frenzyTimer <= 0) {
            lives = Math.max(0, lives - 1);
            hitCombo = 0;
            updateHud();
            playTone(165, 0.18, 'sawtooth', 0.07);
            if (lives <= 0) {
              over = true;
              ctx.onScore(score);
              ctx.onGameComplete?.();
            }
          }
        }
      }
      clays = clays.filter((c) => c.alive);
    }

    for (const s of shards) { s.vy += 420 * dt * timeScale; s.x += s.vx * dt * timeScale; s.y += s.vy * dt * timeScale; s.rot += s.vrot * dt; s.life -= dt; }
    shards = shards.filter((s) => s.life > 0);
    for (const sm of smoke) { sm.x += sm.vx * dt; sm.y += sm.vy * dt; sm.r += 16 * dt; sm.life -= dt; }
    smoke = smoke.filter((sm) => sm.life > 0);
    for (const po of popups) { po.y -= 32 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    // Render sky (con tinta viola Slow-Mo in Frenzy!)
    const sky = c2d.createLinearGradient(0, 0, 0, canvas.height);
    sky.addColorStop(0, frenzyTimer > 0 ? '#1b0f35' : '#0b132b');
    sky.addColorStop(0.68, frenzyTimer > 0 ? '#2e1a54' : '#1c2541');
    sky.addColorStop(0.86, '#3a2d4c');
    sky.addColorStop(1, '#14331d');
    c2d.fillStyle = sky;
    c2d.fillRect(0, 0, canvas.width, canvas.height);
    // Animated twilight range: distant clouds, ridgelines and swaying grasses.
    c2d.save();
    const moon=c2d.createRadialGradient(251,77,4,251,77,38);moon.addColorStop(0,'rgba(250,229,185,.75)');moon.addColorStop(1,'rgba(250,229,185,0)');
    c2d.fillStyle=moon;c2d.beginPath();c2d.arc(251,77,38,0,Math.PI*2);c2d.fill();
    c2d.fillStyle='rgba(250,229,185,.85)';c2d.beginPath();c2d.arc(251,77,11,0,Math.PI*2);c2d.fill();
    for(let i=0;i<5;i++){
      const x=((i*103+ts*(.003+i*.0008))%470)-70,y=43+(i%3)*47;
      c2d.fillStyle='rgba(184,197,225,.09)';c2d.beginPath();c2d.ellipse(x,y,55,9,0,0,Math.PI*2);c2d.ellipse(x+25,y-4,38,11,0,0,Math.PI*2);c2d.fill();
    }
    for(let l=0;l<3;l++){c2d.fillStyle=['#283a50','#203b40','#122d2e'][l];c2d.beginPath();c2d.moveTo(0,420);for(let x=0;x<=340;x+=10)c2d.lineTo(x,278+l*31+Math.sin(x*.021+l*2)*16+Math.sin(x*.047)*6);c2d.lineTo(340,420);c2d.closePath();c2d.fill();}
    c2d.fillStyle='#102821';c2d.fillRect(0,373,340,47);
    c2d.strokeStyle='rgba(88,142,107,.46)';c2d.lineWidth=1.4;
    for(let i=0;i<52;i++){const x=i*7,h=12+(i*19%25),bend=Math.sin(ts*.0017+i*.4)*6;c2d.beginPath();c2d.moveTo(x,399);c2d.quadraticCurveTo(x+bend*.4,399-h*.65,x+bend,399-h);c2d.stroke();}
    c2d.restore();

    // Piattelli & Power-up volanti
    for (const c of clays) {
      c2d.save();
      c2d.translate(c.x, c.y);
      if (c.kind === 'pu_fast') {
        drawPowerupBadge(c2d, 'bolt', 0, 0, c.r);
      } else if (c.kind === 'pu_frenzy') {
        drawPowerupBadge(c2d, 'clock', 0, 0, c.r);
      } else {
        c2d.rotate(Math.sin(c.rot) * 0.25);
        const col = c.kind === 'bonus' ? '#fde047' : '#f97316';
        c2d.shadowColor = col; c2d.shadowBlur = 10;
        c2d.fillStyle = col;
        c2d.beginPath(); c2d.ellipse(0, 0, c.r, c.r * 0.44, 0, 0, Math.PI * 2); c2d.fill();
        c2d.shadowBlur = 0;
        c2d.fillStyle = '#fffbeb';
        c2d.beginPath(); c2d.ellipse(0, -2, c.r * 0.65, c.r * 0.18, 0, 0, Math.PI * 2); c2d.fill();
      }
      c2d.restore();
    }

    for (const s of shards) {
      c2d.save();
      c2d.globalAlpha = Math.max(0, s.life / 0.65);
      c2d.translate(s.x, s.y);
      c2d.rotate(s.rot);
      c2d.fillStyle = s.col;
      c2d.fillRect(-4, -2.5, 8, 5);
      c2d.restore();
    }
    for (const sm of smoke) {
      c2d.fillStyle = `rgba(226, 232, 240, ${(sm.life / 0.42) * 0.35})`;
      c2d.beginPath(); c2d.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); c2d.fill();
    }

    const baseAng = Math.atan2(aim.y - 408, aim.x - 170);
    const reloadTilt = reloadTimer > 0 && reloadTotal > 0 ? Math.sin((reloadTimer / reloadTotal) * Math.PI) * 0.4 : 0;
    const kick = recoil * 14;
    c2d.save();
    c2d.translate(170, 408);
    c2d.rotate(baseAng + Math.PI / 2 + reloadTilt);
    c2d.fillStyle = '#78350f';
    c2d.beginPath(); c2d.roundRect(-10, -20 + kick, 20, 38, 6); c2d.fill();
    c2d.fillStyle = '#475569';
    c2d.fillRect(-7, -76 + kick, 6, 62);
    c2d.fillRect(1, -76 + kick, 6, 62);
    c2d.fillStyle = '#94a3b8';
    c2d.fillRect(-5, -76 + kick, 2, 62);
    c2d.fillRect(3, -76 + kick, 2, 62);
    if (muzzleFlash > 0) {
      c2d.fillStyle = '#fef08a';
      c2d.shadowColor = '#f97316'; c2d.shadowBlur = 22;
      c2d.beginPath(); c2d.arc(0, -84 + kick, 16, 0, Math.PI * 2); c2d.fill();
      c2d.shadowBlur = 0;
    }
    c2d.restore();

    c2d.strokeStyle = frenzyTimer > 0 ? '#e9d5ff' : (reloadTimer > 0 ? '#94a3b8' : '#f97316');
    c2d.lineWidth = 2;
    c2d.beginPath(); c2d.arc(aim.x, aim.y, 16, 0, Math.PI * 2); c2d.stroke();
    if (reloadTimer > 0 && reloadTotal > 0) {
      const pct = 1 - reloadTimer / reloadTotal;
      c2d.strokeStyle = '#fde047';
      c2d.lineWidth = 3;
      c2d.beginPath(); c2d.arc(aim.x, aim.y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct); c2d.stroke();
    } else {
      c2d.beginPath();
      c2d.moveTo(aim.x - 6, aim.y); c2d.lineTo(aim.x + 6, aim.y);
      c2d.moveTo(aim.x, aim.y - 6); c2d.lineTo(aim.x, aim.y + 6);
      c2d.stroke();
    }

    for (const po of popups) {
      c2d.fillStyle = po.col;
      c2d.globalAlpha = Math.max(0, po.life / 1.0);
      c2d.font = '800 15px "Space Grotesk", sans-serif';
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
      c2d.fillText(bossVictory?'EL SILBON SCONFITTO':`Piattelli colpiti: ${score} pt`, 170, 196);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per riprovare subito', 170, 226);
    }
  }, stage);

  return () => {
    stopLoop();boss.dispose();
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onCancel);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onCancel);
  };
}

