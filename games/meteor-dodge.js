import { drawPowerupBadge, getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 7. METEOR DODGE (Avatar Terrain Dodge + timed Half-Arena Meteor!)
// ============================================================
export function mountMeteorDodge(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, playLaserWipeSfx, playShieldShimmerSfx, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="md-score">0</strong></span>
      <span id="md-status" class="gm-pill">Sopravvivi!</span>
      <span>Record: <strong id="md-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="md-canvas" width="340" height="420" class="gm-canvas"></canvas>
    </div>
    <p class="gm-hint">Muovi il tuo avatar (dito, mouse o frecce/A-D)! Occhio all’allerta Meteorite (40%/s · Death ogni 5s)</p>
  `;

  const canvas = stage.querySelector('#md-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#md-score');
  const statusEl = stage.querySelector('#md-status');
  const bestEl = stage.querySelector('#md-best');

  const GROUND_Y = 368;
  const avatarImg = new Image();
  avatarImg.src = ctx.avatarImg;

  const skyGrad = c2d.createLinearGradient(0, 0, 0, canvas.height);
  skyGrad.addColorStop(0, '#070b18');
  skyGrad.addColorStop(0.65, '#12172f');
  skyGrad.addColorStop(1, '#1e162e');

  const bgStars = Array.from({ length: 32 }, () => ({
    x: randFloat() * canvas.width,
    y: randFloat() * 270,
    r: 0.7 + randFloat() * 1.4,
    ph: randFloat() * Math.PI * 2
  }));

  let score = 0;
  let survivalAcc = 0;
  let dodgeCombo = 0;
  let hasShield = false;
  let over = false;
  let elapsed = 0;

  let player = { x: 170, y: GROUND_Y, vx: 0, r: 19, tilt: 0, bob: 0 };
  let targetX = null;
  let keys = { left: false, right: false };

  let hazards = [];
  let spawnTimer = 0.5;
  let meteorCheckTimer = 1.0;
  let meteor = null;          // { side: 0|1, phase: 'warn'|'crater', t, x, y, rot }
  let chest = null;           // { x, y, holdTime, maxHold: 5, life: 16, pulse: 0 } (5% su meteorite -> +150 pt!)
  let particles = [];
  let shockwaves = [];
  let popups = [];
  let dust = [];
  let shake = 0;
  let flashAlpha = 0;
  let flashColor = '255, 237, 213';
  let meteorDeath = false;
  let deathIntroTimer = 0;

  const updateHud = () => {
    if (meteor && meteor.phase === 'warn') {
      statusEl.textContent = meteorDeath ? '☄️ DEATH!' : '⚠ METEORITE!';
    } else if (chest) {
      statusEl.textContent = `Forziere ${chest.holdTime.toFixed(1)}/${chest.maxHold.toFixed(1)}s`;
    } else if (hasShield) {
      statusEl.textContent = dodgeCombo >= 2 ? `Scudo · ×${dodgeCombo}` : (meteorDeath ? '☄️ Scudo DEATH' : 'Scudo Attivo');
    } else if (meteorDeath) {
      statusEl.textContent = dodgeCombo >= 2 ? `☄️ DEATH · ×${dodgeCombo}` : '☄️ METEOR DEATH';
    } else {
      statusEl.textContent = dodgeCombo >= 2 ? `Combo ×${dodgeCombo}` : 'Sopravvivi!';
    }
  };

  const reset = () => {
    score = 0; survivalAcc = 0; dodgeCombo = 0; hasShield = false; over = false; elapsed = 0;
    player = { x: 170, y: GROUND_Y, vx: 0, r: 19, tilt: 0, bob: 0 };
    targetX = null;
    hazards = []; spawnTimer = 0.45; meteorCheckTimer = 1.0; meteor = null; chest = null;
    particles = []; shockwaves = []; popups = []; dust = [];
    shake = 0; flashAlpha = 0; flashColor = '255, 237, 213';
    deathIntroTimer = 0;
    // 5% di chance a inizio partita di entrare in modalità segreta METEOR DEATH!
    meteorDeath = randFloat() < 0.05;
    meteorCheckTimer = meteorDeath ? 5 : 1;
    if (meteorDeath) {
      deathIntroTimer = 2.6;
      shake = 0.42;
      flashColor = '239, 68, 68';
      flashAlpha = 0.65;
      shockwaves.push({ x: 170, y: 200, r: 14, maxR: 190, life: 0.7, maxLife: 0.7 });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + randFloat() * 0.25;
        const sp = 85 + randFloat() * 195;
        particles.push({
          x: 170,
          y: 200,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          life: 0.85,
          maxLife: 0.85,
          r: 2.5 + randFloat() * 3.5,
          col: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#f97316' : '#ef4444'
        });
      }
      playTone(85, 0.45, 'triangle', 0.14);
      setTimeout(() => playChord([146, 220, 293, 440], 0.35, 0.09), 120);
    }
    scoreEl.textContent = '0';
    updateHud();
  };

  const triggerMeteor = () => {
    const side = randFloat() < 0.5 ? 0 : 1; // 0 = metà sinistra, 1 = metà destra
    const cx = side === 0 ? 85 : 255;
    meteor = {
      side,
      phase: 'warn',
      t: 0,
      warnDur: 1.35,
      targetX: cx,
      x: cx + (side === 0 ? -90 : 90),
      y: -95,
      rot: 0
    };
    updateHud();
    // Sirena morbida di allerta meteorite
    playTone(520, 0.14, 'triangle', 0.075);
    setTimeout(() => { if (!over) playTone(680, 0.14, 'triangle', 0.075); }, 180);
  };

  const spawnHazard = () => {
    const r = randFloat();
    // Power-up chiaramente riconoscibili (luminosi):
    // 6% Flash Bianco (cancella tutti gli oggetti!), 5% Scudo, 8% Stella (+5)
    if (r < 0.06) {
      hazards.push({
        kind: 'wipe',
        x: 28 + randFloat() * (canvas.width - 56),
        y: -22,
        vx: 0,
        vy: 132 + Math.min(70, elapsed * 1.6),
        r: 14,
        rot: 0,
        vrot: 3.5
      });
      return;
    }
    if (r < 0.11 && !hasShield && !hazards.some(h=>h.kind==='shield'&&!h.dead)) {
      hazards.push({
        kind: 'shield',
        x: 28 + randFloat() * (canvas.width - 56),
        y: -22,
        vx: 0,
        vy: 132 + Math.min(70, elapsed * 1.6),
        r: 14,
        rot: 0,
        vrot: 2.5
      });
      return;
    }
    if (r < 0.20) {
      hazards.push({
        kind: 'star',
        x: 26 + randFloat() * (canvas.width - 52),
        y: -20,
        vx: (randFloat() - 0.5) * 30,
        vy: 135 + Math.min(85, elapsed * 2.0),
        r: 13,
        rot: 0,
        vrot: 4.5
      });
      return;
    }
    // Ostacoli reali differenziati (armi & spazzatura — niente sfere blu!):
    // 'anvil' (incudine pesante), 'sword' (spada/pugnale rotante), 'trash' (lattina/spazzatura)
    const kind = r < 0.48 ? 'anvil' : r < 0.76 ? 'sword' : 'trash';
    const spdBase = 165 + Math.min(185, elapsed * 3.8);
    hazards.push({
      kind,
      x: 24 + randFloat() * (canvas.width - 48),
      y: -24,
      vx: kind === 'trash' ? (randFloat() - 0.5) * 55 : (randFloat() - 0.5) * 24,
      vy: spdBase + randFloat() * 70,
      r: kind === 'anvil' ? 15 : kind === 'sword' ? 14 : 13,
      rot: randFloat() * Math.PI * 2,
      vrot: kind === 'sword' ? 10 : kind === 'trash' ? 7 : (randFloat() - 0.5) * 3.5,
      nearMissed: false
    });
  };

  const hitPlayer = () => {
    if (hasShield) {
      hasShield = false;
      shake = 0.22;
      flashColor = '56, 189, 248';
      flashAlpha = 0.35;
      for (let i = 0; i < 18; i++) {
        const a = randFloat() * Math.PI * 2;
        particles.push({ x: player.x, y: player.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, life: 0.55, maxLife: 0.55, r: 3, col: '#38bdf8' });
      }
      popups.push({ x: player.x, y: player.y - 34, text: 'SCUDO SALVATO!', col: '#7dd3fc', life: 0.95 });
      playTone(360, 0.16, 'triangle', 0.09);
      if (navigator.vibrate) navigator.vibrate([20, 20, 20]);
      updateHud();
      return;
    }
    over = true;
    shake = 0.35;
    flashColor = '255, 200, 200';
    flashAlpha = 0.45;
    for (let i = 0; i < 24; i++) {
      const a = randFloat() * Math.PI * 2;
      const sp = 70 + randFloat() * 190;
      particles.push({ x: player.x, y: player.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.75, maxLife: 0.75, r: 2.5 + randFloat() * 3, col: '#fb7185' });
    }
    playTone(145, 0.28, 'sawtooth', 0.08);
    if (navigator.vibrate) navigator.vibrate([30, 20, 40]);
    ctx.onScore(score);
    ctx.onGameComplete?.();
    if (score > Number(bestEl.textContent)) bestEl.textContent = score;
  };

  const onDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    targetX = getCanvasPoint(canvas, e).x;
  };
  const onMove = (e) => {
    if (over) return;
    if (e.buttons > 0 || e.pointerType === 'touch') {
      targetX = getCanvasPoint(canvas, e).x;
    }
  };
  const onUp = () => { targetX = null; };
  const onKeyDown = (e) => {
    if (!stage.isConnected) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { keys.left = true; targetX = null; }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { keys.right = true; targetX = null; }
    if (e.code === 'Space' && over) { e.preventDefault(); reset(); }
  };
  const onKeyUp = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  reset();
  const stopLoop = create120Loop((dt, ts) => {
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.8);

    if (!over) {
      elapsed += dt;
      survivalAcc += dt;
      if (survivalAcc >= 0.5) {
        survivalAcc -= 0.5;
        score += 1;
        scoreEl.textContent = score;
        if (score > Number(bestEl.textContent)) bestEl.textContent = score;
      }

      // Movimento fluido dell'avatar sul terreno
      const prevVx = player.vx;
      if (targetX != null) {
        const dx = targetX - player.x;
        player.vx = Math.max(-390, Math.min(390, dx * 12));
      } else {
        const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        player.vx += (dir * 320 - player.vx) * Math.min(1, dt * 18);
      }
      player.x = Math.max(player.r + 6, Math.min(canvas.width - player.r - 6, player.x + player.vx * dt));
      player.tilt += (Math.max(-0.28, Math.min(0.28, player.vx / 900)) - player.tilt) * Math.min(1, dt * 16);
      if (Math.abs(player.vx) > 45) {
        player.bob += dt * 16;
        // Nuvolette di polvere sui cambi di direzione o corsa
        if ((Math.sign(prevVx) !== Math.sign(player.vx) && Math.abs(player.vx) > 100) || randFloat() < dt * 14) {
          dust.push({ x: player.x - Math.sign(player.vx) * 10, y: GROUND_Y + player.r - 2, vx: -player.vx * 0.12 + (randFloat() - 0.5) * 20, vy: -12 - randFloat() * 24, r: 3 + randFloat() * 3, life: 0.35 });
        }
      }

      // Spawn oggetti vari
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnHazard();
        spawnTimer = Math.max(0.24, 0.72 - elapsed * 0.011);
      }

      if (deathIntroTimer > 0) deathIntroTimer = Math.max(0, deathIntroTimer - dt);

      // Normal: 40% each second; Death: guaranteed every five seconds.
      meteorCheckTimer -= dt;
      if (meteorCheckTimer <= 0) {
        meteorCheckTimer += meteorDeath ? 5 : 1;
        if (!meteor && (meteorDeath || randFloat() < 0.40)) {
          triggerMeteor();
        }
      }

      // Aggiorna Meteorite (3 fasi: warn -> impact -> crater)
      if (meteor) {
        meteor.t += dt;
        meteor.rot += dt * 2.8;
        if (meteor.phase === 'warn') {
          const p = Math.min(1, meteor.t / meteor.warnDur);
          const ease = p * p * p; // Accelera vertiginosamente in picchiata!
          const startX = meteor.targetX + (meteor.side === 0 ? -75 : 75);
          meteor.x = startX + (meteor.targetX - startX) * ease;
          meteor.y = -85 + (GROUND_Y - 12 - (-85)) * ease;

          // Coda di fiamme e fumo dietro il meteorite
          for (let k = 0; k < 2; k++) {
            particles.push({
              x: meteor.x + (randFloat() - 0.5) * 34,
              y: meteor.y - 16 + (randFloat() - 0.5) * 20,
              vx: (meteor.side === 0 ? -40 : 40) + (randFloat() - 0.5) * 50,
              vy: -90 - randFloat() * 80,
              life: 0.45, maxLife: 0.45,
              r: 4 + randFloat() * 6,
              col: k === 0 ? '#fb923c' : '#fde047'
            });
          }

          if (meteor.t >= meteor.warnDur) {
            const protectedHalf=hasShield&&(meteor.side===0?player.x<170:player.x>=170);
            if(protectedHalf){
              hasShield=false;score+=100;scoreEl.textContent=score;if(score>Number(bestEl.textContent))bestEl.textContent=score;ctx.onScore(score);
              meteor.phase='reverse';meteor.t=0;meteor.x=player.x;meteor.reverseX=player.x;
              flashColor='56,189,248';flashAlpha=.5;shake=.2;
              popups.push({x:player.x,y:player.y-42,text:'RESPINTO! +100',col:'#7dd3fc',life:1.2});
              playChord([392,587,880],.22,.09);updateHud();
            }else{
            // IMPATTO!
            meteor.phase = 'crater';
            meteor.t = 0;
            shake = 0.48;
            flashAlpha = 0.65;
            shockwaves.push({ x: meteor.targetX, y: GROUND_Y + 12, r: 16, maxR: 165, life: 0.55, maxLife: 0.55 });
            for (let i = 0; i < 36; i++) {
              const a = -Math.PI * randFloat();
              const sp = 90 + randFloat() * 260;
              particles.push({
                x: meteor.targetX + (randFloat() - 0.5) * 110,
                y: GROUND_Y + 6,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - 40,
                life: 0.85, maxLife: 0.85,
                r: 3 + randFloat() * 5,
                col: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#f97316' : '#ef4444'
              });
            }
            playTone(72, 0.36, 'triangle', 0.14);
            playTone(115, 0.24, 'sawtooth', 0.08);
            if (navigator.vibrate) navigator.vibrate([45, 25, 60]);

            // Controlla se il player è nella metà colpita (0..170 o 170..340)
            const inDangerHalf = meteor.side === 0 ? (player.x < 170) : (player.x >= 170);
            if (inDangerHalf) {
              hitPlayer();
            } else {
              dodgeCombo += 1;
              const pts = 10 + Math.min(20, (dodgeCombo - 1) * 5);
              score += pts;
              scoreEl.textContent = score;
              if (score > Number(bestEl.textContent)) bestEl.textContent = score;
              ctx.onScore(score);
              popups.push({ x: player.x, y: player.y - 34, text: `METEORITE SCHIVATO! +${pts}`, col: '#fde047', life: 1.2 });
              playChord([523, 659, 784, 1046], 0.18, 0.08);
            }
            // 10% di chance che il meteorite lasci un FORZIERE D'ORO (+250 pt: 2.5s normale, 0.4s in METEOR DEATH!)
            if (!over && !chest && randFloat() < 0.10) {
              const reqHold = meteorDeath ? 0.4 : 2.5;
              chest = { x: meteor.targetX, y: GROUND_Y + 4, holdTime: 0, maxHold: reqHold, life: 18, pulse: 0 };
              popups.push({ x: meteor.targetX, y: GROUND_Y - 26, text: `FORZIERE! RESTA ${reqHold}s (+250)`, col: '#fef08a', life: 1.5 });
              playChord([587, 880, 1175], 0.2, 0.08);
            }
            updateHud();
            }
          }
        } else if (meteor.phase === 'reverse') {
          const p=Math.min(1,meteor.t/.75),ease=p*p;
          meteor.x=meteor.reverseX+(meteor.side===0?-110:110)*ease;meteor.y=GROUND_Y-12-(GROUND_Y+100)*ease;meteor.rot-=dt*7;
          particles.push({x:meteor.x,y:meteor.y+20,vx:(randFloat()-.5)*60,vy:80,life:.32,maxLife:.32,r:5,col:'#7dd3fc'});
          if(p>=1){meteor=null;updateHud();}
        } else if (meteor.phase === 'crater') {
          if (meteor.t >= 0.95) {
            meteor = null;
            updateHud();
          }
        }
      }

      // Aggiorna Forziere del Meteorite (5s consecutivi sopra = +150 pt!)
      if (chest) {
        chest.pulse += dt * 5;
        const onChest = Math.abs(player.x - chest.x) < 34;
        if (onChest) {
          chest.holdTime += dt;
          updateHud();
          if (chest.holdTime >= chest.maxHold) {
            score += 250;
            scoreEl.textContent = score;
            if (score > Number(bestEl.textContent)) bestEl.textContent = score;
            ctx.onScore(score);
            flashColor = '254, 240, 138';
            flashAlpha = 0.55;
            shake = 0.28;
            for (let i = 0; i < 32; i++) {
              const a = -Math.PI * randFloat();
              const sp = 90 + randFloat() * 210;
              particles.push({ x: chest.x, y: chest.y - 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.9, maxLife: 0.9, r: 3 + randFloat() * 3, col: i % 2 === 0 ? '#fde047' : '#fb923c' });
            }
            popups.push({ x: chest.x, y: chest.y - 36, text: 'FORZIERE APERTO! +250!', col: '#fef08a', life: 1.5 });
            playChord([523, 659, 784, 1046, 1318], 0.28, 0.09);
            chest = null;
            updateHud();
          }
        } else {
          // Non consecutivo -> il timer si azzera!
          if (chest.holdTime > 0) {
            chest.holdTime = 0;
            updateHud();
          }
          chest.life -= dt;
          if (chest.life <= 0) {
            chest = null;
            updateHud();
          }
        }
      }

      // Aggiorna oggetti che cadono
      for (const h of hazards) {
        if (h.dead) continue;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.vrot * dt;
        if (h.x < h.r + 4) { h.x = h.r + 4; h.vx = Math.abs(h.vx); }
        if (h.x > canvas.width - h.r - 4) { h.x = canvas.width - h.r - 4; h.vx = -Math.abs(h.vx); }

        const dist = Math.hypot(h.x - player.x, h.y - player.y);
        if (h.kind === 'wipe') {
          if (dist < player.r + h.r + 6) {
            h.dead = true;
            // FLASH BIANCO: vaporizza TUTTI gli ostacoli in caduta con animazione bianca!
            flashColor = '255, 255, 255';
            flashAlpha = 0.85;
            shake = 0.22;
            shockwaves.push({ x: player.x, y: player.y, r: 16, maxR: 260, life: 0.5, maxLife: 0.5, color: '255, 255, 255' });
            let cleared = 0;
            for (const other of hazards) {
              if (!other.dead && (other.kind === 'anvil' || other.kind === 'sword' || other.kind === 'trash')) {
                other.dead = true;
                cleared += 1;
                for (let i = 0; i < 8; i++) {
                  const a = randFloat() * Math.PI * 2;
                  particles.push({ x: other.x, y: other.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.5, maxLife: 0.5, r: 2.8, col: '#ffffff' });
                }
              }
            }
            const bonus = 5 + cleared * 2;
            score += bonus;
            scoreEl.textContent = score;
            if (score > Number(bestEl.textContent)) bestEl.textContent = score;
            ctx.onScore(score);
            popups.push({ x: player.x, y: player.y - 36, text: `PULIZIA BIANCA! +${bonus}`, col: '#ffffff', life: 1.0 });
            if (typeof playLaserWipeSfx === 'function') playLaserWipeSfx();
            else playChord([784, 988, 1175, 1568], 0.22, 0.08);
          }
        } else if (h.kind === 'shield') {
          if (dist < player.r + h.r + 6) {
            h.dead = true;
            hasShield = true;
            updateHud();
            for (let i = 0; i < 14; i++) {
              const a = randFloat() * Math.PI * 2;
              particles.push({ x: h.x, y: h.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.45, maxLife: 0.45, r: 2.6, col: '#38bdf8' });
            }
            popups.push({ x: h.x, y: h.y - 12, text: 'SCUDO ATTIVO!', col: '#7dd3fc', life: 0.9 });
            if (typeof playShieldShimmerSfx === 'function') playShieldShimmerSfx();
            else playTone(620, 0.14, 'triangle', 0.08);
          }
        } else if (h.kind === 'star') {
          if (dist < player.r + h.r + 4) {
            h.dead = true;
            dodgeCombo += 1;
            const pts = 5 + Math.min(10, dodgeCombo);
            score += pts;
            scoreEl.textContent = score;
            if (score > Number(bestEl.textContent)) bestEl.textContent = score;
            ctx.onScore(score);
            updateHud();
            popups.push({ x: h.x, y: h.y - 10, text: `+${pts} STELLA!`, col: '#fde047', life: 0.9 });
            for (let i = 0; i < 12; i++) {
              const a = randFloat() * Math.PI * 2;
              particles.push({ x: h.x, y: h.y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, life: 0.45, maxLife: 0.45, r: 2.5, col: '#fde047' });
            }
            playChord([659, 880], 0.12, 0.07);
          }
        } else {
          if (dist < player.r + h.r - 5) {
            h.dead = true;
            hitPlayer();
          } else if (!h.nearMissed && dist < player.r + h.r + 16 && h.y > player.y - 8) {
            h.nearMissed = true;
            dodgeCombo += 1;
            const pts = 3;
            score += pts;
            scoreEl.textContent = score;
            if (score > Number(bestEl.textContent)) bestEl.textContent = score;
            updateHud();
            popups.push({ x: player.x, y: player.y - 30, text: `SFIORATO! +${pts}`, col: '#fde047', life: 0.75 });
            playTone(740, 0.05, 'sine', 0.05);
          }
        }

        if (h.y + h.r >= GROUND_Y + player.r + 2) {
          h.dead = true;
          if (h.kind === 'anvil' || h.kind === 'sword' || h.kind === 'trash') {
            for (let i = 0; i < 5; i++) {
              particles.push({ x: h.x, y: GROUND_Y + player.r, vx: (randFloat() - 0.5) * 85, vy: -30 - randFloat() * 55, life: 0.35, maxLife: 0.35, r: 2.2, col: '#94a3b8' });
            }
          }
        }
      }
      hazards = hazards.filter((h) => !h.dead);
    }

    for (const pt of particles) { pt.vy += 420 * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt; }
    dust = dust.filter((d) => d.life > 0);
    for (const sw of shockwaves) {
      sw.life -= dt;
      sw.r = 16 + (sw.maxR - 16) * (1 - Math.max(0, sw.life / sw.maxLife));
    }
    shockwaves = shockwaves.filter((sw) => sw.life > 0);
    for (const po of popups) { po.y -= 36 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    // ==================== RENDER CINEMATOGRAFICO ====================
    c2d.save();
    if (shake > 0) {
      const mag = shake * 18;
      c2d.translate((randFloat() - 0.5) * mag, (randFloat() - 0.5) * mag);
    }

    // Cielo stellato
    c2d.fillStyle = skyGrad;
    c2d.fillRect(0, 0, canvas.width, canvas.height);
    if (meteorDeath) {
      c2d.fillStyle = 'rgba(153, 27, 27, 0.28)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
    }
    // Pure background: deterministic slow parallax (never collides with avatar).
    for(const [i,p] of [{x:72,y:103,r:27,col:'#bba1dd'},{x:270,y:67,r:17,col:'#89cbe6'},{x:212,y:165,r:10,col:'#eac09a'}].entries()){
      const x=p.x+Math.sin(ts*.00012+i*2)*30,y=p.y+Math.cos(ts*.00009+i)*7,g=c2d.createRadialGradient(x-p.r*.35,y-p.r*.45,1,x,y,p.r);
      g.addColorStop(0,p.col);g.addColorStop(1,'#17213b');c2d.fillStyle=g;c2d.globalAlpha=.6;c2d.beginPath();c2d.arc(x,y,p.r,0,Math.PI*2);c2d.fill();
      if(i===0){c2d.strokeStyle='#cbb3e48a';c2d.lineWidth=2;c2d.beginPath();c2d.ellipse(x,y,p.r*1.6,p.r*.38,-.3,0,Math.PI*2);c2d.stroke();}
    }c2d.globalAlpha=1;
    for(let i=0;i<7;i++){const p=((ts*.057+i*117)%650),x=(i*89+70-p*.35)%420+30,y=p-100;
      if(y>270)continue;const g=c2d.createLinearGradient(x+22,y-45,x,y);g.addColorStop(0,'#9ccfff00');g.addColorStop(1,'#9ccfff80');c2d.strokeStyle=g;c2d.lineWidth=1.3;c2d.beginPath();c2d.moveTo(x+22,y-45);c2d.lineTo(x,y);c2d.stroke();
    }
    for (const s of bgStars) {
      const a = 0.25 + 0.75 * Math.abs(Math.sin(ts * 0.002 + s.ph));
      c2d.fillStyle = `rgba(248, 250, 252, ${a})`;
      c2d.beginPath(); c2d.arc(s.x, s.y, s.r, 0, Math.PI * 2); c2d.fill();
    }

    // ZONA ALLERTA METEORITE (copre esattamente mezza area!)
    if (meteor && meteor.phase === 'warn') {
      const x0 = meteor.side === 0 ? 0 : 170;
      const pulse = 0.14 + 0.18 * Math.abs(Math.sin(ts * 0.018));
      c2d.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      c2d.fillRect(x0, 0, 170, GROUND_Y + player.r + 4);
      // Bordo linea di divisione centrale lampeggiante
      c2d.strokeStyle = `rgba(254, 202, 202, ${0.4 + pulse * 1.5})`;
      c2d.lineWidth = 3;
      c2d.setLineDash([8, 6]);
      c2d.beginPath(); c2d.moveTo(170, 0); c2d.lineTo(170, GROUND_Y + player.r + 4); c2d.stroke();
      c2d.setLineDash([]);
      // Testo pericolo
      c2d.fillStyle = '#fef08a';
      c2d.font = '800 15px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText('⚠ METEORITE! ⚠', x0 + 85, 58);
      c2d.fillStyle = '#fecaca';
      c2d.font = '700 12px Inter, sans-serif';
      c2d.fillText(meteor.side === 0 ? 'VAI A DESTRA →' : '← VAI A SINISTRA', x0 + 85, 78);
      // Ombra che si allarga sul terreno!
      const prog = Math.min(1, meteor.t / meteor.warnDur);
      c2d.fillStyle = `rgba(0,0,0,${0.25 + prog * 0.45})`;
      c2d.beginPath();
      c2d.ellipse(meteor.targetX, GROUND_Y + player.r + 2, 18 + prog * 68, 5 + prog * 8, 0, 0, Math.PI * 2);
      c2d.fill();
    }

    // Terreno
    c2d.fillStyle = '#181c30';
    c2d.fillRect(0, GROUND_Y + player.r + 2, canvas.width, canvas.height);
    c2d.fillStyle = 'rgba(139, 92, 246, 0.35)';
    c2d.fillRect(0, GROUND_Y + player.r + 2, canvas.width, 2);

    // Cratere lavico dopo l'impatto del meteorite
    if (meteor && meteor.phase === 'crater') {
      const fade = Math.max(0, 1 - meteor.t / 0.95);
      const x0 = meteor.side === 0 ? 0 : 170;
      const lavaG = c2d.createRadialGradient(meteor.targetX, GROUND_Y + player.r + 2, 8, meteor.targetX, GROUND_Y + player.r + 2, 90);
      lavaG.addColorStop(0, `rgba(253, 224, 71, ${fade * 0.85})`);
      lavaG.addColorStop(0.45, `rgba(249, 115, 22, ${fade * 0.65})`);
      lavaG.addColorStop(1, 'rgba(239, 68, 68, 0)');
      c2d.fillStyle = lavaG;
      c2d.fillRect(x0, GROUND_Y - 50, 170, 90);
    }

    // Onde d'urto ellittiche sul terreno (o onda bianca del Wipe!)
    for (const sw of shockwaves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      c2d.strokeStyle = `rgba(${sw.color || '253, 224, 71'}, ${a})`;
      c2d.lineWidth = 4 * a + 1;
      c2d.beginPath();
      if (sw.color === '255, 255, 255') {
        c2d.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      } else {
        c2d.ellipse(sw.x, sw.y, sw.r, sw.r * 0.28, 0, 0, Math.PI * 2);
      }
      c2d.stroke();
    }

    // FORZIERE D'ORO del Meteorite (resta 5s consecutivi sopra = +150 pt!)
    if (chest) {
      const cx = chest.x, cy = chest.y;
      const pct = Math.min(1, chest.holdTime / chest.maxHold);
      c2d.save();
      c2d.shadowColor = '#facc15';
      c2d.shadowBlur = 14 + Math.sin(chest.pulse) * 5;
      // Corpo forziere legno + bande d'oro
      c2d.fillStyle = '#92400e';
      c2d.strokeStyle = '#facc15';
      c2d.lineWidth = 2.2;
      c2d.beginPath(); c2d.roundRect(cx - 18, cy - 10, 36, 24, 5); c2d.fill(); c2d.stroke();
      c2d.fillStyle = '#facc15';
      c2d.fillRect(cx - 18, cy - 1, 36, 4);
      c2d.fillRect(cx - 4, cy - 4, 8, 9);
      c2d.shadowBlur = 0;
      // Anello progresso 5s attorno al forziere
      c2d.strokeStyle = 'rgba(255,255,255,0.2)';
      c2d.lineWidth = 4;
      c2d.beginPath(); c2d.arc(cx, cy + 2, 29, 0, Math.PI * 2); c2d.stroke();
      if (pct > 0) {
        c2d.strokeStyle = '#fde047';
        c2d.lineWidth = 4.5;
        c2d.beginPath(); c2d.arc(cx, cy + 2, 29, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct); c2d.stroke();
      }
      c2d.fillStyle = '#fef08a';
      c2d.font = '800 11px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(pct > 0 ? `${(chest.maxHold - chest.holdTime).toFixed(1)}s` : '+250', cx, cy - 18);
      c2d.restore();
    }

    // Polvere ai piedi
    for (const d of dust) {
      c2d.fillStyle = `rgba(226, 232, 240, ${(d.life / 0.35) * 0.45})`;
      c2d.beginPath(); c2d.arc(d.x, d.y, d.r, 0, Math.PI * 2); c2d.fill();
    }

    // Oggetti che cadono (Power-up luminosi vs Spazzatura/Armi scure!)
    for (const h of hazards) {
      const hProg = Math.max(0.15, Math.min(1, h.y / GROUND_Y));
      c2d.fillStyle = `rgba(0,0,0,${0.32 * hProg})`;
      c2d.beginPath(); c2d.ellipse(h.x, GROUND_Y + player.r + 2, h.r * hProg, 3.5, 0, 0, Math.PI * 2); c2d.fill();

      c2d.save();
      c2d.translate(h.x, h.y);
      if (h.kind === 'wipe') {
        drawPowerupBadge(c2d, 'wipe', 0, 0, h.r);
      } else if (h.kind === 'shield') {
        drawPowerupBadge(c2d, 'shield', 0, 0, h.r);
      } else if (h.kind === 'star') {
        drawPowerupBadge(c2d, 'star', 0, 0, h.r);
      } else if (h.kind === 'anvil') {
        // INCUDINE DI FERRO (ostacolo pesante)
        c2d.rotate(h.rot * 0.25);
        c2d.fillStyle = '#334155';
        c2d.strokeStyle = '#94a3b8'; c2d.lineWidth = 1.6;
        c2d.beginPath();
        c2d.moveTo(-15, -8); c2d.lineTo(15, -8); c2d.lineTo(11, 0);
        c2d.lineTo(7, 0); c2d.lineTo(11, 10); c2d.lineTo(-11, 10);
        c2d.lineTo(-7, 0); c2d.lineTo(-11, 0); c2d.closePath();
        c2d.fill(); c2d.stroke();
      } else if (h.kind === 'sword') {
        // SPADA / PUGNALE ROTANTE (arma)
        c2d.rotate(h.rot);
        // Lama metallica
        c2d.fillStyle = '#e2e8f0';
        c2d.beginPath(); c2d.moveTo(0, -17); c2d.lineTo(4, 4); c2d.lineTo(-4, 4); c2d.closePath(); c2d.fill();
        // Elsa rossa
        c2d.fillStyle = '#ef4444';
        c2d.fillRect(-8, 4, 16, 3.5);
        c2d.fillStyle = '#78350f';
        c2d.fillRect(-2.2, 7.5, 4.4, 7);
      } else {
        // SPAZZATURA (lattina schiacciata verde-marrone)
        c2d.rotate(h.rot);
        c2d.fillStyle = '#4d7c0f';
        c2d.strokeStyle = '#a3e635'; c2d.lineWidth = 1.3;
        c2d.beginPath(); c2d.roundRect(-8, -11, 16, 22, 4); c2d.fill(); c2d.stroke();
        c2d.fillStyle = '#1e293b';
        c2d.fillRect(-8, -3, 16, 5);
      }
      c2d.restore();
    }

    // Meteorite in picchiata o respinto dallo scudo.
    if (meteor && (meteor.phase === 'warn'||meteor.phase==='reverse')) {
      const reversed=meteor.phase==='reverse';
      c2d.save();
      c2d.translate(meteor.x, meteor.y);
      // Aura di fuoco
      const fireG = c2d.createRadialGradient(0, 0, 12, 0, 0, 56);
      fireG.addColorStop(0, reversed?'rgba(186,230,253,.95)':'rgba(254, 240, 138, 0.95)');
      fireG.addColorStop(0.5, reversed?'rgba(56,189,248,.75)':'rgba(249, 115, 22, 0.75)');
      fireG.addColorStop(1, 'rgba(239, 68, 68, 0)');
      c2d.fillStyle = fireG;
      c2d.beginPath(); c2d.arc(0, 0, 56, 0, Math.PI * 2); c2d.fill();
      // Roccia del meteorite con crateri
      c2d.rotate(meteor.rot);
      c2d.fillStyle = '#7c2d12';
      c2d.strokeStyle = '#fb923c'; c2d.lineWidth = 3;
      c2d.beginPath(); c2d.arc(0, 0, 32, 0, Math.PI * 2); c2d.fill(); c2d.stroke();
      c2d.fillStyle = '#431407';
      c2d.beginPath(); c2d.arc(-10, -8, 7, 0, Math.PI * 2); c2d.arc(11, 6, 5.5, 0, Math.PI * 2); c2d.arc(-4, 13, 4.5, 0, Math.PI * 2); c2d.fill();
      c2d.restore();
    }

    // Avatar del giocatore sul terreno (con bobbing e tilt elastico!)
    if (!over) {
      const bobY = Math.abs(Math.sin(player.bob)) * (Math.abs(player.vx) > 45 ? -4 : 0);
      c2d.save();
      c2d.translate(player.x, player.y + bobY);
      c2d.rotate(player.tilt);
      c2d.beginPath(); c2d.arc(0, 0, player.r, 0, Math.PI * 2); c2d.closePath();
      c2d.save();
      c2d.clip();
      if (avatarImg.complete && avatarImg.naturalWidth > 0) {
        c2d.drawImage(avatarImg, -player.r, -player.r, player.r * 2, player.r * 2);
      } else {
        c2d.fillStyle = '#8b5cf6'; c2d.fillRect(-player.r, -player.r, player.r * 2, player.r * 2);
      }
      c2d.restore();
      c2d.strokeStyle = hasShield ? '#38bdf8' : (dodgeCombo >= 3 ? '#facc15' : '#a78bfa');
      c2d.lineWidth = hasShield ? 3.2 : 2.6;
      c2d.stroke();
      if (hasShield) {
        c2d.strokeStyle = 'rgba(56, 189, 248, 0.78)';
        c2d.fillStyle = 'rgba(56, 189, 248, 0.14)';
        c2d.lineWidth = 2.5;
        c2d.beginPath(); c2d.arc(0, 0, player.r + 7, 0, Math.PI * 2); c2d.fill(); c2d.stroke();
      }
      c2d.restore();
    }

    // Particelle & Popups
    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;
    for (const po of popups) {
      c2d.fillStyle = po.col;
      c2d.globalAlpha = Math.max(0, po.life);
      c2d.font = '800 14px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(po.text, po.x, po.y);
    }
    c2d.globalAlpha = 1;

    // Flash impatto meteorite / Flash bianco Wipe
    if (flashAlpha > 0) {
      c2d.fillStyle = `rgba(${flashColor}, ${flashAlpha})`;
      c2d.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Titolo animato cinematografico a inizio partita METEOR DEATH!
    if (deathIntroTimer > 0 && !over) {
      const total = 2.6;
      const elapsedIntro = total - deathIntroTimer;
      const pop = elapsedIntro < 0.35
        ? 0.45 + 0.7 * Math.sin((elapsedIntro / 0.35) * (Math.PI / 2))
        : (1.0 + 0.04 * Math.sin(ts * 0.018));
      const alpha = deathIntroTimer < 0.45 ? Math.max(0, deathIntroTimer / 0.45) : 1;

      c2d.save();
      c2d.globalAlpha = alpha;
      c2d.translate(170, 186);
      c2d.scale(pop, pop);

      // Pill scura cremisi sotto il titolo
      c2d.fillStyle = 'rgba(69, 10, 10, 0.88)';
      c2d.strokeStyle = 'rgba(251, 146, 60, 0.9)';
      c2d.lineWidth = 2;
      c2d.beginPath();
      c2d.roundRect(-138, -42, 276, 86, 16);
      c2d.fill();
      c2d.stroke();

      c2d.textAlign = 'center';
      c2d.shadowColor = '#ef4444';
      c2d.shadowBlur = 22;
      c2d.fillStyle = '#fef08a';
      c2d.font = '900 26px "Space Grotesk", sans-serif';
      c2d.fillText('☄️ METEOR DEATH ☄️', 0, -4);

      c2d.shadowBlur = 8;
      c2d.fillStyle = '#fca5a5';
      c2d.font = '800 11.5px "Space Grotesk", sans-serif';
      c2d.fillText('METEORE OGNI 5s · FORZIERI 0.4s', 0, 24);
      c2d.restore();
    }
    c2d.restore();

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.72)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Sopravvissuto: ${score} pt`, 170, 196);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca o premi Spazio per riprovare', 170, 226);
    }
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}

