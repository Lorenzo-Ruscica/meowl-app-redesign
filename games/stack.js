import { playTone, playChord } from '../game-kit/audio.js';
import { randFloat, create120Loop } from '../game-kit/engine.js';
import { getHiDpi2d } from '../game-kit/graphics.js';

export function mountStack(stage, ctx) {
  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Piano: <strong id="st-score">0</strong></span>
      <span id="st-combo" class="gm-pill">1 Tap</span>
      <span>Record: <strong id="st-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="gm-canvas-wrap">
      <canvas id="st-canvas" width="340" height="420" class="gm-canvas"></canvas>
    </div>
    <p class="gm-hint">Tocca per impilare · I blocchi energia dorati possono attivare uno scudo</p>
  `;

  const canvas = stage.querySelector('#st-canvas');
  const c2d = getHiDpi2d(canvas, { alpha: false });
  const stackBgGrad = c2d.createLinearGradient(0, 0, 0, canvas.height);
  stackBgGrad.addColorStop(0, '#070d1f');
  stackBgGrad.addColorStop(0.55, '#111c3a');
  stackBgGrad.addColorStop(1, '#1b1434');
  const scoreEl = stage.querySelector('#st-score');
  const comboEl = stage.querySelector('#st-combo');
  const bestEl = stage.querySelector('#st-best');

  const BLOCK_H = 26;
  let stack = [];
  let debris = [];     // Falling sliced overhangs!
  let shockwaves = []; // Golden perfect-drop rings!
  let sparkles = [];   // Impact sparkles on drop!
  let moving = null;
  let score = 0;
  let perfectStreak = 0;
  let over = false;
  let camY = 0;
  let shield = false, shieldFlash = 0;

  // Night skyline
  const stars = Array.from({ length: 34 }, () => ({
    x: randFloat() * canvas.width,
    y: randFloat() * (canvas.height * 0.72),
    r: 0.7 + randFloat() * 1.4,
    ph: randFloat() * Math.PI * 2
  }));
  const skyline=Array.from({length:14},(_,i)=>({x:i*26,h:35+(i*47%86),w:22}));
  const STACK_THEMES=[
    {body:'#24629a',dark:'#102c50',ribbon:'#71d3ff'},
    {body:'#4252aa',dark:'#252a61',ribbon:'#a5b4fc'},
    {body:'#167d80',dark:'#12444d',ribbon:'#72f0e2'},
    {body:'#8055ab',dark:'#42285d',ribbon:'#d8b4fe'},
    {body:'#4c6084',dark:'#28344c',ribbon:'#c0d3ec'}
  ];
  const getTheme=i=>STACK_THEMES[i%STACK_THEMES.length];
  const drawStackBlock=(x,y,w,h,theme,active=false)=>{
    if(w<=0)return;
    const grad=c2d.createLinearGradient(x,y,x,y+h);grad.addColorStop(0,theme.body);grad.addColorStop(1,theme.dark);
    c2d.fillStyle=grad;c2d.beginPath();c2d.roundRect(x,y,w,h-2,Math.min(4,w/2));c2d.fill();
    c2d.strokeStyle=theme.ribbon;c2d.lineWidth=active?1.7:.9;c2d.stroke();
    if(w>12){c2d.fillStyle=theme.ribbon;c2d.fillRect(x+4,y+2,w-8,2);c2d.fillStyle='#ffffff18';c2d.fillRect(x+4,y+h-7,w-8,2);}
  };

  const spawnSparkles = (x, y, w, count = 12, color = '#fde047') => {
    for (let i = 0; i < count; i++) {
      sparkles.push({
        x: x + randFloat() * w,
        y,
        vx: (randFloat() - 0.5) * 140,
        vy: -40 - randFloat() * 110,
        r: 1.5 + randFloat() * 2.3,
        life: 0.55 + randFloat() * 0.25,
        color
      });
    }
  };

  const spawnNext = () => {
    const prev = stack[stack.length - 1];
    const dir = stack.length % 2 === 0 ? 1 : -1;
    const energy = (score + 1) % 6 === 0;
    const speed = Math.min(310, 145 + score * 5.5) * (energy ? .75 : 1);
    moving = {
      x: dir === 1 ? 0 : canvas.width - prev.w,
      w: prev.w,
      y: prev.y - BLOCK_H,
      vx: dir * speed,
      theme: energy ? {body:"#b8861d",dark:"#704908",ribbon:"#fff3b0"} : getTheme(stack.length), energy
    };
  };

  const reset = () => {
    score = 0; perfectStreak = 0; over = false; camY = 0; shield = false; shieldFlash = 0;
    debris = []; shockwaves = []; sparkles = [];
    stack = [{ x: 85, w: 170, y: canvas.height - 44, theme: getTheme(0) }];
    scoreEl.textContent = '0';
    comboEl.textContent = '1 Tap';
    spawnNext();
  };

  const drop = () => {
    if (over) { reset(); return; }
    const prev = stack[stack.length - 1];
    const diff = moving.x - prev.x;
    const originalWidth = moving.w;
    const intersection = Math.min(moving.x+moving.w,prev.x+prev.w)-Math.max(moving.x,prev.x);

    // Fair perfect-snap tolerance (6px)
    if (Math.abs(diff) <= 6) {
      moving.x = prev.x;
      perfectStreak += 1;
      if (perfectStreak >= 3) moving.w = Math.min(180, moving.w + 6);
      comboEl.textContent = `Perfetto ×${perfectStreak}!`;
      shockwaves.push({ x: moving.x, y: moving.y, w: moving.w, life: 0.45 });
      spawnSparkles(moving.x, moving.y, moving.w, 16, '#fde047');
      playChord([523 + perfectStreak * 45, 659 + perfectStreak * 55], 0.16, 0.06);
      if (navigator.vibrate) navigator.vibrate(14);
    } else {
      perfectStreak = 0;
      comboEl.textContent = '1 Tap';
      const overlap = intersection;
      if (overlap <= 4 && shield) {
        shield = false; shieldFlash = .8; moving.x = prev.x; moving.w = prev.w;
        spawnSparkles(moving.x,moving.y,moving.w,24,'#7dd3fc');
        shockwaves.push({x:moving.x,y:moving.y,w:moving.w,life:.45});
        playChord([392,587,784],.2,.06);
        comboEl.textContent='Scudo usato!';
      } else if (overlap <= 4) {
        debris.push({ x: moving.x, y: moving.y, w: moving.w, vx: diff > 0 ? 55 : -55, vy: -40, rot: 0, vrot: diff > 0 ? 2.5 : -2.5, theme: moving.theme, life: 1 });
        over = true;
        playChord([290, 220], 0.22, 0.06);
        ctx.onScore(score);
        ctx.onGameComplete?.();
        if (score > Number(bestEl.textContent)) bestEl.textContent = score;
        return;
      }
      else {
      const cutW = Math.abs(diff);
      const cutX = diff > 0 ? moving.x + overlap : moving.x;
      debris.push({ x: cutX, y: moving.y, w: cutW, vx: diff > 0 ? 70 : -70, vy: -30, rot: 0, vrot: diff > 0 ? 3.2 : -3.2, theme: moving.theme, life: 0.9 });

      if (diff > 0) {
        moving.w = overlap;
      } else {
        moving.x = prev.x;
        moving.w = overlap;
      }
      spawnSparkles(moving.x, moving.y, moving.w, 6, '#e2e8f0');
      playTone(400 + Math.min(260, score * 8), 0.08, 'sine', 0.06);
      }
    }

    if (moving.energy && intersection >= originalWidth * .6 && !shield) {
      shield = true; shieldFlash = 1; comboEl.textContent='Scudo attivo!';
      spawnSparkles(moving.x,moving.y,moving.w,24,'#7dd3fc');
      playChord([523,784,1046],.2,.06);
    } else if (shield) comboEl.textContent += ' · Scudo';
    stack.push({ x: moving.x, w: moving.w, y: moving.y, theme: moving.theme });
    score += 1;
    scoreEl.textContent = score;
    if (score > Number(bestEl.textContent)) bestEl.textContent = score;
    spawnNext();
  };

  const onPointer = (e) => { e.preventDefault(); drop(); };
  const onKey = (e) => { if (!stage.isConnected || stage.dataset.paused === '1' || e.repeat || e.target?.closest?.('button,input,textarea')) return; if (e.code === 'Space') { e.preventDefault(); drop(); } };
  canvas.addEventListener('pointerdown', onPointer);
  window.addEventListener('keydown', onKey);

  reset();
  const stopLoop = create120Loop((dt, ts) => {
    shieldFlash = Math.max(0,shieldFlash-dt);
    if (!over && moving) {
      moving.x += moving.vx * dt;
      if (moving.x <= 0) { moving.x = 0; moving.vx = Math.abs(moving.vx); }
      if (moving.x + moving.w >= canvas.width) { moving.x = canvas.width - moving.w; moving.vx = -Math.abs(moving.vx); }
    }
    for (const d of debris) {
      d.vy += 820 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
      d.life -= dt;
    }
    debris = debris.filter((d) => d.life > 0);
    for (const sp of sparkles) {
      sp.vy += 320 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
    }
    sparkles = sparkles.filter((sp) => sp.life > 0);
    for (const sw of shockwaves) sw.life -= dt;
    shockwaves = shockwaves.filter((sw) => sw.life > 0);

    const targetCam = Math.max(0, (stack.length - 6) * BLOCK_H);
    camY += (targetCam - camY) * Math.min(1, dt * 8);

    // 1. Night sky
    c2d.fillStyle = stackBgGrad;
    c2d.fillRect(0, 0, canvas.width, canvas.height);

    const aurY = 72 + Math.sin(ts * 0.0008) * 14;
    const aurGrad = c2d.createRadialGradient(canvas.width * 0.5, aurY, 12, canvas.width * 0.5, aurY, 195);
    aurGrad.addColorStop(0, 'rgba(52, 211, 153, 0.16)');
    aurGrad.addColorStop(0.55, 'rgba(139, 92, 246, 0.09)');
    aurGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c2d.fillStyle = aurGrad;
    c2d.fillRect(0, 0, canvas.width, 240);

    // 2. Stelle scintillanti
    for (const st of stars) {
      const a = 0.3 + 0.7 * Math.abs(Math.sin(ts * 0.0022 + st.ph));
      c2d.fillStyle = `rgba(248, 250, 252, ${a})`;
      c2d.beginPath();
      c2d.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      c2d.fill();
    }

    // Urban skyline with subtle parallax.
    const shift=camY*.4;
    for(const b of skyline){const y=canvas.height-b.h+shift;c2d.fillStyle='#0c2036';c2d.fillRect(b.x,y,b.w,b.h);c2d.fillStyle='#5e99b72b';for(let j=9;j<b.h-5;j+=12)c2d.fillRect(b.x+5,y+j,3,4);}
    // Tower
    c2d.save();
    c2d.translate(0, camY);
    for (let i = 0; i < stack.length; i++) {
      const b = stack[i];
      drawStackBlock(b.x, b.y, b.w, BLOCK_H, b.theme, i === stack.length - 1 && over);
    }
    for (const d of debris) {
      c2d.save();
      c2d.globalAlpha = Math.max(0, d.life);
      c2d.translate(d.x + d.w / 2, d.y + BLOCK_H / 2);
      c2d.rotate(d.rot);
      drawStackBlock(-d.w / 2, -BLOCK_H / 2, d.w, BLOCK_H, d.theme, false);
      c2d.restore();
    }
    for (const sw of shockwaves) {
      const p = 1 - sw.life / 0.45;
      c2d.save();
      c2d.strokeStyle = `rgba(254, 240, 138, ${1 - p})`;
      c2d.lineWidth = 3;
      c2d.beginPath();
      c2d.roundRect(sw.x - p * 16, sw.y - p * 6, sw.w + p * 32, BLOCK_H + p * 12, 8);
      c2d.stroke();
      c2d.restore();
    }
    for (const sp of sparkles) {
      c2d.fillStyle = sp.color;
      c2d.globalAlpha = Math.max(0, sp.life / 0.8);
      c2d.beginPath();
      c2d.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      c2d.fill();
    }
    c2d.globalAlpha = 1;
    if (!over && moving) {
      drawStackBlock(moving.x, moving.y, moving.w, BLOCK_H, moving.theme, true);
    }
    c2d.restore();

    if (shield || shieldFlash > 0) {
      c2d.save(); c2d.fillStyle='rgba(8,28,44,.9)';c2d.strokeStyle='#7dd3fc';c2d.lineWidth=1.3;
      c2d.beginPath();c2d.roundRect(10,10,106,25,9);c2d.fill();c2d.stroke();
      c2d.fillStyle='#bae6fd';c2d.textAlign='center';c2d.font='700 11px Inter,sans-serif';c2d.fillText(shield?'SCUDO PRONTO':'SCUDO USATO',63,26);c2d.restore();
    }
    if (over) {
      c2d.fillStyle = 'rgba(7, 9, 15, 0.62)';
      c2d.fillRect(0, 0, canvas.width, canvas.height);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '700 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Torre: ${score} piani`, canvas.width / 2, 195);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per riprovare subito', canvas.width / 2, 224);
    }
  }, stage);

  return () => {
    stopLoop();
    canvas.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('keydown', onKey);
  };
}
