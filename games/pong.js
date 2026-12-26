import { playPongClick } from '../game-kit/audio.js';
import { createPongRenderer } from './pong/renderer.js';
import { brickColor, orbMeta } from './pong/palette.js';
import { computeAimAngle } from './pong/aim.js';
import { getHiDpi2d, getCanvasPoint, compactScore } from '../game-kit/graphics.js';
import { PONG_GRID, pongMultiplier, pongAllClearBonus, pongTotalScore, pongBrickHp, PONG_POWERUP_WAVES, pongPowerupRemaining, pongGhostRoll } from '../game-kit/pong-rules.js';

// ============================================================
// 12. PONG (Arcade brick breaker: +1 ball/wave, wave-duration upgrades, dry impact audio)
// ============================================================
export function mountPong(stage, ctx, helpers) {
  const { create120Loop, randFloat } = helpers;
  const glyphs = {
    speed:'<path d="m3 5 8 7-8 7zM13 5l8 7-8 7z"/>',
    recall:'<path d="M12 3v13m-5-5 5 5 5-5M4 20h16"/>',
    dmg2:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
    splash:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3m-17-7 2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
    aim:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
    ghost:'<path d="M5 19V9a7 7 0 0 1 14 0v10l-4-3-3 3-3-3z"/><circle cx="9.5" cy="10" r=".8"/><circle cx="14.5" cy="10" r=".8"/>',
    perm1:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8m-4-4h8"/>'
  };
  const svg = kind => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[kind]}</svg>`;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="pg-score">0</strong></span>
      <span id="pg-wave" class="gm-pill">Ond. 1 · ×1</span>
      <span>Record: <strong id="pg-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap pg-canvas-wrap"><div class="pg-field">
      <div class="pg-field-hud"><div id="pg-status" class="pg-status" aria-label="Potenziamenti attivi"></div><strong id="pg-score-mult" title="Moltiplicatore totale" aria-label="Moltiplicatore totale">×1.000</strong></div>
      <div id="pg-ghost-notice" class="pg-ghost-notice" role="status" hidden><span class="pg-ghost-icon">${svg('ghost')}</span><span><strong>FANTASMA ATTIVO</strong><small>Attraversa i blocchi · 1 ondata</small></span></div>
      <canvas id="pg-canvas" width="340" height="420" class="gm-canvas" style="touch-action:none;"></canvas>
    </div></div>
    <div class="pg-controls">
      <button id="pg-speed-btn" type="button" class="pg-action" aria-pressed="false">${svg('speed')} <span>Velocità ×2</span><kbd>S</kbd></button>
      <button id="pg-recall-btn" type="button" class="pg-action pg-recall">${svg('recall')} <span>Richiama</span><kbd>R</kbd></button>
    </div>
    <p class="gm-hint">Trascina per mirare · S: velocità · R: richiama · Raccogli gli upgrade</p>
  `;

  const canvas = stage.querySelector('#pg-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#pg-score');
  const waveEl = stage.querySelector('#pg-wave');
  const bestEl = stage.querySelector('#pg-best');
  const speedBtn = stage.querySelector('#pg-speed-btn');
  const recallBtn = stage.querySelector('#pg-recall-btn');
  const statusEl = stage.querySelector('#pg-status');
  const multiplierEl = stage.querySelector('#pg-score-mult');
  const ghostNotice=stage.querySelector('#pg-ghost-notice');
  let ghostNoticeTime=0;
  const showGhostNotice=active=>{ghostNotice.hidden=true;ghostNoticeTime=active?2.3:0;if(active){void ghostNotice.offsetWidth;ghostNotice.hidden=false;}};

  // Grid & physics constants
  const W = canvas.width;   // 340
  const H = canvas.height;  // 420
  const COLS = 6;
  const PAD = 10;
  const GAP = 5;
  const CELL_W = (W - PAD * 2) / COLS; // 53.33
  const {cellH:CELL_H, topY:TOP_Y, ceilingY:CEILING_Y, floorY:FLOOR_Y, maxRows:MAX_ROWS} = PONG_GRID;
  const BALL_R = 5.5;
  const BASE_SPEED = 365;
  const LAUNCH_INTERVAL = 0.072;

  // Short pitched impact variations
  const IMPACT_PITCHES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
  let lastBrickSfx = 0;
  let lastWallSfx = 0;
  let noteStep = 0;

  const playBrickChime = () => {
    const now = performance.now();
    if (now - lastBrickSfx < 48) return;
    lastBrickSfx = now;
    const freq = IMPACT_PITCHES[noteStep % IMPACT_PITCHES.length];
    noteStep = (noteStep + 1) % IMPACT_PITCHES.length;
    playPongClick(freq, .035, .048);
  };
  const playWallTap = () => {
    const now = performance.now();
    if (now - lastWallSfx < 70) return;
    lastWallSfx = now;
    playPongClick(310, .026, .027);
  };

  let score = 0, scoreDirty=false;
  let rawScore = 0;
  let wave = 1;
  let baseBalls = 1;
  let launchX = W / 2;
  let nextLaunchX = null;
  let phase = 'aim'; // 'aim' | 'shoot' | 'drop' | 'over'
  const PONG_SPEED_KEY = 'meowl_pong_speed2x_v1';
  let fastForward = false;
  try { fastForward = localStorage.getItem(PONG_SPEED_KEY) === '1'; } catch {}
  let recalling = false;
  let over = false;

  // Temporary wave-duration upgrades
  let ghostWave = false, ghostMisses = 0;
  const rollGhost = () => { const r=pongGhostRoll(wave,ghostMisses,randFloat()); ghostWave=r.active; ghostMisses=r.misses; };
  let dmg2Waves = 0;    // 🔥 2× Danno
  let splashWaves = 0;  // 💫 Splash adiacente
  let fullAimWaves = 0; // 🎯 Mira completa (multi-rimbalzo)

  let bricks = [];      // { col, row, hp, maxHp, yOff, flash }
  let orbs = [];        // { col, row, kind, yOff, pulse }  kind: 'dmg2' | 'splash' | 'aim' | 'perm1'
  let balls = [];       // { x, y, vx, vy, active, returning }
  let launchQueue = 0;
  let launchTimer = 0;
  let launchDir = { dx: 0, dy: -1 };
  let totalWaveBalls = 1;

  let particles = [];
  let popups = [];
  let dropAnim = 0;
  let waveAllCleared = false;
  let allClearFxTimer = 0;
  let allClearInfo = null;
  const ALL_CLEAR_DURATION = 2.15;

  let dragging = false;
  let aimAngle = -Math.PI / 2;
  let aimValid = false;
  let dragOrigin = null;

  const getActiveBallCount = () => baseBalls;
  const getBallDmg = () => (dmg2Waves > 0 ? 2 : 1);

  const cellRect = (col, row, yOff = 0) => ({
    x: PAD + col * CELL_W + GAP / 2,
    y: TOP_Y + row * CELL_H + GAP / 2 + yOff,
    w: CELL_W - GAP,
    h: CELL_H - GAP
  });

  const updateHud = () => {
    const bCount = getActiveBallCount();
    const bWord = bCount === 1 ? 'pallina' : 'palline';
    waveEl.textContent = `Ond. ${compactScore(wave)} · ×${compactScore(bCount)}`;
    waveEl.setAttribute('title',`Ondata ${wave} · ${bCount} ${bWord}`);
    speedBtn.classList.toggle('is-active', fastForward);
    speedBtn.setAttribute('aria-pressed', String(fastForward));
    multiplierEl.textContent = `×${pongMultiplier(wave).toFixed(3)}`;
    const buffs = [['dmg2','Danno ×2',dmg2Waves],['splash','Splash',splashWaves],['aim','Mira',pongPowerupRemaining('aim',fullAimWaves)]];
    if (ghostWave) buffs.push(['ghost','Fantasma',1]);
    statusEl.innerHTML = buffs.filter(([, , n])=>n>0).map(([kind,label,n]) => `<span class="pg-status-chip is-live" style="--buff:${orbMeta[kind].col}" title="${label}: ${n} ondate" aria-label="${label}: ${n} ondate">${svg(kind)}<b>${n}</b></span>`).join('');

  };

  const renderPong=createPongRenderer(c2d,{W,H,CEILING_Y,TOP_Y,MAX_ROWS,CELL_H,FLOOR_Y,BALL_R,BASE_SPEED,ALL_CLEAR_DURATION,cellRect,orbMeta,brickColor});

  const spawnBurst = (x, y, col, n = 8) => {
    const room = Math.max(0, 36 - particles.length);
    const count = Math.min(n, room);
    for (let i = 0; i < count; i++) {
      const a = randFloat() * Math.PI * 2;
      const sp = 45 + randFloat() * 115;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2 + randFloat() * 2.2,
        life: 0.42 + randFloat() * 0.16,
        maxLife: 0.58,
        col
      });
    }
  };

  const spawnWaveRow = (targetRow = 0, hpWave = wave) => {
    const colsUsed = new Set();
    // Spawn 2..5 bricks depending on wave
    const minBricks = hpWave === 1 ? 3 : 2;
    const maxBricks = Math.min(5, 3 + Math.floor(hpWave / 3));
    const count = minBricks + Math.floor(randFloat() * (maxBricks - minBricks + 1));

    const order = [0, 1, 2, 3, 4, 5];
    for (let i=order.length-1;i>0;i--) {
      const j=Math.floor(randFloat()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    for (let i = 0; i < count; i++) {
      const col = order[i];
      colsUsed.add(col);
      // Adaptive HP scales with both the wave and permanent ball inventory.
      const tough = randFloat() < 0.25 && hpWave >= 2;
      const baseHp = pongBrickHp(hpWave, baseBalls, tough, randFloat());
      bricks.push({ col, row: targetRow, hp: baseHp, maxHp: baseHp, yOff: -CELL_H, flash: 0 });
    }

    // Spawn 1 upgrade orb on most waves in an empty slot (never duplicate active/on-board power-ups)
    const isPowerupBlocked = (kind) =>
      orbs.some((o) => o.kind === kind) ||
      (kind === 'dmg2' && dmg2Waves > 0) ||
      (kind === 'splash' && splashWaves > 0) ||
      (kind === 'aim' && fullAimWaves > 0);

    const freeCols = order.filter((c) => !colsUsed.has(c));
    if (freeCols.length > 0 && (hpWave === 1 || randFloat() < 0.78)) {
      const oc = freeCols[0];
      const basePool = hpWave === 1
        ? [
            { kind: 'perm1', w: 40 },
            { kind: 'dmg2', w: 30 },
            { kind: 'aim', w: 30 }
          ]
        : [
            { kind: 'dmg2', w: 26 },
            { kind: 'aim', w: 24 },
            { kind: 'splash', w: 20 },
            { kind: 'perm1', w: 36 }
          ];
      const eligible = basePool.filter((c) => !isPowerupBlocked(c.kind));
      if (eligible.length === 0) return;
      let kind = 'perm1';
      {
        const totalW = eligible.reduce((sum, c) => sum + c.w, 0);
        let pick = randFloat() * totalW;
        kind = eligible[eligible.length - 1].kind;
        for (const c of eligible) {
          pick -= c.w;
          if (pick <= 0) {
            kind = c.kind;
            break;
          }
        }
      }
      orbs.push({ col: oc, row: targetRow, kind, yOff: -CELL_H, pulse: randFloat() * Math.PI * 2 });
    }
  };

  const reset = () => {
    score = 0; rawScore = 0; wave = 1; baseBalls = 1;
    launchX = W / 2; nextLaunchX = null;
    phase = 'aim'; over = false; recalling = false;
    dmg2Waves = 0; splashWaves = 0; fullAimWaves = 0; ghostMisses = 0; rollGhost(); showGhostNotice(ghostWave);
    bricks = []; orbs = []; balls = []; particles = []; popups = [];
    launchQueue = 0; launchTimer = 0; dropAnim = 0; noteStep = 0;
    waveAllCleared = false; allClearFxTimer = 0; allClearInfo = null;
    scoreEl.textContent = '0';

    // 2 pleasant starter rows so Wave 1 feels immediately rewarding
    spawnWaveRow(1, 1);
    spawnWaveRow(0, 1);
    bricks.forEach((b) => { b.yOff = 0; });
    orbs.forEach((o) => { o.yOff = 0; });
    updateHud();
  };

  const updateScore = () => {
    score = pongTotalScore(rawScore, wave);
    scoreEl.textContent = score;
    if (score > Number(bestEl.textContent)) bestEl.textContent = score;
  };

  const damageBrick = (b, dmg, hitX, hitY, allowSplash = true) => {
    if (b.hp <= 0) return;
    const applied = Math.min(b.hp, dmg);
    b.hp -= applied;
    b.flash = 0.14;
    rawScore += applied;
    score=pongTotalScore(rawScore,wave);
    scoreDirty=true;

    const col = brickColor(Math.max(1, b.hp), b.maxHp).fill;
    if (b.hp <= 0) {
      const r = cellRect(b.col, b.row, b.yOff);
      spawnBurst(r.x + r.w / 2, r.y + r.h / 2, col, 12);
    } else if (hitX != null && hitY != null) {
      spawnBurst(hitX, hitY, '#e2e8f0', 4);
    }

    if (allowSplash && splashWaves > 0) {
      for (const nb of bricks) {
        if (nb === b || nb.hp <= 0) continue;
        if (Math.abs(nb.col - b.col) + Math.abs(nb.row - b.row) === 1) {
          damageBrick(nb, 1, null, null, false);
        }
      }
    }
  };

  const advanceWave = () => {
    // A fatal row advance does not count as a successfully cleared wave.
    if (bricks.some(b => b.hp > 0 && b.row + 1 >= MAX_ROWS)) {
      phase = 'over'; over = true; recalling = false;
      playPongClick(190,.095,.07);
      ctx.onScore(score);
      ctx.onGameComplete?.();
      updateHud();
      return;
    }
    wave += 1;
    rollGhost(); showGhostNotice(ghostWave);
    waveAllCleared = false;
    baseBalls += 1;
    noteStep = 0;
    updateScore();
    if (score > 0) ctx.onScore(score);
    if (dmg2Waves > 0) dmg2Waves -= 1;
    if (splashWaves > 0) splashWaves -= 1;
    if (fullAimWaves > 0) fullAimWaves -= 1;

    for (const b of bricks) { b.row += 1; b.yOff = -CELL_H; }
    for (const o of orbs) { o.row += 1; o.yOff = -CELL_H; }
    orbs = orbs.filter(o => o.row < MAX_ROWS);
    spawnWaveRow(0, wave);
    playPongClick(960,.055,.05);
    popups.push({ x: W / 2, y: 120, text: `Ondata ${wave} · +1 pallina!`, col: '#7dd3fc', life: 1.0 });
    dropAnim = 0.28;
    phase = 'drop';
    recalling = false;
    updateHud();
  };

  const startLaunch = () => {
    if (phase !== 'aim' || !aimValid || over) return;
    totalWaveBalls = getActiveBallCount();
    launchQueue = totalWaveBalls;
    launchTimer = 0;
    nextLaunchX = null;
    recalling = false;
    launchDir = { dx: Math.cos(aimAngle), dy: Math.sin(aimAngle) };
    phase = 'shoot';
  };

  const onDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    if (phase !== 'aim') return;
    const p = getCanvasPoint(canvas, e);
    dragging = true;
    dragOrigin = p;
    const ang = computeAimAngle(p,launchX,FLOOR_Y,BALL_R,dragOrigin);
    if (ang != null) { aimAngle = ang; aimValid = true; }
  };
  const onMove = (e) => {
    if (!dragging || phase !== 'aim' || over) return;
    const p = getCanvasPoint(canvas, e);
    const ang = computeAimAngle(p,launchX,FLOOR_Y,BALL_R,dragOrigin);
    if (ang != null) { aimAngle = ang; aimValid = true; }
    else { aimValid = false; }
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    if (!stage.isConnected || stage.dataset.paused === '1') { aimValid = false; dragOrigin = null; return; }
    if (phase === 'aim' && aimValid && !over) startLaunch();
    aimValid = false;
    dragOrigin = null;
  };
  const onSpeedClick = (e) => {
    e.preventDefault();
    fastForward = !fastForward;
    try { localStorage.setItem(PONG_SPEED_KEY, fastForward ? '1' : '0'); } catch {}
    ctx.onPreferenceChange?.(PONG_SPEED_KEY);
    updateHud();
  };
  const onRecallClick = (e) => {
    e.preventDefault();
    if (phase !== 'shoot' || over) return;
    recalling = true;
    launchQueue = 0;
    for (const b of balls) {
      b.returning = true;
    }
  };

  const onKey = e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !stage.isConnected || stage.dataset.paused === '1' || e.target?.closest?.('input,textarea,select,[contenteditable="true"]')) return;
    if (e.code === 'KeyS') onSpeedClick(e);
    if (e.code === 'KeyR') onRecallClick(e);
  };
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  speedBtn.addEventListener('click', onSpeedClick);
  recallBtn.addEventListener('click', onRecallClick);

  reset();

  if (ctx.initialSavedState && Array.isArray(ctx.initialSavedState.bricks)) {
    const s = ctx.initialSavedState;
    wave = Math.max(1, Math.floor(Number(s.wave) || 1));
    // Legacy paused runs keep their visible points; new runs serialize the base total.
    rawScore = Number.isFinite(s.rawScore) ? Math.max(0,s.rawScore) : Math.max(0,Number(s.score)||0)/pongMultiplier(wave);
    updateScore();
    baseBalls = Math.max(1, Number(s.baseBalls) || 1);
    launchX = Number.isFinite(s.launchX) ? s.launchX : W / 2;
    dmg2Waves = Math.max(0, Number(s.dmg2Waves) || 0);
    splashWaves = Math.max(0, Number(s.splashWaves) || 0);
    fullAimWaves = Math.max(0, Number(s.fullAimWaves) || 0);
    ghostWave = s.ghostWave === true; showGhostNotice(ghostWave); ghostMisses = Math.max(0, Math.min(49, Number(s.ghostMisses)||0));
    bricks = s.bricks.map((b) => ({ ...b, yOff: 0, flash: 0 }));
    // Convert formerly uncollected +3 orbs to permanent +1; discard the temporary status.
    orbs = Array.isArray(s.orbs) ? s.orbs.map(o => ({...o,kind:o.kind === "plus3" ? "perm1" : o.kind,yOff:0})).filter(o => orbMeta[o.kind]) : [];
    waveAllCleared = s.waveAllCleared ?? bricks.length === 0;
    balls = [];
    launchQueue = 0;
    phase = 'aim';
    recalling = false;
    over = false;
    scoreEl.textContent = score;
    updateHud();
    if (score > 0) ctx.onScore?.(score);
  }
  ctx.registerSerializer?.(() => ({
    score, rawScore, wave, baseBalls, launchX, dmg2Waves, splashWaves, fullAimWaves, waveAllCleared, ghostWave, ghostMisses,
    bricks: bricks.map(({bounds,...b}) => ({ ...b, yOff: 0, flash: 0 })),
    orbs: orbs.map((o) => ({ ...o, yOff: 0 }))
  }));

  const stopLoop = create120Loop((dt, ts) => {
    if(ghostNoticeTime>0){ghostNoticeTime-=dt;if(ghostNoticeTime<=0)ghostNotice.hidden=true;}
    // Update particles & popups
    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vx *= 0.96; pt.vy *= 0.96; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const po of popups) { po.y -= 28 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);
    if (allClearFxTimer > 0) allClearFxTimer = Math.max(0, allClearFxTimer - dt);
    // Animate brick/orb smooth slide & flash decay
    for (const b of bricks) {
      if (b.yOff < 0) b.yOff = Math.min(0, b.yOff + dt * 165);
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
    }
    for (const o of orbs) {
      if (o.yOff < 0) o.yOff = Math.min(0, o.yOff + dt * 165);
      o.pulse += dt * 4.2;
    }

    if (phase === 'drop') {
      dropAnim -= dt;
      if (dropAnim <= 0) {
        bricks.forEach((b) => { b.yOff = 0; });
        orbs.forEach((o) => { o.yOff = 0; });
        phase = 'aim';
      }
    }

    if (phase === 'shoot' && !over) {
      // Cache bounds once per frame; broad phase visits only nearby grid cells.
      const brickGrid=Array(COLS*MAX_ROWS).fill(null);
      for(let i=0;i<bricks.length;i++){const b=bricks[i];b.bounds=cellRect(b.col,b.row,b.yOff);brickGrid[b.row*COLS+b.col]={b,i};}
      const nearby=[];
      const speedMult = fastForward ? 2.0 : 1.0;
      const simDt = dt * speedMult;

      // Staggered launch of wave balls
      if (launchQueue > 0) {
        launchTimer -= simDt;
        while (launchQueue > 0 && launchTimer <= 0) {
          balls.push({
            x: launchX,
            y: FLOOR_Y - BALL_R,
            vx: launchDir.dx * BASE_SPEED,
            vy: launchDir.dy * BASE_SPEED,
            active: true,
            returning: false, ghostInside: new Set(), age:0
          });
          launchQueue -= 1;
          launchTimer += Math.max(.028, LAUNCH_INTERVAL / Math.sqrt(Math.max(1,totalWaveBalls/8)));
        }
      }

      // 3 substeps to guarantee crisp collision & zero tunneling at ×2.5 speed
      const SUBSTEPS = Math.max(3, Math.ceil(simDt * BASE_SPEED / (BALL_R * .45)));
      const stepDt = simDt / SUBSTEPS;
      const dmg = getBallDmg();

      for (let s = 0; s < SUBSTEPS; s++) {
        for (const ball of balls) {
          if (!ball.active) continue;

          if (ball.returning || recalling) {
            const tx = nextLaunchX != null ? nextLaunchX : launchX;
            const ty = FLOOR_Y - BALL_R;
            const dx = tx - ball.x;
            const dy = ty - ball.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 14) {
              ball.active = false;
              continue;
            }
            const rSpd = 680;
            ball.x += (dx / dist) * rSpd * stepDt;
            ball.y += (dy / dist) * rSpd * stepDt;
            continue;
          }

          ball.age += stepDt;
          ball.x += ball.vx * stepDt;
          ball.y += ball.vy * stepDt;

          // Walls
          if (ball.x - BALL_R < 4) {
            ball.x = 4 + BALL_R;
            ball.vx = Math.abs(ball.vx);
            playWallTap();
          } else if (ball.x + BALL_R > W - 4) {
            ball.x = W - 4 - BALL_R;
            ball.vx = -Math.abs(ball.vx);
            playWallTap();
          }
          if (ball.y - BALL_R < CEILING_Y) {
            ball.y = CEILING_Y + BALL_R;
            ball.vy = Math.abs(ball.vy);
            playWallTap();
          }

          // Floor catch
          if (ball.y + BALL_R >= FLOOR_Y) {
            ball.y = FLOOR_Y - BALL_R;
            ball.active = false;
            if (nextLaunchX == null) {
              nextLaunchX = Math.max(22, Math.min(W - 22, ball.x));
            }
            continue;
          }

          // Upgrade orb pickups (ball passes right through!)
          for (let i = orbs.length - 1; i >= 0; i--) {
            const o = orbs[i];
            const rc = cellRect(o.col, o.row, o.yOff);
            const ox = rc.x + rc.w / 2;
            const oy = rc.y + rc.h / 2;
            if ((ball.x-ox)**2+(ball.y-oy)**2 < (13+BALL_R)**2) {
              const meta = orbMeta[o.kind];
              if (o.kind === 'dmg2') dmg2Waves = Math.max(dmg2Waves,PONG_POWERUP_WAVES.dmg2);
              else if (o.kind === 'splash') splashWaves = Math.max(splashWaves,PONG_POWERUP_WAVES.splash);
              else if (o.kind === 'aim') fullAimWaves = Math.max(fullAimWaves,PONG_POWERUP_WAVES.aim);
              else if (o.kind === 'perm1') baseBalls += 1;

              spawnBurst(ox, oy, meta.col, 14);
              popups.push({ x: ox, y: oy - 10, text: meta.text, col: meta.ring, life: 1.15 });
              playPongClick(1180,.064,.057);
              orbs.splice(i, 1);
              updateHud();
            }
          }

          // Clear previous ghost contacts when the ball leaves their actual bounds.
          if(ghostWave)for(const br of ball.ghostInside){
            const r=br.bounds;
            if(!r||br.hp<=0||(ball.x-Math.max(r.x,Math.min(ball.x,r.x+r.w)))**2+(ball.y-Math.max(r.y,Math.min(ball.y,r.y+r.h)))**2>BALL_R*BALL_R)ball.ghostInside.delete(br);
          }
          nearby.length=0;
          const c0=Math.max(0,Math.floor((ball.x-BALL_R-PAD)/CELL_W)),c1=Math.min(COLS-1,Math.floor((ball.x+BALL_R-PAD)/CELL_W));
          const r0=Math.max(0,Math.floor((ball.y-BALL_R-TOP_Y)/CELL_H)),r1=Math.min(MAX_ROWS-1,Math.floor((ball.y+BALL_R-TOP_Y)/CELL_H));
          for(let row=r0;row<=r1;row++)for(let col=c0;col<=c1;col++){const hit=brickGrid[row*COLS+col];if(hit&&hit.b.hp>0)nearby.push(hit);}
          if(nearby.length>1)nearby.sort((a,b)=>b.i-a.i);
          for (const hit of nearby) {
            const br=hit.b;
            if(br.hp<=0)continue;
            const rc=br.bounds;
            const nearX = Math.max(rc.x, Math.min(ball.x, rc.x + rc.w));
            const nearY = Math.max(rc.y, Math.min(ball.y, rc.y + rc.h));
            const dx = ball.x - nearX;
            const dy = ball.y - nearY;
            const distSq = dx * dx + dy * dy;
            if (distSq > BALL_R * BALL_R && ghostWave) ball.ghostInside.delete(br);
            if (distSq <= BALL_R * BALL_R) {
              if (ghostWave) {
                if (!ball.ghostInside.has(br)) { ball.ghostInside.add(br); damageBrick(br, dmg, nearX, nearY, true); playBrickChime(); }
                continue;
              }
              // True contact normal, including rounded corner contacts.
              let nx,ny,depth;
              const dist=Math.sqrt(distSq);
              if(dist>1e-6){nx=dx/dist;ny=dy/dist;depth=BALL_R-dist;}
              else {
                const sides=[[ball.x-rc.x,-1,0],[rc.x+rc.w-ball.x,1,0],[ball.y-rc.y,0,-1],[rc.y+rc.h-ball.y,0,1]].sort((a,b)=>a[0]-b[0]);
                nx=sides[0][1];ny=sides[0][2];depth=BALL_R+sides[0][0];
              }
              ball.x+=nx*(depth+.15);ball.y+=ny*(depth+.15);
              const dot=ball.vx*nx+ball.vy*ny;
              if(dot>=0)continue;
              ball.vx-=2*dot*nx;ball.vy-=2*dot*ny;

              // Prevent near-horizontal infinite loops
              const spd = Math.hypot(ball.vx, ball.vy) || BASE_SPEED;
              if (Math.abs(ball.vy) < spd * 0.14) {
                ball.vy = (ball.vy >= 0 ? 1 : -1) * spd * 0.18;
                const rem = Math.sqrt(Math.max(1, spd * spd - ball.vy * ball.vy));
                ball.vx = (ball.vx >= 0 ? 1 : -1) * rem;
              }

              damageBrick(br, dmg, nearX, nearY, true);
              playBrickChime();
              break;
            }
          }
        }
      }

      bricks = bricks.filter((b) => b.hp > 0);
      balls = balls.filter((b) => b.active);

      if (!waveAllCleared && bricks.length === 0) {
        waveAllCleared = true;
        const bonus = pongAllClearBonus(wave);
        rawScore += bonus;
        updateScore();
        ctx.onScore(score);
        allClearInfo = { bonus, wave, tier: Math.floor(wave / 75) };
        allClearFxTimer = ALL_CLEAR_DURATION;
        playPongClick(1460,.095,.067);
      }

      if (launchQueue === 0 && balls.length === 0) {
        if (nextLaunchX != null) launchX = nextLaunchX;
        advanceWave();
      }
    }

    if(scoreDirty){scoreDirty=false;updateScore();}
    renderPong(dt,ts,{allClearFxTimer,allClearInfo,over,bricks,orbs,phase,aimValid,aimAngle,launchX,fullAimWaves,ghostWave,dmg2Waves,baseBalls,nextLaunchX,balls,particles,popups,wave,score});
  }, stage);

  return () => {
    stopLoop();
    window.removeEventListener('keydown', onKey);
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    speedBtn.removeEventListener('click', onSpeedClick);
    recallBtn.removeEventListener('click', onRecallClick);
  };
}

