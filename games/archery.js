import { drawArcadePopup } from '../game-kit/graphics.js';
import { getHiDpi2d, getCanvasPoint } from '../game-kit/graphics.js';

// ============================================================
// 9. TIRO CON L'ARCO PRECISIONE (Visible Recurve Bow + Rain + Wind + SFX!)
// ============================================================
export function mountArchery(stage, ctx, helpers) {
  const { create120Loop, playTone, playChord, randFloat } = helpers;
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="ar-score">0</strong></span>
      <span id="ar-wind" class="gm-pill">Freccia 1/6 · Vento 0</span>
      <span>Record: <strong id="ar-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="ar-canvas" width="340" height="420" class="gm-canvas" style="touch-action:none;"></canvas>
    </div>
    <p class="gm-hint">Tieni premuto e trascina per mirare (su mobile il mirino resta sopra il dito), compensa vento e pioggia e rilascia!</p>
  `;

  const canvas = stage.querySelector('#ar-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const scoreEl = stage.querySelector('#ar-score');
  const windEl = stage.querySelector('#ar-wind');
  const bestEl = stage.querySelector('#ar-best');

  const W = canvas.width;
  const H = canvas.height;
  const BOW_X = 296;
  const BOW_Y = 292;
  const arrowPose = (ts,pull,aim) => {
    const bob=Math.sin(ts*.0028)*2.5;
    const tilt=Math.max(-.22,Math.min(.22,(Math.atan2(aim.y-BOW_Y,aim.x-BOW_X)+Math.PI*.72)*.22));
    const nock=2+pull, x=BOW_X+nock*Math.cos(tilt),y=BOW_Y+bob+nock*Math.sin(tilt);
    const angle=Math.atan2(aim.y-y,aim.x-x);
    return {x:x+68*Math.cos(angle),y:y+68*Math.sin(angle),angle};
  };
  const TOUCH_OFFSET_Y = 72;

  // Cached gradients (zero per-frame allocations)
  const skyClearGrad = c2d.createLinearGradient(0, 0, 0, 270);
  skyClearGrad.addColorStop(0, '#0b1830');
  skyClearGrad.addColorStop(0.55, '#193257');
  skyClearGrad.addColorStop(1, '#365078');

  const skyRainGrad = c2d.createLinearGradient(0, 0, 0, 270);
  skyRainGrad.addColorStop(0, '#09111e');
  skyRainGrad.addColorStop(0.6, '#172335');
  skyRainGrad.addColorStop(1, '#263549');

  const grassGrad = c2d.createLinearGradient(0, 250, 0, H);
  grassGrad.addColorStop(0, '#166534');
  grassGrad.addColorStop(0.45, '#124a28');
  grassGrad.addColorStop(1, '#082414');

  // Distant pine silhouettes along the rolling hills
  const hillPines = Array.from({ length: 16 }, (_, i) => ({
    x: 10 + i * 22 + (randFloat() - 0.5) * 6,
    y: 244 + Math.sin(i * 0.7) * 9,
    h: 18 + randFloat() * 14,
    w: 9 + randFloat() * 5
  }));

  let score = 0;
  let arrowNum = 1;
  let bullCombo = 0;
  let bullCount = 0;
  let shotScores = [];
  let over = false;
  let wind = 0;
  let isRaining = false;
  let target = { x: 158, y: 152, r: 58 };
  let aiming = false;
  let aim = { x: 158, y: 152 };
  let touchRaw = null;
  let isTouchAim = false;
  let lastTs = 0;
  let tension = 0;
  let bowRecoil = 0;
  let flying = null;
  let stuckArrows = [];
  let rainDrops = Array.from({ length: 50 }, () => ({ x: randFloat() * W, y: randFloat() * H, len: 10 + randFloat() * 12, sp: 320 + randFloat() * 140 }));
  let particles = [];
  let popups = [];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const setupShot = () => {
    target = {
      x: 96 + randFloat() * 116,
      y: 118 + randFloat() * 72,
      r: Math.max(46, 60 - arrowNum * 2)
    };
    wind = Number(((randFloat() - 0.5) * (4.4 + arrowNum * 0.9)).toFixed(1));
    isRaining = arrowNum >= 2 && randFloat() < 0.65;
    const wDir = Math.abs(wind) < 0.3 ? 'Calmo' : (wind > 0 ? `→ ${Math.abs(wind).toFixed(1)}` : `← ${Math.abs(wind).toFixed(1)}`);
    windEl.innerHTML = `<span>F${arrowNum}/6</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8h13a3 3 0 1 0-3-3M2 12h19M4 16h11a3 3 0 1 1-3 3"/></svg><span>${wDir}</span>${isRaining?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 17a4 4 0 1 1 1-8 6 6 0 0 1 11 2 3 3 0 0 1 0 6M8 19l-1 2m6-2-1 2m6-2-1 2"/></svg>':''}`;
    aiming = false;
    touchRaw = null;
    isTouchAim = false;
    tension = 0;
    flying = null;
  };

  const reset = () => {
    score = 0; arrowNum = 1; bullCombo = 0; bullCount = 0; shotScores = []; over = false;
    stuckArrows = []; popups = []; particles = []; bowRecoil = 0;
    scoreEl.textContent = '0';
    setupShot();
  };

  const applyPointerAim = (e) => {
    const raw = getCanvasPoint(canvas, e);
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      isTouchAim = true;
      touchRaw = raw;
      aim = {
        x: clamp(raw.x, 18, W - 18),
        y: clamp(raw.y - TOUCH_OFFSET_Y, 24, H - 80)
      };
    } else {
      isTouchAim = false;
      touchRaw = null;
      aim = {
        x: clamp(raw.x, 18, W - 18),
        y: clamp(raw.y, 24, H - 24)
      };
    }
  };

  const onDown = (e) => {
    e.preventDefault();
    if (over) { reset(); return; }
    if (flying) return;
    aiming = true;
    tension = 0;
    applyPointerAim(e);
    playTone(190, 0.14, 'sine', 0.045);
  };
  const onMove = (e) => {
    if (!aiming) return;
    applyPointerAim(e);
  };
  const onUp = () => {
    if (!aiming || flying) return;
    aiming = false;
    bowRecoil = 1.0;
    const tRef = lastTs || performance.now();
    const swayX = Math.sin(tRef * 0.004) * 5;
    const swayY = Math.cos(tRef * 0.0033) * 4;
    const dropY = (1 - Math.min(1, tension)) * 28 + (isRaining ? 6 : 0);
    const finalX = aim.x + swayX + wind * 14;
    const finalY = aim.y + swayY + dropY;
    touchRaw = null;
    isTouchAim = false;
    const pose=arrowPose(tRef,tension*26,aim);
    flying = { sx: pose.x, sy: pose.y, tx: finalX, ty: finalY, t: 0, phase: 'fly', pause: 0, arc: 30+22*tension };
    playTone(240, 0.12, 'triangle', 0.09);
    setTimeout(() => playTone(620, 0.09, 'sine', 0.05), 35);
  };
  const onCancel = () => {
    aiming = false;
    touchRaw = null;
    isTouchAim = false;
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onCancel);

  reset();
  const stopLoop = create120Loop((dt, ts) => {
    lastTs = ts;
    if (bowRecoil > 0) bowRecoil = Math.max(0, bowRecoil - dt * 5);
    if (aiming) tension = Math.min(1, tension + dt * 1.35);

    if (isRaining) {
      for (const rd of rainDrops) {
        rd.x += wind * 26 * dt;
        rd.y += rd.sp * dt;
        if (rd.y > H + 16) { rd.y = -16; rd.x = randFloat() * W; }
        if (rd.x > W + 20) rd.x = -20;
        if (rd.x < -20) rd.x = W + 20;
      }
    }

    if (flying) {
      if (flying.phase === 'fly') {
        flying.t = Math.min(1, flying.t + dt * 2.45);
        if (flying.t >= 1) {
          flying.phase = 'stuck';
          flying.pause = 0.88;
          const dist = Math.hypot(flying.tx - target.x, flying.ty - target.y);
          let pts = 0;
          let label = 'MANCATO!';
          let col = '#fb7185';
          if (dist <= target.r * 0.2) {
            bullCombo += 1;
            bullCount += 1;
            pts = 10 + (bullCombo >= 2 ? (bullCombo - 1) * 5 : 0);
            label = bullCombo >= 2 ? `BULLSEYE ×${bullCombo}! +${pts}` : 'BULLSEYE! +10';
            col = '#fde047';
            for (let i = 0; i < 18; i++) {
              const a = randFloat() * Math.PI * 2;
              particles.push({ x: flying.tx, y: flying.ty, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.6, col: '#fde047' });
            }
            playTone(130, 0.08, 'triangle', 0.1);
            playChord([587, 740, 880, 1175], 0.2, 0.08);
          } else if (dist <= target.r * 0.42) {
            bullCombo = 0; pts = 8; label = 'ROSSO! +8'; col = '#fb7185';
            playTone(150, 0.08, 'triangle', 0.09); playTone(620, 0.1, 'triangle', 0.07);
          } else if (dist <= target.r * 0.64) {
            bullCombo = 0; pts = 6; label = 'BLU +6'; col = '#38bdf8';
            playTone(150, 0.08, 'triangle', 0.08); playTone(500, 0.09, 'triangle', 0.06);
          } else if (dist <= target.r * 0.84) {
            bullCombo = 0; pts = 4; label = '+4'; col = '#e2e8f0';
            playTone(150, 0.08, 'triangle', 0.07);
          } else if (dist <= target.r) {
            bullCombo = 0; pts = 2; label = '+2'; col = '#cbd5e1';
            playTone(150, 0.08, 'triangle', 0.06);
          } else {
            bullCombo = 0;
            playTone(165, 0.16, 'sawtooth', 0.055);
          }
          shotScores.push({ pts, col });
          if (pts > 0) {
            score += pts;
            scoreEl.textContent = score;
            if (score > Number(bestEl.textContent)) bestEl.textContent = score;
            ctx.onScore(score);
          }
          const angle=Math.atan2(flying.ty-flying.sy+4*flying.arc,flying.tx-flying.sx);
          if(pts>0)stuckArrows.push({x:flying.tx,y:flying.ty,angle,vib:.55});
          else {flying.phase='miss';flying.missT=0;flying.angle=angle;}
          popups.push({ x: flying.tx, y: flying.ty - 24, text: pts?'+'+pts:'0',label:pts>=10?'BULLSEYE'+(bullCombo>1?' ×'+bullCombo:''):pts?'TIRO A SEGNO':'MANCATO',big:pts>=10,col,life:1.05,total:1.05 });
        }
      } else {
        if(flying.phase==='miss')flying.missT+=dt;
        flying.pause -= dt;
        if (flying.pause <= 0) {
          arrowNum += 1;
          stuckArrows = [];
          if (arrowNum > 6) {
            over = true;
            ctx.onScore(score);
            ctx.onGameComplete?.();
          } else {
            setupShot();
          }
        }
      }
    }

    for (const sa of stuckArrows) if (sa.vib > 0) sa.vib = Math.max(0, sa.vib - dt);
    for (const pt of particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; }
    particles = particles.filter((pt) => pt.life > 0);
    for (const po of popups) { po.y -= 28 * dt; po.life -= dt; }
    popups = popups.filter((po) => po.life > 0);

    // ==================== RENDER RANGE ====================
    c2d.fillStyle = isRaining ? skyRainGrad : skyClearGrad;
    c2d.fillRect(0, 0, W, 270);

    // Soft moon / twilight glow
    if (!isRaining) {
      c2d.fillStyle = 'rgba(254, 249, 195, 0.09)';
      c2d.beginPath(); c2d.arc(64, 72, 42, 0, Math.PI * 2); c2d.fill();
      c2d.fillStyle = 'rgba(254, 249, 195, 0.28)';
      c2d.beginPath(); c2d.arc(64, 72, 16, 0, Math.PI * 2); c2d.fill();
    }

    // Rolling hills
    c2d.fillStyle = '#0e2920';
    c2d.beginPath(); c2d.ellipse(90, 275, 165, 62, 0, Math.PI, 0); c2d.fill();
    c2d.fillStyle = '#12382a';
    c2d.beginPath(); c2d.ellipse(260, 282, 180, 66, 0, Math.PI, 0); c2d.fill();

    // Distant pine silhouettes
    c2d.fillStyle = '#0b221a';
    for (const p of hillPines) {
      c2d.beginPath();
      c2d.moveTo(p.x, p.y - p.h);
      c2d.lineTo(p.x - p.w * 0.5, p.y);
      c2d.lineTo(p.x + p.w * 0.5, p.y);
      c2d.closePath();
      c2d.fill();
    }

    // Foreground archery meadow
    c2d.fillStyle = grassGrad;
    c2d.fillRect(0, 250, W, H - 250);
    // Subtle mown range stripes
    c2d.fillStyle = 'rgba(255,255,255,0.028)';
    c2d.fillRect(0, 252, W, 24);
    c2d.fillRect(0, 304, W, 28);
    c2d.fillRect(0, 362, W, 32);

    // Animated wind flag planted beside the target
    const flagX = target.x + target.r + 20 <= W - 18 ? target.x + target.r + 18 : target.x - target.r - 18;
    const groundFoot=Math.max(270,target.y+target.r+39);
    const flagBaseY=groundFoot;
    c2d.fillStyle="rgba(0,0,0,.25)";c2d.beginPath();c2d.ellipse(flagX,flagBaseY,10,3,0,0,Math.PI*2);c2d.fill();
    const flagTopY = target.y - 24;
    c2d.strokeStyle = '#cbd5e1';
    c2d.lineWidth = 2.4;
    c2d.beginPath(); c2d.moveTo(flagX, flagBaseY); c2d.lineTo(flagX, flagTopY); c2d.stroke();
    const wMag = Math.min(1, Math.abs(wind) / 4.5);
    const wSign = wind >= 0 ? 1 : -1;
    const flagLen = 10 + wMag * 20;
    const waveY = Math.sin(ts * (0.006 + wMag * 0.012)) * (2 + wMag * 4);
    c2d.fillStyle = wMag > 0.65 ? '#f97316' : '#38bdf8';
    c2d.beginPath();
    c2d.moveTo(flagX, flagTopY);
    c2d.quadraticCurveTo(flagX + wSign * flagLen * 0.5, flagTopY + 3 + waveY, flagX + wSign * flagLen, flagTopY + 6 + waveY * 0.7);
    c2d.lineTo(flagX, flagTopY + 13);
    c2d.closePath();
    c2d.fill();

    // Wooden tripod easel + shadow
    c2d.strokeStyle = '#78350f'; c2d.lineWidth = 6; c2d.lineCap = 'round';
    c2d.beginPath();
    c2d.moveTo(target.x, target.y); c2d.lineTo(target.x - 28, groundFoot);
    c2d.moveTo(target.x, target.y); c2d.lineTo(target.x + 28, groundFoot);
    c2d.moveTo(target.x, target.y + 8); c2d.lineTo(target.x, groundFoot-6);
    c2d.stroke();
    c2d.fillStyle = 'rgba(0,0,0,0.34)';
    c2d.beginPath(); c2d.ellipse(target.x, groundFoot, 44, 8, 0, 0, Math.PI * 2); c2d.fill();

    // Olympic Target Face
    const ringsSpec = [
      [1.0, '#f8fafc', '#cbd5e1'],
      [0.82, '#1e293b', '#334155'],
      [0.64, '#0284c7', '#38bdf8'],
      [0.42, '#ef4444', '#fca5a5'],
      [0.2, '#facc15', '#fef08a']
    ];
    for (const [ratio, col, border] of ringsSpec) {
      c2d.fillStyle = col;
      c2d.strokeStyle = border;
      c2d.lineWidth = 1;
      c2d.beginPath(); c2d.arc(target.x, target.y, target.r * ratio, 0, Math.PI * 2); c2d.fill(); c2d.stroke();
    }
    // Center X-mark
    c2d.strokeStyle = 'rgba(120, 53, 15, 0.55)';
    c2d.lineWidth = 1.2;
    c2d.beginPath();
    c2d.moveTo(target.x - 3.5, target.y); c2d.lineTo(target.x + 3.5, target.y);
    c2d.moveTo(target.x, target.y - 3.5); c2d.lineTo(target.x, target.y + 3.5);
    c2d.stroke();

    // Tip, shaft and fletching form one continuous arrow throughout flight and impact.
    const drawArrow=(x,y,angle,size,vib=0)=>{
      c2d.save();c2d.translate(x,y);c2d.rotate(angle);c2d.scale(size,size);
      c2d.strokeStyle='#dcdfdf';c2d.lineWidth=2.1;c2d.beginPath();c2d.moveTo(0,0);c2d.quadraticCurveTo(-22,vib,-50,vib*.3);c2d.stroke();
      c2d.fillStyle='#cbd5e1';c2d.beginPath();c2d.moveTo(0,0);c2d.lineTo(-8,-3.3);c2d.lineTo(-8,3.3);c2d.closePath();c2d.fill();
      c2d.fillStyle='#f87171';c2d.beginPath();c2d.moveTo(-47,0);c2d.lineTo(-52,-5);c2d.lineTo(-37,-2);c2d.lineTo(-37,2);c2d.lineTo(-52,5);c2d.closePath();c2d.fill();c2d.restore();
    };
    for(const sa of stuckArrows) drawArrow(sa.x,sa.y,sa.angle,.48,Math.sin(ts*.085)*sa.vib*9);
    if(flying?.phase==='fly'){
      const t=flying.t,dx=flying.tx-flying.sx,dy=flying.ty-flying.sy;
      const x=flying.sx+dx*t,y=flying.sy+dy*t-4*flying.arc*t*(1-t);
      const angle=Math.atan2(dy-4*flying.arc*(1-2*t),dx);
      drawArrow(x,y,angle,1-.52*t);
    }else if(flying?.phase==='miss'){
      const t=flying.missT,angle=flying.angle;
      c2d.save();c2d.globalAlpha=Math.max(0,1-t/.68);drawArrow(flying.tx+Math.cos(angle)*t*270,flying.ty+Math.sin(angle)*t*270+t*t*55,angle+t*.15,Math.max(.15,.48-t*.42));c2d.restore();
    }

    // ==================== VERTICAL OLYMPIC RECURVE BOW (Right Foreground) ====================
    const pull = aiming ? tension * 26 : Math.sin(bowRecoil*18)*bowRecoil*8;
    const limbFlex = aiming ? tension * 11 : -bowRecoil * 3;
    const bowBobY = Math.sin(ts * 0.0028) * 2.5 + bowRecoil * 4;
    const aimDirAng = Math.atan2(aim.y - BOW_Y, aim.x - BOW_X);
    const bowTilt = clamp((aimDirAng - (-Math.PI * 0.72)) * 0.22, -0.22, 0.22);

    c2d.save();
    c2d.translate(BOW_X, BOW_Y + bowBobY);
    c2d.rotate(bowTilt);

    // Taut vertical bowstring (pulls backward right toward archer!)
    const stringTipX = 2 + limbFlex;
    const nockX = 2 + pull;
    c2d.strokeStyle = 'rgba(241, 245, 249, 0.92)';
    c2d.lineWidth = 1.9;
    c2d.beginPath();
    c2d.moveTo(stringTipX, -94);
    c2d.lineTo(nockX, 0);
    c2d.lineTo(stringTipX, 94);
    c2d.stroke();

    // Stabilizer bar projecting forward toward target
    c2d.strokeStyle = '#334155';
    c2d.lineWidth = 3.2;
    c2d.beginPath(); c2d.moveTo(-16, 4); c2d.lineTo(-42, 4); c2d.stroke();
    c2d.fillStyle = '#0f172a';
    c2d.beginPath(); c2d.arc(-44, 4, 3.2, 0, Math.PI * 2); c2d.fill();

    // Vertical recurve limbs (top & bottom flexed smoothly)
    c2d.strokeStyle = '#d97706';
    c2d.lineWidth = 6.2;
    c2d.lineCap = 'round';
    c2d.beginPath();
    c2d.moveTo(stringTipX, -94);
    c2d.quadraticCurveTo(-24, -64, -14, -18);
    c2d.moveTo(stringTipX, 94);
    c2d.quadraticCurveTo(-24, 64, -14, 18);
    c2d.stroke();
    // Subtle ivory limb tips
    c2d.fillStyle = '#fef3c7';
    c2d.beginPath(); c2d.arc(stringTipX, -94, 3, 0, Math.PI * 2); c2d.arc(stringTipX, 94, 3, 0, Math.PI * 2); c2d.fill();

    // Metallic dark riser & ergonomic grip
    c2d.strokeStyle = '#1e293b';
    c2d.lineWidth = 9;
    c2d.beginPath(); c2d.moveTo(-14, -22); c2d.lineTo(-14, 22); c2d.stroke();
    c2d.strokeStyle = '#f59e0b';
    c2d.lineWidth = 2;
    c2d.beginPath(); c2d.moveTo(-18, -10); c2d.lineTo(-18, 10); c2d.stroke();

    // Nocked arrow oriented toward current sight
    if (!flying) {
      const aAng = Math.atan2(aim.y - (BOW_Y + bowBobY), aim.x - (BOW_X + nockX)) - bowTilt;
      c2d.save();
      c2d.translate(nockX, 0);
      c2d.rotate(clamp(aAng, -Math.PI * 0.96, -Math.PI * 0.35));
      c2d.strokeStyle = '#fef08a';
      c2d.lineWidth = 3;
      c2d.beginPath(); c2d.moveTo(0, 0); c2d.lineTo(66, 0); c2d.stroke();
      // Steel broadhead tip
      c2d.fillStyle = '#f8fafc';
      c2d.beginPath(); c2d.moveTo(74, 0); c2d.lineTo(63, -4); c2d.lineTo(63, 4); c2d.closePath(); c2d.fill();
      // Red fletching feathers
      c2d.fillStyle = '#ef4444';
      c2d.beginPath();
      c2d.moveTo(2, 0); c2d.lineTo(14, -5); c2d.lineTo(18, 0); c2d.lineTo(14, 5); c2d.closePath();
      c2d.fill();
      c2d.restore();
    }
    c2d.restore();

    // Rain in foreground
    if (isRaining) {
      c2d.strokeStyle = 'rgba(186, 230, 253, 0.36)';
      c2d.lineWidth = 1.3;
      for (const rd of rainDrops) {
        c2d.beginPath();
        c2d.moveTo(rd.x, rd.y);
        c2d.lineTo(rd.x + wind * 2.2, rd.y + rd.len);
        c2d.stroke();
      }
    }

    // Subtle touch anchor ring & dotted guide line on mobile (so player sees finger-to-sight offset clearly)
    if (aiming && isTouchAim && touchRaw) {
      c2d.save();
      c2d.strokeStyle = 'rgba(226, 232, 240, 0.25)';
      c2d.lineWidth = 1.3;
      c2d.setLineDash([4, 4]);
      c2d.beginPath(); c2d.moveTo(touchRaw.x, touchRaw.y); c2d.lineTo(aim.x, aim.y); c2d.stroke();
      c2d.setLineDash([]);
      c2d.strokeStyle = 'rgba(226, 232, 240, 0.42)';
      c2d.lineWidth = 1.6;
      c2d.beginPath(); c2d.arc(touchRaw.x, touchRaw.y, 12, 0, Math.PI * 2); c2d.stroke();
      c2d.restore();
    }

    // Olympic Sight Reticle with curved tension arc
    if (aiming) {
      const swayX = Math.sin(ts * 0.004) * 5;
      const swayY = Math.cos(ts * 0.0033) * 4;
      const cx = aim.x + swayX, cy = aim.y + swayY;
      const rRing = 24 - tension * 9.5;
      const readyCol = tension >= 0.85 ? '#4ade80' : '#fde047';

      c2d.strokeStyle = 'rgba(15, 23, 42, 0.65)';
      c2d.lineWidth = 4;
      c2d.beginPath(); c2d.arc(cx, cy, rRing, 0, Math.PI * 2); c2d.stroke();
      c2d.strokeStyle = readyCol;
      c2d.lineWidth = 2.2;
      c2d.beginPath(); c2d.arc(cx, cy, rRing, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, tension)); c2d.stroke();
      c2d.beginPath();
      c2d.moveTo(cx - 10, cy); c2d.lineTo(cx - 3.5, cy);
      c2d.moveTo(cx + 3.5, cy); c2d.lineTo(cx + 10, cy);
      c2d.moveTo(cx, cy - 10); c2d.lineTo(cx, cy - 3.5);
      c2d.moveTo(cx, cy + 3.5); c2d.lineTo(cx, cy + 10);
      c2d.stroke();
      c2d.fillStyle = readyCol;
      c2d.beginPath(); c2d.arc(cx, cy, 2.2, 0, Math.PI * 2); c2d.fill();
    }

    // Clean glass top HUD pill (Wind direction + intensity bars + Rain badge)
    c2d.fillStyle = 'rgba(7, 12, 24, 0.78)';
    c2d.beginPath(); c2d.roundRect(14, 10, W - 28, 30, 11); c2d.fill();
    c2d.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    c2d.lineWidth = 1;
    c2d.stroke();
    c2d.font = '800 11px "Space Grotesk", sans-serif';
    c2d.textAlign = 'left';
    c2d.fillStyle = '#fde047';
    const wLbl = Math.abs(wind) < 0.3 ? '• CALMO' : (wind > 0 ? `→ ${Math.abs(wind).toFixed(1)}` : `← ${Math.abs(wind).toFixed(1)}`);
    c2d.strokeStyle='#a5d8ff';c2d.lineWidth=1.5;c2d.lineCap='round';for(let i=0;i<3;i++){c2d.beginPath();c2d.moveTo(24,21+i*4);c2d.lineTo(35-i*2,21+i*4);c2d.stroke();}c2d.fillText(wLbl, 43, 29);
    const wBars = Math.min(4, Math.ceil((Math.abs(wind) / 4.8) * 4));
    for (let b = 0; b < 4; b++) {
      c2d.fillStyle = b < wBars ? (Math.abs(wind) > 3.2 ? '#fb923c' : '#38bdf8') : 'rgba(148,163,184,0.22)';
      c2d.fillRect(102 + b * 6, 27 - (b + 1) * 2.2, 3.8, (b + 1) * 2.2 + 2);
    }
    c2d.textAlign = 'right';
    c2d.fillStyle = isRaining ? '#7dd3fc' : '#94a3b8';
    c2d.fillText(isRaining ? 'PIOGGIA' : 'SERENO', W - 24, 29);
    c2d.strokeStyle=isRaining?'#7dd3fc':'#fde68a';c2d.lineWidth=1.3;
    if(isRaining){for(let i=0;i<3;i++){c2d.beginPath();c2d.moveTo(W-101+i*5,21);c2d.lineTo(W-104+i*5,29);c2d.stroke();}}
    else{c2d.beginPath();c2d.arc(W-99,25,4,0,Math.PI*2);c2d.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;c2d.beginPath();c2d.moveTo(W-99+Math.cos(a)*6,25+Math.sin(a)*6);c2d.lineTo(W-99+Math.cos(a)*8,25+Math.sin(a)*8);c2d.stroke();}}

    // 6-Arrow Quiver Scorecard Pills (bottom-left)
    for (let i = 0; i < 6; i++) {
      const qx = 14 + i * 33;
      const qy = H - 34;
      const shot = shotScores[i];
      const isCur = i === arrowNum - 1 && !over && !shot;
      c2d.fillStyle = shot ? 'rgba(15, 23, 42, 0.85)' : (isCur ? 'rgba(56, 189, 248, 0.25)' : 'rgba(15, 23, 42, 0.45)');
      c2d.strokeStyle = shot ? shot.col : (isCur ? '#38bdf8' : 'rgba(148, 163, 184, 0.25)');
      c2d.lineWidth = isCur ? 1.8 : 1.1;
      c2d.beginPath(); c2d.roundRect(qx, qy, 29, 22, 7); c2d.fill(); c2d.stroke();
      c2d.font = '800 10.5px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillStyle = shot ? shot.col : (isCur ? '#bae6fd' : '#64748b');
      c2d.fillText(shot ? String(shot.pts) : '•', qx + 14.5, qy + 14.5);
    }

    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / 0.6);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;
    for (const po of popups) drawArcadePopup(c2d,po,W);

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.8)';
      c2d.fillRect(0, 0, W, H);
      c2d.fillStyle = 'rgba(15, 23, 42, 0.92)';
      c2d.strokeStyle = '#fde047';
      c2d.lineWidth = 1.6;
      c2d.beginPath(); c2d.roundRect(36, 134, W - 72, 148, 18); c2d.fill(); c2d.stroke();
      c2d.textAlign = 'center';
      c2d.fillStyle = '#fde047';
      c2d.font = '900 26px "Space Grotesk", sans-serif';
      c2d.fillText(`${score} pt`, W / 2, 176);
      c2d.fillStyle = '#e2e8f0';
      c2d.font = '700 12.5px Inter, sans-serif';
      c2d.fillText(`🎯 ${bullCount} Bullseye · ${shotScores.map((s) => s.pts).join(' - ')}`, W / 2, 206);
      c2d.fillStyle = '#7dd3fc';
      c2d.font = '700 12.5px "Space Grotesk", sans-serif';
      c2d.fillText('Tocca per riprovare subito', W / 2, 248);
    }
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onCancel);
  };
}

