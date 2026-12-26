import { createHunterAudio } from './hunter/audio.js';
import { createAnimals } from './hunter/species.js';
import { getAnimalZones, evaluateHit } from './hunter/hitboxes.js';
import { createHunterSceneRenderer } from './hunter/scene-renderer.js';
import { getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 11. CACCIA WILD (Inspired by theHunter: Call of the Wild — Zero Gore)
// Scope sway, wind drift, moving animal & head, clean tactical slow-mo
// ============================================================
export function mountHunter(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="ht-score">0</strong></span>
      <span id="ht-hud" class="gm-pill">3 vite</span>
      <span>Record: <strong id="ht-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="ht-canvas" width="340" height="420" class="gm-canvas" style="cursor:none;touch-action:none;"></canvas>
    </div>
    <div class="ht-controls">
      <button id="ht-breath-btn" type="button" class="pg-action ht-action" aria-pressed="false">Trattieni respiro</button>
      <button id="ht-fire-btn" type="button" class="pg-action ht-action ht-fire"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg><span>Spara</span></button>
    </div>
    <p class="gm-hint">Mira trascinando · Tocca Respiro per bloccarlo ON/OFF · Compensa vento e distanza · Verde: +300 · Giallo: +120 · Rosso: −50 (nessuna vita persa).</p>
  `;

  const canvas = stage.querySelector('#ht-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#ht-score');
  const hudEl = stage.querySelector('#ht-hud');
  const bestEl = stage.querySelector('#ht-best');
  const breathBtn = stage.querySelector('#ht-breath-btn');
  const fireBtn = stage.querySelector('#ht-fire-btn');

  const W = 340;
  const H = 420;
  const MAX_PARTICLES = 36;

  const {startAmbient,playRifleShot,playBreathSfx,playHeartbeat,playSlowMoDrop,playBoltReload,stopAmbient,closeAudio}=createHunterAudio(stage,playTone,()=>({over,wind,weather}));

  const ANIMALS=createAnimals();
  let lastSpeciesIdx = -1;

  // Scenic elements (static + drifting)
  const clouds = [
    { x: 48, y: 58, rx: 38, ry: 11, sp: 2.2 },
    { x: 185, y: 40, rx: 48, ry: 13, sp: 1.5 },
    { x: 295, y: 78, rx: 34, ry: 10, sp: 2.8 }
  ];
  const birds = Array.from({ length: 3 }, (_, i) => ({
    x: 40 + i * 115,
    y: 68 + (i % 2) * 26,
    sp: 11 + i * 3.5,
    phase: randFloat() * Math.PI * 2,
    size: 4 + (i === 1 ? 1.4 : 0)
  }));
  const pines = Array.from({ length: 20 }, (_, i) => ({
    x: i * 19 + (randFloat() - 0.5) * 9,
    baseY: 222 + (i % 2 === 0 ? -4 : 9),
    h: (i % 2 === 0 ? 44 : 58) + randFloat() * 32,
    w: (i % 2 === 0 ? 19 : 25) + randFloat() * 10,
    layer: i % 2
  }));
  const rocks = [
    { x: 44, y: 266, rx: 14, ry: 7 },
    { x: 292, y: 274, rx: 17, ry: 8 },
    { x: 118, y: 318, rx: 11, ry: 5.5 }
  ];
  const ferns = [
    { x: 26, y: 304, dir: 1, s: 1.0 },
    { x: 314, y: 298, dir: -1, s: 0.95 },
    { x: 66, y: 368, dir: 1, s: 1.1 },
    { x: 280, y: 376, dir: -1, s: 1.05 }
  ];
  const grasses = Array.from({ length: 56 }, (_, i) => ({
    x: (i / 56) * 356 - 6 + randFloat() * 5,
    y: 248 + randFloat() * 172,
    h: 9 + randFloat() * 16,
    fg: i % 4 === 0,
    phase: randFloat() * Math.PI * 2
  }));
  const windBits = Array.from({ length: 26 }, () => ({
    x: randFloat() * W,
    y: 48 + randFloat() * 320,
    r: 1.0 + randFloat() * 1.6,
    sp: 0.65 + randFloat() * 0.9
  }));

  // Game state
  let score = 0;
  let lives = 3;
  let combo = 0;
  let round = 1;
  let over = false;

  let aim = { x: 170, y: 224 };
  let swayT = 0;
  let holdingBreath = false;
  let breath = 1.0;
  let breathCooldown = false;
  let lastBreathUiState = '';
  let breathZoom = 1.0;
  let heartbeatTimer = 0;

  let recoilY = 0;
  let shake = 0;
  let muzzleFlash = 0;
  let reloadTimer = 0;
  let reloadDur = 0.48;

  let wind = 0;
  let weather='clear';
  const weatherName={clear:'Sereno',cloud:'Nuvoloso',rain:'Pioggia',fog:'Nebbia'};
  let distM = 110;

  let animal = null;
  let animalFadeTimer = 0;
  let bullet = null;
  let impactResult = null;
  let popups = [];
  let rings = [];
  let particles = [];
  let shells = [];

  const syncBreathBtn = () => {
    const nextState=holdingBreath?'active':breathCooldown?'cooldown':'idle';
    if(nextState===lastBreathUiState)return;
    lastBreathUiState=nextState;
    breathBtn.dataset.state=nextState;breathBtn.setAttribute('aria-pressed',String(holdingBreath));
    breathBtn.textContent=holdingBreath?'Respiro trattenuto':breathCooldown?'Recupero…':'Trattieni respiro';
  };

  const updateHud = () => {
    const cTxt = combo >= 2 ? ` · 🔥×${combo}` : '';
    hudEl.textContent = `${Math.max(0, lives)} ${lives === 1 ? 'vita' : 'vite'}${cTxt}`;
  };

  const spawnParticles = (x, y, cols, n, speed, grav = 220, size = 2.6, life = 0.55) => {
    const room = Math.max(0, MAX_PARTICLES - particles.length);
    const cnt = Math.min(n, room);
    for (let i = 0; i < cnt; i++) {
      const a = randFloat() * Math.PI * 2;
      const sp = speed * (0.4 + randFloat() * 0.85);
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - speed * 0.25,
        r: size * (0.65 + randFloat() * 0.65),
        grav,
        life: life * (0.65 + randFloat() * 0.45),
        maxLife: life,
        col: cols[Math.floor(randFloat() * cols.length)]
      });
    }
  };

  const spawnShell = () => {
    shells.push({
      x: 242,
      y: 286,
      vx: 78 + randFloat() * 34,
      vy: -165 - randFloat() * 38,
      rot: randFloat() * Math.PI,
      vrot: 13 + randFloat() * 9,
      life: 0.95,
      maxLife: 0.95
    });
    if (shells.length > 4) shells.shift();
  };

  const spawnAnimal = () => {
    let idx = Math.floor(randFloat() * ANIMALS.length);
    if (idx === lastSpeciesIdx && ANIMALS.length > 1) {
      idx = (idx + 1 + Math.floor(randFloat() * (ANIMALS.length - 1))) % ANIMALS.length;
    }
    lastSpeciesIdx = idx;
    const spec = ANIMALS[idx];
    distM = Math.round(65 + randFloat()*165 + Math.min(22,round*1.2));
    const maxWind = Math.min(5.5, 1.8 + round * 0.42);
    wind = Number(((randFloat() * 2 - 1) * maxWind).toFixed(1));
    weather=['clear','cloud','rain','fog'][Math.floor(randFloat()*4)];
    const dir = randFloat() < 0.5 ? 1 : -1;
    const baseY = 250 + (randFloat() - 0.5) * 20;
    const distScale = Math.max(0.64, 1.27 - (distM - 65) / 290) * spec.scale;

    animal = {
      spec,
      x: 112 + randFloat() * 116,
      y: baseY,
      baseSpeed: 10 + Math.min(16, round * 1.15) + randFloat() * 7,
      vx: 0,
      dir,
      scale: distScale,
      walkT: randFloat() * 10,
      breathPhase: randFloat() * Math.PI * 2,
      behavior: 'walk', // 'walk' | 'graze' | 'alert'
      behaviorTimer: 1.8 + randFloat() * 2.2,
      headPitch: 0.04,
      headTarget: 0.04,
      earTwitch: 0,
      tailPhase: randFloat() * Math.PI * 2,
      fleeing: false,
      fleeHopT: 0,
      hopY: 0,
      dustT: 0,
      alpha: 1
    };
    animal.vx = dir * animal.baseSpeed;
  };

  const reset = () => {
    score = 0; lives = 3; combo = 0; round = 1; over = false;
    aim = { x: 170, y: 226 };
    breath = 1.0; holdingBreath = false; breathCooldown = false;
    breathZoom = 1.0; heartbeatTimer = 0;
    recoilY = 0; shake = 0; muzzleFlash = 0; reloadTimer = 0;
    animalFadeTimer = 0; bullet = null; impactResult = null;
    popups = []; rings = []; particles = []; shells = [];
    scoreEl.textContent = '0';
    lastBreathUiState = '';
    syncBreathBtn();
    updateHud();
    spawnAnimal();
  };

  const getSwayOffset = () => {
    const amp = holdingBreath ? 1.65 : 10.2;
    return {
      x: Math.sin(swayT * 1.45) * amp + Math.sin(swayT * 2.85) * (amp * 0.24),
      y: Math.sin(swayT * 2.1) * (amp * 0.7) + Math.cos(swayT * 1.1) * (amp * 0.2)
    };
  };

  const setBreathHold = (on) => {
    if (on) {
      if (!breathCooldown && breath > 0.12 && !holdingBreath) {
        holdingBreath = true;
        playBreathSfx(true);
        syncBreathBtn();
      }
    } else if (holdingBreath) {
      holdingBreath = false;
      playBreathSfx(false);
      syncBreathBtn();
    }
  };

  const fireShot = () => {
    if (over || bullet || impactResult || animalFadeTimer > 0 || reloadTimer > 0 || !animal || animal.fleeing) return;

    const sw = getSwayOffset();
    const startX = aim.x + sw.x;
    const startY = aim.y + sw.y;

    // Natural exhale on trigger pull
    if (holdingBreath) {
      holdingBreath = false;
      heartbeatTimer = 0;
      syncBreathBtn();
    }

    // Wind drift & realistic bullet drop scaled by distance
    const distFactor = distM / 100;
    const windDriftX = wind * distFactor * 6.8;
    const dropY = distFactor * distFactor * 5.2;
    const endX = startX + windDriftX;
    const endY = startY + dropY;

    playRifleShot();
    muzzleFlash = 0.085;
    recoilY = -14;
    shake = 0.16;

    const z = getAnimalZones(animal);
    const predHit = evaluateHit(endX, endY, animal,swayT);
    const minDist = Math.min(
      Math.hypot(endX - z.head.x, endY - z.head.y),
      Math.hypot(endX - z.shoulder.x, endY - z.shoulder.y),
      Math.hypot(endX - z.cx, endY - z.cy)
    );
    const isSlowMo = Boolean(predHit) || minDist < 48 * animal.scale;

    if (isSlowMo) playSlowMoDrop();

    bullet = {
      sx: Math.max(0,startX-60),
      sy: startY,
      ex: endX,
      ey: endY,
      t: 0,
      dur: isSlowMo ? 0.92 : 0.22,
      slowMo: isSlowMo,
      machTimer: 0,
      trail: [],
      machRings: []
    };
  };

  // Pointer & keyboard controls (mobile Breath = pure toggle!)
  let dragStart = null;
  let movedDist = 0;

  const onDown = (e) => {
    startAmbient();
    e.preventDefault();
    if (e.pointerType === 'mouse' && e.button === 2) {
      setBreathHold(true);
      return;
    }
    if (over) { reset(); return; }
    const p = getCanvasPoint(canvas, e);
    dragStart = { x: p.x, y: p.y, aimX: aim.x, aimY: aim.y };
    movedDist = 0;
    if (e.pointerType === 'mouse') {
      aim.x = Math.max(22, Math.min(318, p.x));
      aim.y = Math.max(22, Math.min(398, p.y));
    }
  };
  const onMove = (e) => {
    const p = getCanvasPoint(canvas, e);
    if (e.pointerType === 'mouse' && !dragStart) {
      aim.x = Math.max(22, Math.min(318, p.x));
      aim.y = Math.max(22, Math.min(398, p.y));
      return;
    }
    if (!dragStart) return;
    const dx = p.x - dragStart.x;
    const dy = p.y - dragStart.y;
    movedDist = Math.max(movedDist, Math.hypot(dx, dy));
    if (e.pointerType === 'mouse') {
      aim.x = Math.max(22, Math.min(318, p.x));
      aim.y = Math.max(22, Math.min(398, p.y));
    } else {
      const sens = holdingBreath ? 0.58 : 0.92;
      aim.x = Math.max(22, Math.min(318, dragStart.aimX + dx * sens));
      aim.y = Math.max(22, Math.min(398, dragStart.aimY + dy * sens));
    }
  };
  const onUp = (e) => {
    if (e.pointerType === 'mouse' && e.button === 2) {
      setBreathHold(false);
      return;
    }
    if (!dragStart) return;
    const wasTap = movedDist < 9;
    dragStart = null;
    if (wasTap && !over) fireShot();
  };
  const onCancel = () => { dragStart = null; };

  // Pure toggle button for mobile / touch!
  const onBreathToggle = (e) => {
    startAmbient();
    e.preventDefault();
    e.stopPropagation();
    if (over) return;
    if (holdingBreath) {
      holdingBreath = false;
      playBreathSfx(false);
      syncBreathBtn();
    } else if (!breathCooldown && breath > 0.12) {
      holdingBreath = true;
      playBreathSfx(true);
      syncBreathBtn();
    } else {
      playTone(190, 0.08, 'sine', 0.035);
    }
  };
  const onFireBtn = (e) => {
    startAmbient();
    e.preventDefault();
    e.stopPropagation();
    if (over) reset();
    else fireShot();
  };
  const onKeyDown = (e) => {
    if (!stage.isConnected || e.repeat) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') {
      if (e.code === 'Space') e.preventDefault();
      setBreathHold(true);
    }
  };
  const onKeyUp = (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') setBreathHold(false);
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);
  breathBtn.addEventListener('pointerdown', onBreathToggle);
  fireBtn.addEventListener('pointerdown', onFireBtn);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const renderHunter=createHunterSceneRenderer(c2d,W,H,randFloat,getSwayOffset);

  reset();

  const stopLoop = create120Loop((dt, ts) => {
    const timeScale = (bullet && bullet.slowMo) ? 0.05 : (impactResult ? 0.04 : 1.0);
    const simDt = dt * timeScale;

    swayT += dt * (holdingBreath ? 0.42 : 1.0);
    recoilY += (0 - recoilY) * Math.min(1, dt * 12);
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (muzzleFlash > 0) muzzleFlash = Math.max(0, muzzleFlash - dt);
    if (reloadTimer > 0) reloadTimer = Math.max(0, reloadTimer - dt);

    // Smooth breath zoom lerp
    const targetZoom = (holdingBreath && !bullet && !impactResult && !over) ? 1.15 : 1.0;
    breathZoom += (targetZoom - breathZoom) * Math.min(1, dt * 8.5);

    // Breath stamina management (~4.1s hold)
    if (holdingBreath && !over && !bullet && !impactResult) {
      breath = Math.max(0, breath - dt * 0.24);
      if (breath < 0.32) {
        heartbeatTimer -= dt;
        if (heartbeatTimer <= 0) {
          heartbeatTimer = 0.46;
          playHeartbeat();
        }
      } else {
        heartbeatTimer = 0;
      }
      if (breath <= 0) {
        holdingBreath = false;
        breathCooldown = true;
        heartbeatTimer = 0;
        playBreathSfx(false);
        syncBreathBtn();
      }
    } else {
      breath = Math.min(1, breath + dt * 0.28);
      if (breathCooldown && breath >= 0.35) {
        breathCooldown = false;
        syncBreathBtn();
      }
      heartbeatTimer = 0;
    }

    // Drifting clouds & distant soaring birds
    for (const cl of clouds) {
      cl.x += (cl.sp + wind * 0.8) * simDt;
      if (cl.x - cl.rx > W + 12) cl.x = -cl.rx - 10;
      if (cl.x + cl.rx < -12) cl.x = W + cl.rx + 10;
    }
    for (const bd of birds) {
      bd.x += bd.sp * simDt;
      bd.phase += simDt * 5.2;
      if (bd.x > W + 24) bd.x = -24;
    }
    for (const wb of windBits) {
      wb.x += wind * 15 * wb.sp * simDt;
      wb.y += Math.sin(swayT * 2 + wb.x * 0.04) * 5 * simDt;
      if (wb.x > W + 10) wb.x = -10;
      if (wb.x < -10) wb.x = W + 10;
    }

    // Animal wildlife behavior FSM + startled flee hop
    if (animal && !over) {
      if (animalFadeTimer > 0) {
        animalFadeTimer -= dt;
        animal.alpha = Math.max(0, animalFadeTimer / 0.42);
        if (animalFadeTimer <= 0) {
          round += 1;
          spawnAnimal();
        }
      } else if (animal.fleeing) {
        animal.fleeHopT += dt;
        animal.hopY = -Math.abs(Math.sin(animal.fleeHopT * 8.5)) * 18 * animal.scale;
        animal.x += animal.dir * 180 * dt;
        animal.walkT += dt * 4.8;
        animal.alpha = Math.max(0, animal.alpha - dt * 1.25);
        animal.dustT -= dt;
        if (animal.dustT <= 0 && animal.hopY > -5) {
          animal.dustT = 0.09;
          spawnParticles(animal.x - animal.dir * 18 * animal.scale, animal.y + 26 * animal.scale, ['#94a3b8', '#cbd5e1', '#78716c'], 2, 26, -15, 3.0, 0.48);
        }
        if (animal.alpha <= 0) {
          if (lives <= 0) {
            over = true;
            holdingBreath = false;
            syncBreathBtn();
            ctx.onScore(score);
            ctx.onGameComplete?.();
          } else {
            spawnAnimal();
          }
        }
      } else {
        animal.behaviorTimer -= simDt;
        if (animal.behaviorTimer <= 0) {
          const roll = randFloat();
          if (roll < 0.54) {
            animal.behavior = 'walk';
            animal.behaviorTimer = 2.0 + randFloat() * 2.4;
            animal.headTarget = 0.02 + (randFloat() - 0.5) * 0.18;
          } else if (roll < 0.8) {
            animal.behavior = 'graze';
            animal.behaviorTimer = 1.6 + randFloat() * 1.8;
            animal.headTarget = -0.36;
          } else {
            animal.behavior = 'alert';
            animal.behaviorTimer = 1.2 + randFloat() * 1.4;
            animal.headTarget = 0.24;
            animal.earTwitch = 0.5;
          }
        }
        if (animal.earTwitch > 0) animal.earTwitch = Math.max(0, animal.earTwitch - simDt);

        if (animal.behavior === 'walk') {
          animal.walkT += simDt;
          animal.x += animal.vx * simDt;
          if (animal.x < 72) { animal.x = 72; animal.vx = Math.abs(animal.vx); animal.dir = 1; }
          if (animal.x > 268) { animal.x = 268; animal.vx = -Math.abs(animal.vx); animal.dir = -1; }
        }
        animal.headPitch += (animal.headTarget - animal.headPitch) * Math.min(1, simDt * 2.8);
      }
    }

    // Bullet flight + Mach rings
    if (bullet) {
      bullet.t += dt / bullet.dur;
      const t = Math.min(1, bullet.t);
      const bx = bullet.sx + (bullet.ex - bullet.sx) * t;
      const by = bullet.sy + (bullet.ey - bullet.sy) * t - Math.sin(t * Math.PI) * 18;
      bullet.trail.push({ x: bx, y: by });
      if (bullet.trail.length > 13) bullet.trail.shift();

      if (bullet.slowMo) {
        bullet.machTimer -= dt;
        if (bullet.machTimer <= 0 && t < 0.94) {
          bullet.machTimer = 0.12;
          bullet.machRings.push({ x: bx, y: by, r: 2, life: 0.45, maxLife: 0.45 });
        }
        for (const mr of bullet.machRings) {
          mr.r += dt * 36;
          mr.life -= dt;
        }
        bullet.machRings = bullet.machRings.filter((mr) => mr.life > 0);
      }

      if (bullet.t >= 1) {
        const hit = animal ? evaluateHit(bullet.ex, bullet.ey, animal,swayT) : null;
        const ix = bullet.ex;
        const iy = bullet.ey;
        bullet = null;

        if (hit) {
          if (hit.keepCombo) combo = Math.min(5, combo + 1);
          else combo = 0;
          const mult = hit.keepCombo ? (1 + (combo - 1) * 0.25) : 1;
          const gained = Math.max(-score,Math.round(hit.pts * mult));
          score += gained;
          scoreEl.textContent = score;
          ctx.onScore(score);
          if (score > Number(bestEl.textContent)) bestEl.textContent = score;
          updateHud();

          if (hit.tier === 'instant') {
            playChord([659, 880, 1175], 0.3, 0.068);
            spawnParticles(ix, iy, ['#fde047', '#fef08a', '#ffffff'], 16, 125, 160, 2.5, 0.7);
          } else if (hit.tier === 'precision') {
            playChord([523, 659, 784], 0.24, 0.058);
            spawnParticles(ix, iy, ['#4ade80', '#bbf7d0', '#fef08a'], 12, 105, 180, 2.4, 0.62);
          } else {
            playTone(320, 0.16, 'triangle', 0.06);
            spawnParticles(ix, iy, ['#fb923c', '#fed7aa', '#cbd5e1'], 9, 85, 190, 2.3, 0.52);
          }

          rings.push({ x: ix, y: iy, r: 3, maxR: 52, col: hit.col, life: 1.0 });
          impactResult = {
            x: ix,
            y: iy,
            hit,
            gained,
            timer: 1.65,
            elapsed: 0
          };
        } else {
          // Ground miss puff
          combo = 0;
          lives -= 1;
          updateHud();
          playTone(170, 0.24, 'triangle', 0.06);
          spawnParticles(ix, iy, ['#a8a29e', '#78716c', '#d6d3d1'], 10, 68, 220, 2.8, 0.55);
          popups.push({ x: ix, y: iy - 12, text: 'MANCATO!', col: '#fb7185', life: 1.1 });
          rings.push({ x: ix, y: iy, r: 3, maxR: 22, col: '#94a3b8', life: 0.65 });
          if (animal) {
            animal.fleeing = true;
            animal.earTwitch = 0.6;
            animal.dustT = 0;
          }
          reloadDur = 0.52;
          reloadTimer = reloadDur;
          setTimeout(() => { playBoltReload(); spawnShell(); }, 160);
        }
      }
    }

    // Impact slow-mo showcase timer -> smooth fade-out -> bolt reload
    if (impactResult) {
      impactResult.timer -= dt;
      impactResult.elapsed += dt;
      if (impactResult.timer <= 0) {
        impactResult = null;
        animalFadeTimer = 0.42;
        reloadDur = 0.46;
        reloadTimer = reloadDur;
        playBoltReload();
        spawnShell();
      }
    }

    // FX updates
    for (const pt of particles) {
      pt.vy += pt.grav * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    }
    particles = particles.filter((pt) => pt.life > 0);
    for (const sh of shells) {
      sh.vy += 520 * dt;
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.vrot * dt;
      sh.life -= dt;
    }
    shells = shells.filter((sh) => sh.life > 0);
    for (const rg of rings) {
      rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 6);
      rg.life -= dt * 0.9;
    }
    rings = rings.filter((r) => r.life > 0);
    for (const po of popups) { po.y -= 26 * dt; po.life -= dt; }
    popups = popups.filter((p) => p.life > 0);

    renderHunter(dt,ts,{aim,recoilY,shake,bullet,impactResult,breathZoom,clouds,birds,pines,rocks,ferns,grasses,windBits,wind,swayT,animal,weather,particles,rings,holdingBreath,breathCooldown,breath,reloadTimer,reloadDur,shells,distM,weatherName,muzzleFlash,popups,score,over});
  }, stage);

  return () => {
    stopLoop();stopAmbient();
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
    breathBtn.removeEventListener('pointerdown', onBreathToggle);
    fireBtn.removeEventListener('pointerdown', onFireBtn);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    closeAudio();
  };
}

