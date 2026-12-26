import { drawAnimal } from './animal-renderer.js';
export function createHunterSceneRenderer(c2d,W,H,randFloat,getSwayOffset){
  // Cached gradients (zero per-frame allocations)
  const skyGrad = c2d.createLinearGradient(0, 0, 0, 260);
  skyGrad.addColorStop(0, '#0b1426');
  skyGrad.addColorStop(0.32, '#1b3556');
  skyGrad.addColorStop(0.66, '#5c4146');
  skyGrad.addColorStop(0.88, '#c26b3f');
  skyGrad.addColorStop(1, '#e89d58');

  const sunGrad = c2d.createRadialGradient(252, 162, 6, 252, 162, 92);
  sunGrad.addColorStop(0, 'rgba(255, 248, 196, 0.92)');
  sunGrad.addColorStop(0.24, 'rgba(253, 210, 120, 0.45)');
  sunGrad.addColorStop(0.6, 'rgba(234, 118, 62, 0.14)');
  sunGrad.addColorStop(1, 'rgba(234, 118, 62, 0)');

  const mistGrad = c2d.createLinearGradient(0, 184, 0, 242);
  mistGrad.addColorStop(0, 'rgba(244, 214, 186, 0)');
  mistGrad.addColorStop(0.55, 'rgba(244, 214, 186, 0.22)');
  mistGrad.addColorStop(1, 'rgba(30, 52, 39, 0.1)');

  const meadowGrad = c2d.createLinearGradient(0, 212, 0, H);
  meadowGrad.addColorStop(0, '#2e5232');
  meadowGrad.addColorStop(0.28, '#213f27');
  meadowGrad.addColorStop(0.62, '#152b1b');
  meadowGrad.addColorStop(1, '#09140c');

  const scopeGlassGrad = c2d.createRadialGradient(0, 0, 56, 0, 0, 90);
  scopeGlassGrad.addColorStop(0, 'rgba(186, 230, 253, 0)');
  scopeGlassGrad.addColorStop(0.78, 'rgba(14, 116, 144, 0.04)');
  scopeGlassGrad.addColorStop(1, 'rgba(2, 6, 23, 0.42)');

  return function renderHunter(dt,ts,{aim,recoilY,shake,bullet,impactResult,breathZoom,clouds,birds,pines,rocks,ferns,grasses,windBits,wind,swayT,animal,weather,particles,rings,holdingBreath,breathCooldown,breath,reloadTimer,reloadDur,shells,distM,weatherName,muzzleFlash,popups,score,over}){
    // ==================== RENDER SCENE ====================
    const sw = getSwayOffset();
    const sx = aim.x + sw.x;
    const sy = aim.y + sw.y + recoilY;

    c2d.save();
    if (shake > 0) {
      c2d.translate((randFloat() - 0.5) * 9 * (shake / 0.16), (randFloat() - 0.5) * 9 * (shake / 0.16));
    }

    // Camera zoom (smoothstep bullet-cam, impact showcase, or subtle breath zoom around reticle)
    let camZoom = 1.0;
    let camX = 170;
    let camY = 210;
    let screenPivotX = 170;
    let screenPivotY = 210;
    if (bullet && bullet.slowMo) {
      const t = Math.min(1, bullet.t);
      const ease = t * t * (3 - 2 * t);
      camZoom = 1 + ease * 1.18;
      const curX = bullet.sx + (bullet.ex - bullet.sx) * ease;
      const curY = bullet.sy + (bullet.ey - bullet.sy) * ease;
      camX = 170 + (curX - 170) * ease;
      camY = 210 + (curY - 210) * ease;
    } else if (impactResult) {
      const eIn = Math.min(1, impactResult.elapsed / 0.25);
      camZoom = 1.95 + (1 - Math.pow(1 - eIn, 2)) * 0.25;
      camX = impactResult.x;
      camY = impactResult.y;
    } else if (breathZoom > 1.002) {
      camZoom = breathZoom;
      camX = sx;
      camY = sy;
      screenPivotX = sx;
      screenPivotY = sy;
    }

    if (camZoom > 1.001) {
      c2d.translate(screenPivotX, screenPivotY);
      c2d.scale(camZoom, camZoom);
      c2d.translate(-camX, -camY);
    }

    // Golden-hour alpine sky
    c2d.fillStyle = skyGrad;
    c2d.fillRect(-40, -40, W + 80, 310);

    // Sun glow & warm solar disc
    c2d.fillStyle = sunGrad;
    c2d.fillRect(150, 62, 200, 195);
    c2d.fillStyle = 'rgba(255, 251, 224, 0.85)';
    c2d.beginPath(); c2d.arc(252, 162, 16, 0, Math.PI * 2); c2d.fill();

    // Soft drifting clouds
    c2d.fillStyle = 'rgba(254, 232, 206, 0.16)';
    for (const cl of clouds) {
      c2d.beginPath();
      c2d.ellipse(cl.x, cl.y, cl.rx, cl.ry, 0, 0, Math.PI * 2);
      c2d.ellipse(cl.x - cl.rx * 0.4, cl.y + 4, cl.rx * 0.55, cl.ry * 0.72, 0, 0, Math.PI * 2);
      c2d.ellipse(cl.x + cl.rx * 0.45, cl.y + 3, cl.rx * 0.5, cl.ry * 0.68, 0, 0, Math.PI * 2);
      c2d.fill();
    }

    // Distant soaring birds
    c2d.strokeStyle = 'rgba(15, 23, 42, 0.58)';
    c2d.lineWidth = 1.3;
    c2d.lineCap = 'round';
    for (const bd of birds) {
      const wing = Math.sin(bd.phase) * bd.size * 0.65;
      c2d.beginPath();
      c2d.moveTo(bd.x - bd.size, bd.y - wing);
      c2d.quadraticCurveTo(bd.x - bd.size * 0.4, bd.y - bd.size * 0.45, bd.x, bd.y);
      c2d.quadraticCurveTo(bd.x + bd.size * 0.4, bd.y - bd.size * 0.45, bd.x + bd.size, bd.y - wing);
      c2d.stroke();
    }

    // Far snow-capped alpine peaks + warm sunlit ridges
    c2d.fillStyle = '#2d3a4f';
    c2d.beginPath();
    c2d.moveTo(-10, 222);
    c2d.lineTo(44, 132); c2d.lineTo(96, 178);
    c2d.lineTo(156, 114); c2d.lineTo(222, 174);
    c2d.lineTo(278, 128); c2d.lineTo(350, 170);
    c2d.lineTo(350, 240); c2d.lineTo(-10, 240);
    c2d.closePath(); c2d.fill();
    // Snow caps
    c2d.fillStyle = 'rgba(255, 240, 220, 0.72)';
    const snowCaps = [
      [[44, 132], [29, 156], [42, 152], [58, 158]],
      [[156, 114], [136, 144], [154, 139], [178, 147]],
      [[278, 128], [262, 150], [279, 145], [296, 153]]
    ];
    for (const cap of snowCaps) {
      c2d.beginPath();
      c2d.moveTo(cap[0][0], cap[0][1]);
      for (let i = 1; i < cap.length; i++) c2d.lineTo(cap[i][0], cap[i][1]);
      c2d.closePath(); c2d.fill();
    }

    // Mid slate mountain range
    c2d.fillStyle = '#1d2d3a';
    c2d.beginPath();
    c2d.moveTo(-10, 232);
    c2d.lineTo(52, 172); c2d.lineTo(118, 208);
    c2d.lineTo(192, 162); c2d.lineTo(266, 198);
    c2d.lineTo(350, 168); c2d.lineTo(350, 250); c2d.lineTo(-10, 250);
    c2d.closePath(); c2d.fill();

    // Rolling valley mist band
    c2d.fillStyle = mistGrad;
    c2d.fillRect(-20, 184, W + 40, 58);

    // Multi-tiered alpine pines (3 stacked bough layers + warm rim highlight)
    for (const p of pines) {
      const col = p.layer === 0 ? '#11261c' : '#163526';
      const rim = p.layer === 0 ? 'rgba(232,165,98,0.16)' : 'rgba(232,165,98,0.22)';
      c2d.fillStyle = col;
      for (let t = 0; t < 3; t++) {
        const yBot = p.baseY - t * p.h * 0.27;
        const yTop = p.baseY - (t + 1) * p.h * 0.36;
        const hw = p.w * (0.56 - t * 0.13);
        c2d.beginPath();
        c2d.moveTo(p.x, yTop);
        c2d.lineTo(p.x - hw, yBot);
        c2d.lineTo(p.x + hw, yBot);
        c2d.closePath(); c2d.fill();
        c2d.strokeStyle = rim;
        c2d.lineWidth = 1;
        c2d.beginPath();
        c2d.moveTo(p.x, yTop);
        c2d.lineTo(p.x + hw * 0.85, yBot - 2);
        c2d.stroke();
      }
    }

    // Contoured rolling alpine meadow
    c2d.fillStyle = meadowGrad;
    c2d.beginPath();
    c2d.moveTo(-20, 232);
    c2d.quadraticCurveTo(95, 212, 185, 228);
    c2d.quadraticCurveTo(275, 240, W + 20, 220);
    c2d.lineTo(W + 20, H + 20);
    c2d.lineTo(-20, H + 20);
    c2d.closePath(); c2d.fill();

    // Sunlit golden clearing ellipse
    c2d.fillStyle = 'rgba(234, 179, 8, 0.08)';
    c2d.beginPath();
    c2d.ellipse(174, 266, 138, 30, 0, 0, Math.PI * 2);
    c2d.fill();

    // Alpine rocks & side ferns
    for (const rk of rocks) {
      c2d.fillStyle = '#334155';
      c2d.beginPath(); c2d.ellipse(rk.x, rk.y, rk.rx, rk.ry, -0.08, 0, Math.PI * 2); c2d.fill();
      c2d.fillStyle = '#475569';
      c2d.beginPath(); c2d.ellipse(rk.x - rk.rx * 0.18, rk.y - rk.ry * 0.28, rk.rx * 0.65, rk.ry * 0.45, -0.08, 0, Math.PI * 2); c2d.fill();
    }
    for (const fn of ferns) {
      c2d.strokeStyle = 'rgba(52, 118, 69, 0.6)';
      c2d.lineWidth = 1.6;
      for (let b = 0; b < 4; b++) {
        const ang = (-0.3 - b * 0.28) * fn.dir;
        c2d.beginPath();
        c2d.moveTo(fn.x, fn.y);
        c2d.quadraticCurveTo(
          fn.x + Math.sin(ang) * 14 * fn.s,
          fn.y - 10 * fn.s,
          fn.x + Math.sin(ang) * 24 * fn.s + wind * 0.8,
          fn.y - (6 + b * 4) * fn.s
        );
        c2d.stroke();
      }
    }

    // Back-layer wind-reactive meadow grass
    c2d.lineWidth = 1.3;
    c2d.strokeStyle = 'rgba(134, 239, 172, 0.2)';
    for (const gr of grasses) {
      if (gr.fg) continue;
      const bend = wind * 2.1 + Math.sin(swayT * 2.4 + gr.phase) * 2.1;
      c2d.beginPath();
      c2d.moveTo(gr.x, gr.y);
      c2d.quadraticCurveTo(gr.x + bend * 0.5, gr.y - gr.h * 0.5, gr.x + bend, gr.y - gr.h);
      c2d.stroke();
    }

    // Animal (exact 1:1 blueprint X-ray highlight during impact slow-mo)
    if (animal) drawAnimal(c2d,animal,Boolean(impactResult),swayT);

    // Holographic scan-ring sweeping across target at impact
    if (impactResult && animal) {
      const scanT = (impactResult.elapsed * 1.45) % 1;
      const scanR = 14 + scanT * 58 * animal.scale;
      c2d.strokeStyle = impactResult.hit.col;
      c2d.globalAlpha = (1 - scanT) * 0.55;
      c2d.lineWidth = 1.6;
      c2d.beginPath(); c2d.arc(impactResult.x, impactResult.y, scanR, 0, Math.PI * 2); c2d.stroke();
      c2d.globalAlpha = 1;
    }

    // Foreground darker grass silhouettes for parallax depth
    c2d.lineWidth = 1.7;
    c2d.strokeStyle = 'rgba(10, 26, 15, 0.55)';
    for (const gr of grasses) {
      if (!gr.fg) continue;
      const bend = wind * 2.6 + Math.sin(swayT * 2.8 + gr.phase) * 2.6;
      c2d.beginPath();
      c2d.moveTo(gr.x, gr.y);
      c2d.quadraticCurveTo(gr.x + bend * 0.5, gr.y - gr.h * 0.55, gr.x + bend, gr.y - gr.h * 1.2);
      c2d.stroke();
    }

    // Wind-drifting pollen specks
    c2d.fillStyle = 'rgba(254, 243, 199, 0.34)';
    for (const wb of windBits) {
      c2d.beginPath(); c2d.arc(wb.x, wb.y, wb.r, 0, Math.PI * 2); c2d.fill();
    }

    // Visible wind ribbons travel across the meadow, with direction and strength.
    if(Math.abs(wind)>.25){
      c2d.save();c2d.strokeStyle='rgba(211,240,234,.27)';c2d.lineWidth=1.2;
      for(let i=0;i<7;i++){const x=((i*67+swayT*wind*27)%420+420)%420-40,y=52+i*43;const d=Math.sign(wind),len=12+Math.abs(wind)*5;c2d.beginPath();c2d.moveTo(x,y);c2d.quadraticCurveTo(x+d*len*.6,y-5,x+d*len,y);c2d.stroke();}
      c2d.restore();
    }
    // Dynamic simulated weather, purely visual (no changes to hitboxes or wind physics).
    if(weather==='rain'||weather==='cloud'||weather==='fog'){
      c2d.save();c2d.fillStyle=weather==='rain'?'rgba(33,55,80,.26)':weather==='cloud'?'rgba(88,103,125,.17)':'rgba(191,211,211,.13)';c2d.fillRect(0,0,340,420);
      if(weather==='rain'){c2d.strokeStyle='rgba(191,224,255,.36)';c2d.lineWidth=.8;
        for(let i=0;i<46;i++){const x=((i*43+swayT*(wind*13-22))%400+400)%400-30,y=(i*67+swayT*230)%430;c2d.beginPath();c2d.moveTo(x,y);c2d.lineTo(x+wind*1.6-4,y+12);c2d.stroke();}
      }else if(weather==='fog'){for(let i=0;i<3;i++){const y=118+i*72;const mist=c2d.createLinearGradient(0,y-18,0,y+23);mist.addColorStop(0,'rgba(205,228,228,0)');mist.addColorStop(.5,'rgba(205,228,228,.16)');mist.addColorStop(1,'rgba(205,228,228,0)');c2d.fillStyle=mist;c2d.fillRect(0,y-18,340,41);}}
      c2d.restore();
    }
    // Supersonic slow-mo bullet + Mach shockwave rings + tapered vapor ribbon
    if (bullet && bullet.trail.length > 1) {
      for (const mr of bullet.machRings) {
        c2d.strokeStyle = `rgba(226, 232, 240, ${(mr.life / mr.maxLife) * 0.5})`;
        c2d.lineWidth = 1.4;
        c2d.beginPath(); c2d.ellipse(mr.x, mr.y, mr.r * 0.45, mr.r, 0, 0, Math.PI * 2); c2d.stroke();
      }
      for (let i = 1; i < bullet.trail.length; i++) {
        const p0 = bullet.trail[i - 1];
        const p1 = bullet.trail[i];
        const frac = i / bullet.trail.length;
        c2d.strokeStyle = `rgba(219, 234, 254, ${frac * 0.50})`;
        c2d.lineWidth = (bullet.slowMo ? 3.2 : 1.8) * frac;
        c2d.beginPath(); c2d.moveTo(p0.x, p0.y); c2d.lineTo(p1.x, p1.y); c2d.stroke();
      }
      const last = bullet.trail[bullet.trail.length - 1];
      const prev = bullet.trail[bullet.trail.length - 2];
      const ang = Math.atan2(last.y - prev.y, last.x - prev.x);
      // Translucent halo (zero shadowBlur!)
      c2d.fillStyle = 'rgba(226, 232, 240, 0.14)';
      c2d.beginPath(); c2d.arc(last.x, last.y, bullet.slowMo ? 9 : 5, 0, Math.PI * 2); c2d.fill();
      c2d.save();
      c2d.translate(last.x, last.y);
      c2d.rotate(ang);
      const g=c2d.createLinearGradient(0,-3,0,3);g.addColorStop(0,'#fef3c7');g.addColorStop(.45,'#a8a29e');g.addColorStop(1,'#57534e');c2d.fillStyle=g;
      c2d.beginPath();c2d.moveTo(7,0);c2d.quadraticCurveTo(3,-2.5,-5,-2.5);c2d.lineTo(-5,2.5);c2d.quadraticCurveTo(3,2.5,7,0);c2d.fill();
      c2d.restore();
    }

    // Impact sparks / dust particles
    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;

    // Impact rings
    for (const rg of rings) {
      c2d.strokeStyle = rg.col;
      c2d.globalAlpha = Math.max(0, rg.life);
      c2d.lineWidth = 2.1;
      c2d.beginPath(); c2d.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); c2d.stroke();
    }
    c2d.globalAlpha = 1;

    // Pulsing lock-on reticle at exact impact point
    if (impactResult) {
      const pulse = 1 + Math.sin(ts * 0.018) * 0.18;
      c2d.fillStyle = 'rgba(255,255,255,0.22)';
      c2d.beginPath(); c2d.arc(impactResult.x, impactResult.y, 9 * pulse, 0, Math.PI * 2); c2d.fill();
      c2d.strokeStyle = impactResult.hit.col;
      c2d.lineWidth = 1.6;
      c2d.beginPath(); c2d.arc(impactResult.x, impactResult.y, 6.2 * pulse, 0, Math.PI * 2); c2d.stroke();
      c2d.fillStyle = impactResult.hit.col;
      c2d.beginPath(); c2d.arc(impactResult.x, impactResult.y, 2.7, 0, Math.PI * 2); c2d.fill();
    }

    c2d.restore(); // end camera zoom & shake

    // ==================== SNIPER SCOPE OVERLAY ====================
    if (!bullet?.slowMo && !impactResult) {
      const scopeR = 88;
      c2d.save();
      // Subtle lens tint inside scope
      c2d.save();
      c2d.translate(sx, sy);
      c2d.fillStyle = scopeGlassGrad;
      c2d.beginPath(); c2d.arc(0, 0, scopeR, 0, Math.PI * 2); c2d.fill();
      // Curved top-left specular lens glare arc
      c2d.strokeStyle = 'rgba(255, 255, 255, 0.11)';
      c2d.lineWidth = 6;
      c2d.lineCap = 'round';
      c2d.beginPath(); c2d.arc(0, 0, scopeR - 14, -Math.PI * 0.85, -Math.PI * 0.58); c2d.stroke();
      c2d.restore();

      // Dark outer vignette
      c2d.fillStyle = 'rgba(4, 7, 13, 0.64)';
      c2d.beginPath();
      c2d.rect(0, 0, W, H);
      c2d.arc(sx, sy, scopeR, 0, Math.PI * 2, true);
      c2d.fill('evenodd');

      // Beveled scope rim (glows cyan when breath locked)
      if (holdingBreath) {
        c2d.strokeStyle = 'rgba(56, 189, 248, 0.28)';
        c2d.lineWidth = 11;
        c2d.beginPath(); c2d.arc(sx, sy, scopeR + 1, 0, Math.PI * 2); c2d.stroke();
      }
      c2d.strokeStyle = holdingBreath ? '#38bdf8' : '#0f172a';
      c2d.lineWidth = 5;
      c2d.beginPath(); c2d.arc(sx, sy, scopeR, 0, Math.PI * 2); c2d.stroke();
      c2d.strokeStyle = 'rgba(255,255,255,0.22)';
      c2d.lineWidth = 1.1;
      c2d.beginPath(); c2d.arc(sx, sy, scopeR - 3, 0, Math.PI * 2); c2d.stroke();

      // Tactical duplex crosshair (thick outer posts -> fine inner lines)
      c2d.strokeStyle = 'rgba(15,23,42,0.9)';
      c2d.lineWidth = 1.1;
      c2d.beginPath();
      c2d.moveTo(sx - scopeR, sy); c2d.lineTo(sx + scopeR, sy);
      c2d.moveTo(sx, sy - scopeR); c2d.lineTo(sx, sy + scopeR);
      c2d.stroke();
      c2d.lineWidth = 3.2;
      c2d.beginPath();
      c2d.moveTo(sx - scopeR, sy); c2d.lineTo(sx - 50, sy);
      c2d.moveTo(sx + 50, sy); c2d.lineTo(sx + scopeR, sy);
      c2d.moveTo(sx, sy + 50); c2d.lineTo(sx, sy + scopeR);
      c2d.stroke();

      // Mil-Dot windage & elevation ticks
      c2d.fillStyle = 'rgba(15,23,42,0.92)';
      for (let m = -3; m <= 3; m++) {
        if (m === 0) continue;
        c2d.beginPath(); c2d.arc(sx + m * 15, sy, 1.5, 0, Math.PI * 2); c2d.fill();
        c2d.beginPath(); c2d.arc(sx, sy + m * 15, 1.5, 0, Math.PI * 2); c2d.fill();
      }
      // Subtle corner rangefinder stadia
      c2d.strokeStyle = 'rgba(255,255,255,0.24)';
      c2d.lineWidth = 1;
      [[-24, -24, 1, 1], [24, -24, -1, 1], [-24, 24, 1, -1], [24, 24, -1, -1]].forEach(([ox, oy, fx, fy]) => {
        c2d.beginPath();
        c2d.moveTo(sx + ox, sy + oy + fy * 7);
        c2d.lineTo(sx + ox, sy + oy);
        c2d.lineTo(sx + ox + fx * 7, sy + oy);
        c2d.stroke();
      });

      // Integrated curved Breath Stamina Arc along bottom scope bezel
      const arcStart = Math.PI * 0.22;
      const arcSpan = Math.PI * 0.56;
      c2d.strokeStyle = 'rgba(15,23,42,0.75)';
      c2d.lineWidth = 5;
      c2d.lineCap = 'round';
      c2d.beginPath(); c2d.arc(sx, sy, scopeR + 8, arcStart, arcStart + arcSpan); c2d.stroke();
      c2d.strokeStyle = breathCooldown ? '#fb7185' : (holdingBreath ? '#38bdf8' : '#22c55e');
      c2d.lineWidth = 3.2;
      c2d.beginPath(); c2d.arc(sx, sy, scopeR + 8, arcStart + arcSpan * (1 - breath) * 0.5, arcStart + arcSpan * (1 + breath) * 0.5); c2d.stroke();

      // Reload progress arc on top bezel during bolt-action cycle
      if (reloadTimer > 0) {
        const rp = 1 - reloadTimer / reloadDur;
        c2d.strokeStyle = '#fde047';
        c2d.lineWidth = 3;
        c2d.beginPath(); c2d.arc(sx, sy, scopeR + 8, -Math.PI * 0.78, -Math.PI * 0.78 + Math.PI * 0.56 * rp); c2d.stroke();
      }

      // Illuminated center dot
      c2d.fillStyle = holdingBreath ? '#38bdf8' : '#ef4444';
      c2d.beginPath(); c2d.arc(sx, sy, 2.3, 0, Math.PI * 2); c2d.fill();
      c2d.restore();
    } else {
      // Cinema letterbox bars during slow-mo!
      c2d.fillStyle = 'rgba(0,0,0,0.76)';
      c2d.fillRect(0, 0, W, 34);
      c2d.fillRect(0, H - 34, W, 34);
      c2d.fillStyle = '#fde047';
      c2d.font = '800 11px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(impactResult ? '⚡ ANALISI IMPATTO SLOW-MO' : '🎬 SLOW-MO BULLET CAM', 170, 21);
    }

    // Ejecting spinning brass shell casings
    for (const sh of shells) {
      c2d.save();
      c2d.globalAlpha = Math.max(0, sh.life / sh.maxLife);
      c2d.translate(sh.x, sh.y);
      c2d.rotate(sh.rot);
      c2d.fillStyle = '#facc15';
      c2d.fillRect(-7, -2.6, 14, 5.2);
      c2d.fillStyle = '#a16207';
      c2d.fillRect(-7, -2.6, 3.2, 5.2);
      c2d.fillStyle = 'rgba(255,255,255,0.55)';
      c2d.fillRect(-3, -1.6, 8, 1.3);
      c2d.restore();
    }

    // Clean glass top HUD pill (wind bars, distance, species)
    if (!impactResult && !bullet?.slowMo) {
      c2d.fillStyle = 'rgba(7, 11, 20, 0.72)';
      c2d.beginPath(); c2d.roundRect(10, 10, 320, 34, 11); c2d.fill();
      c2d.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      c2d.lineWidth = 1;
      c2d.stroke();
      c2d.font = '700 11px Inter, sans-serif';
      c2d.textAlign = 'left';
      c2d.fillStyle = '#bae6fd';
      const wArrow = wind > 0.2 ? '→' : (wind < -0.2 ? '←' : '•');
      c2d.fillText(`💨 ${wArrow} ${Math.abs(wind).toFixed(1)}`, 18, 31);
      // Wind intensity bars
      const bars = Math.min(4, Math.ceil((Math.abs(wind) / 5.5) * 4));
      for (let b = 0; b < 4; b++) {
        c2d.fillStyle = b < bars ? (Math.abs(wind) > 3.8 ? '#fb923c' : '#38bdf8') : 'rgba(148,163,184,0.22)';
        c2d.fillRect(68 + b * 5.5, 29 - (b + 1) * 2.4, 3.6, (b + 1) * 2.4 + 2);
      }
      c2d.textAlign = 'center';
      c2d.fillStyle = '#fde047';
      c2d.fillText(`${distM}m · ${weatherName[weather]}`, 169, 31);
      c2d.textAlign = 'right';
      c2d.fillStyle = '#e2e8f0';
      c2d.fillText(animal ? animal.spec.name : '', 320, 31);
    }

    // Animated slide-in tactical impact result card
    if (impactResult) {
      const slideIn = Math.min(1, impactResult.elapsed / 0.22);
      const slideY = (1 - Math.pow(1 - slideIn, 3)) * 28;
      c2d.save();
      c2d.globalAlpha = slideIn;
      c2d.fillStyle = 'rgba(7, 11, 20, 0.88)';
      c2d.beginPath(); c2d.roundRect(22, 304 + slideY, 296, 68, 14); c2d.fill();
      c2d.strokeStyle = impactResult.hit.col;
      c2d.lineWidth = 1.6;
      c2d.stroke();
      c2d.textAlign = 'center';
      c2d.fillStyle = impactResult.hit.col;
      c2d.font = '800 15px "Space Grotesk", sans-serif';
      c2d.fillText(`${impactResult.hit.label}  ${impactResult.gained>0?'+':''}${impactResult.gained}`, 170, 330 + slideY);
      c2d.fillStyle = '#e2e8f0';
      c2d.font = '600 11.5px Inter, sans-serif';
      c2d.fillText(impactResult.hit.sub, 170, 353 + slideY);
      c2d.restore();
    }

    // Warm muzzle flash
    if (muzzleFlash > 0) {
      c2d.fillStyle = `rgba(254, 240, 138, ${muzzleFlash * 3.4})`;
      c2d.fillRect(0, 0, W, H);
    }

    // Floating popups
    for (const po of popups) {
      c2d.fillStyle = po.col;
      c2d.globalAlpha = Math.max(0, po.life);
      c2d.font = '800 16px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(po.text, po.x, po.y);
    }
    c2d.globalAlpha = 1;

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.8)';
      c2d.fillRect(0, 0, W, H);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '800 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Caccia conclusa: ${score} pt`, 170, 196);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per ripartire nel bosco', 170, 226);
    }
  };
}
