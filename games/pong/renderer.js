import { compactScore } from '../../game-kit/graphics.js';
import { createPongFx } from '../../game-kit/pong-fx.js';
import { PONG_POWERUP_WAVES } from '../../game-kit/pong-rules.js';
export function createPongRenderer(c2d,{W,H,CEILING_Y,TOP_Y,MAX_ROWS,CELL_H,FLOOR_Y,BALL_R,BASE_SPEED,ALL_CLEAR_DURATION,cellRect,orbMeta,brickColor}) {
  const fx = createPongFx(c2d, W, H);
  function drawBallCount(count,x,y,launcher){
    const label='×'+compactScore(count);
    c2d.save();c2d.font=`700 ${launcher?13:10}px "Space Grotesk",sans-serif`;
    c2d.textAlign='center';c2d.textBaseline='middle';
    const width=c2d.measureText(label).width+ (launcher?14:7),height=launcher?21:15;
    x=Math.max(width/2+3,Math.min(W-width/2-3,x));y=Math.max(height/2+2,Math.min(H-height/2-2,y));
    c2d.fillStyle=launcher?'#102b42e8':'#0a1a2bd9';
    c2d.beginPath();c2d.roundRect(x-width/2,y-height/2,width,height,launcher?8:5);c2d.fill();
    if(launcher){c2d.strokeStyle='#7dd3fc66';c2d.lineWidth=1;c2d.stroke();}
    c2d.fillStyle='#e3f5ff';c2d.fillText(label,x,y+.5);c2d.restore();
  }

  return function renderPong(dt,ts,{allClearFxTimer,allClearInfo,over,bricks,orbs,phase,aimValid,aimAngle,launchX,fullAimWaves,ghostWave,dmg2Waves,baseBalls,nextLaunchX,balls,particles,popups,wave,score}) {
    // ==================== RENDER ====================
    const clearActive = allClearFxTimer > 0 && allClearInfo && !over;
    const clearElapsed = clearActive ? ALL_CLEAR_DURATION - allClearFxTimer : -1;
    fx.background(dt, clearElapsed, Math.min(1, allClearFxTimer / .38), allClearInfo?.tier);

    // Distinct ceiling with a full-width rebound channel above the highest row.
    c2d.strokeStyle='rgba(125,211,252,.38)'; c2d.lineWidth=1.5;
    c2d.beginPath(); c2d.moveTo(8,CEILING_Y); c2d.lineTo(W-8,CEILING_Y); c2d.stroke();

    // Danger line near floor
    const dangerY = TOP_Y + MAX_ROWS * CELL_H;
    const nearDanger = bricks.some((b) => b.row >= MAX_ROWS - 2);
    c2d.strokeStyle = nearDanger ? `rgba(251, 113, 133, ${0.4 + 0.4 * Math.abs(Math.sin(ts * 0.006))})` : 'rgba(148, 163, 184, 0.22)';
    c2d.lineWidth = 1.5;
    c2d.setLineDash([6, 5]);
    c2d.beginPath(); c2d.moveTo(8, dangerY); c2d.lineTo(W - 8, dangerY); c2d.stroke();
    c2d.setLineDash([]);

    // Floor baseline
    c2d.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    c2d.lineWidth = 2;
    c2d.beginPath(); c2d.moveTo(8, FLOOR_Y + 2); c2d.lineTo(W - 8, FLOOR_Y + 2); c2d.stroke();

    // Bricks — sleek beveled metallic tiles with live HP micro-bar (zero shadowBlur for 120fps)
    for (const br of bricks) {
      const rc = cellRect(br.col, br.row, br.yOff);
      const pal = brickColor(br.hp, br.maxHp);
      const hpRatio = Math.max(0.08, Math.min(1, br.hp / Math.max(1, br.maxHp)));
      const flash = br.flash > 0;
      c2d.save();
      // Layered jewel tile: dim depth, satin face, fine rim.
      c2d.fillStyle = pal.lip;
      c2d.beginPath(); c2d.roundRect(rc.x, rc.y + 2, rc.w, rc.h, 7); c2d.fill();
      const face = c2d.createLinearGradient(0,rc.y,0,rc.y + rc.h);
      face.addColorStop(0,flash ? '#f8fafc' : pal.top);
      face.addColorStop(1,flash ? '#cbd5e1' : pal.fill);
      c2d.fillStyle = face;
      c2d.beginPath(); c2d.roundRect(rc.x,rc.y,rc.w,rc.h-1,7); c2d.fill();
      c2d.strokeStyle = flash ? '#fff' : pal.stroke;
      c2d.globalAlpha = 0.8; c2d.lineWidth = 0.8; c2d.stroke(); c2d.globalAlpha = 1;
      c2d.fillStyle = 'rgba(255,255,255,.16)'; c2d.fillRect(rc.x+7,rc.y+2,rc.w-14,1);
      // 5. Bottom HP progress micro-bar
      if (!flash) {
        const barX = rc.x + 6;
        const barW = rc.w - 12;
        const barY = rc.y + rc.h - 6.5;
        c2d.fillStyle = 'rgba(2, 6, 23, 0.48)';
        c2d.beginPath();
        c2d.roundRect(barX, barY, barW, 2.6, 1.3);
        c2d.fill();
        c2d.fillStyle = pal.bar;
        c2d.beginPath();
        c2d.roundRect(barX, barY, Math.max(3, barW * hpRatio), 2.6, 1.3);
        c2d.fill();
      }
      // 6. Centered HP numeral
      c2d.font = '800 13.5px "JetBrains Mono", "Space Grotesk", monospace';
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      if (!flash) {
        c2d.fillStyle = 'rgba(2, 6, 23, 0.5)';
        c2d.fillText(String(br.hp), rc.x + rc.w / 2, rc.y + rc.h / 2 - 0.5);
      }
      c2d.fillStyle = flash ? '#0f172a' : '#f8fafc';
      c2d.fillText(String(br.hp), rc.x + rc.w / 2, rc.y + rc.h / 2 - 1.5);
      c2d.restore();
    }

    // Upgrade orbs (fast translucent halo instead of shadowBlur)
    for (const o of orbs) {
      const rc = cellRect(o.col, o.row, o.yOff);
      const ox = rc.x + rc.w / 2;
      const oy = rc.y + rc.h / 2;
      const meta = orbMeta[o.kind];
      const rad = 12 + Math.sin(o.pulse) * 1.4;
      c2d.save(); c2d.translate(ox,oy);
      c2d.fillStyle = '#0c182c'; c2d.strokeStyle = meta.col; c2d.lineWidth = 1.5;
      c2d.beginPath(); c2d.arc(0,0,rad+2,0,Math.PI*2); c2d.fill(); c2d.stroke();
      c2d.fillStyle = meta.ring; c2d.font = '800 11px Inter, sans-serif'; c2d.textAlign='center'; c2d.textBaseline='middle';
      if (o.kind === 'aim' || o.kind === 'splash') {
        c2d.strokeStyle=meta.ring; c2d.beginPath(); c2d.arc(0,0,5,0,Math.PI*2); c2d.stroke();
        for(let i=0;i<4;i++){c2d.beginPath();c2d.moveTo(6,0);c2d.lineTo(9,0);c2d.stroke();c2d.rotate(Math.PI/2);}
      } else c2d.fillText(meta.label,0,0);
      c2d.restore();
    }

    // Aiming trajectory: full multi-bounce path when Mira Completa is active, short dots otherwise
    if (phase === 'aim' && aimValid && !over) {
      let vx = Math.cos(aimAngle);
      let vy = Math.sin(aimAngle);
      let px = launchX;
      let py = FLOOR_Y - BALL_R;

      if ((fullAimWaves > 0 && fullAimWaves < PONG_POWERUP_WAVES.aim) || ghostWave) {
        const STEP = 4;
        const MAX_STEPS = 260;
        const DOT_SPACING = 11;
        let distAcc = 0;
        let wallBounces = 0;
        let hitPt = null;

        c2d.fillStyle = ghostWave?'rgba(196,181,253,.8)':'rgba(255, 242, 172, 0.76)';
        for (let i = 0; i < MAX_STEPS; i++) {
          px += vx * STEP;
          py += vy * STEP;
          distAcc += STEP;

          if (px - BALL_R < 4) {
            px = 4 + BALL_R;
            vx = Math.abs(vx);
            wallBounces += 1;
            if (wallBounces > 2) break;
          } else if (px + BALL_R > W - 4) {
            px = W - 4 - BALL_R;
            vx = -Math.abs(vx);
            wallBounces += 1;
            if (wallBounces > 2) break;
          }
          if (py - BALL_R < CEILING_Y) {
            py = CEILING_Y + BALL_R;
            vy = Math.abs(vy);
            wallBounces += 1;
            if (wallBounces > 2) break;
          }

          let hitBrick = false;
          for (let bi = 0; !ghostWave && bi < bricks.length; bi++) {
            const br = bricks[bi];
            if (br.hp <= 0) continue;
            const rc = cellRect(br.col, br.row, br.yOff);
            const nearX = Math.max(rc.x, Math.min(px, rc.x + rc.w));
            const nearY = Math.max(rc.y, Math.min(py, rc.y + rc.h));
            const dx = px - nearX;
            const dy = py - nearY;
            if (dx * dx + dy * dy <= BALL_R * BALL_R) {
              hitPt = { x: px, y: py };
              hitBrick = true;
              break;
            }
          }
          if (hitBrick) break;
          if (py + BALL_R >= FLOOR_Y) break;

          if (distAcc >= DOT_SPACING) {
            distAcc -= DOT_SPACING;
            c2d.beginPath(); c2d.arc(px, py, 1.5, 0, Math.PI * 2); c2d.fill();
          }
        }
        if (hitPt) {
          c2d.strokeStyle='#fff0ad'; c2d.lineWidth=1.2; c2d.beginPath(); c2d.arc(hitPt.x, hitPt.y, 5, 0, Math.PI * 2); c2d.stroke();
        }
      } else {
        c2d.fillStyle = dmg2Waves > 0 ? 'rgba(251, 146, 60, 0.85)' : 'rgba(186, 230, 253, 0.85)';
        for (let i = 1; i <= 18; i++) {
          px += vx * 16;
          py += vy * 16;
          if (px < 8) { px = 16 - px; vx = -vx; }
          else if (px > W - 8) { px = 2 * (W - 8) - px; vx = -vx; }
          if (py < CEILING_Y + BALL_R) break;
          c2d.globalAlpha = Math.max(0.18, 1 - i / 20);
          c2d.beginPath(); c2d.arc(px, py, 2.7, 0, Math.PI * 2); c2d.fill();
        }
        c2d.globalAlpha = 1;
      }
    }

    // Launcher ball indicator when aiming
    if (phase === 'aim' || phase === 'drop') {
      const ballCol = dmg2Waves > 0 ? '#fb923c' : '#e0f2fe';
      const haloCol = dmg2Waves > 0 ? '#f97316' : '#38bdf8';
      c2d.globalAlpha = 0.28;
      c2d.fillStyle = haloCol;
      c2d.beginPath(); c2d.arc(launchX, FLOOR_Y - BALL_R, BALL_R + 5, 0, Math.PI * 2); c2d.fill();
      c2d.globalAlpha = 1;
      c2d.fillStyle = ballCol;
      c2d.beginPath(); c2d.arc(launchX, FLOOR_Y - BALL_R, BALL_R + 1, 0, Math.PI * 2); c2d.fill();
      drawBallCount(baseBalls,launchX,FLOOR_Y+17,true);
    } else if (nextLaunchX != null) {
      c2d.strokeStyle = 'rgba(125, 211, 252, 0.7)';
      c2d.lineWidth = 1.6;
      c2d.beginPath(); c2d.arc(nextLaunchX, FLOOR_Y - BALL_R, BALL_R + 1.5, 0, Math.PI * 2); c2d.stroke();
    }

    // Spatially aggregate coincident visuals without changing each ball's collision.
    // Small groups get one readable core and a count instead of additive halo spam.
    if(balls.length>24){
      // Batched paths, no per-ball gradients or labels. Coincident balls share a core.
      const gap=BALL_R*1.6, cols=Math.ceil(W/gap)+2, seen=new Set(), visible=[];
      for(const b of balls){const key=Math.floor(b.y/gap)*cols+Math.floor(b.x/gap);if(!seen.has(key)){seen.add(key);visible.push(b);}}
      const rr=balls.length>60?4:4.7;
      c2d.strokeStyle=ghostWave?'rgba(196,181,253,.42)':'rgba(125,211,252,.32)';c2d.lineWidth=rr;c2d.lineCap='round';c2d.beginPath();
      for(const b of visible){const sp=Math.hypot(b.vx,b.vy)||1,tail=Math.min(14,b.age*BASE_SPEED*.65);c2d.moveTo(b.x-b.vx/sp*tail,b.y-b.vy/sp*tail);c2d.lineTo(b.x,b.y);}c2d.stroke();
      c2d.fillStyle=ghostWave?'#ddd6fe':dmg2Waves>0?'#fdba74':'#eaffff';c2d.beginPath();
      for(const b of visible){c2d.moveTo(b.x+rr,b.y);c2d.arc(b.x,b.y,rr,0,Math.PI*2);}c2d.fill();
    }else{
    const ballGroups=new Map(), gap=BALL_R*1.8;
    for(const ball of balls){
      const kx=Math.floor(ball.x/gap),ky=Math.floor(ball.y/gap);
      let group=null;
      for(let oy=-1;oy<=1&&!group;oy++)for(let ox=-1;ox<=1&&!group;ox++){
        const bucket=ballGroups.get((kx+ox)+':'+(ky+oy));
        if(bucket)group=bucket.find(candidate=>Math.hypot(candidate.x-ball.x,candidate.y-ball.y)<gap);
      }
      if(group){group.x=(group.x*group.n+ball.x)/(group.n+1);group.y=(group.y*group.n+ball.y)/(group.n+1);group.n++;}
      else {const key=kx+':'+ky;const bucket=ballGroups.get(key)||[];bucket.push({x:ball.x,y:ball.y,n:1,vx:ball.vx,vy:ball.vy,age:ball.age});ballGroups.set(key,bucket);}
    }
    const hot=dmg2Waves>0;
    for(const bucket of ballGroups.values())for(const group of bucket){
      const rr=balls.length>60?4:balls.length>24?4.7:BALL_R;
      const tail=Math.min(19,group.age*BASE_SPEED*.65);
      const sp=Math.hypot(group.vx,group.vy)||1;
      const tx=group.x-group.vx/sp*tail,ty=group.y-group.vy/sp*tail;
      const trailGrad=c2d.createLinearGradient(tx,ty,group.x+.001,group.y+.001);
      trailGrad.addColorStop(0,'rgba(196,181,253,0)');trailGrad.addColorStop(1,ghostWave?'rgba(196,181,253,.7)':'rgba(125,211,252,.48)');
      c2d.strokeStyle=trailGrad;c2d.lineWidth=rr*1.1;c2d.lineCap='round';c2d.beginPath();c2d.moveTo(tx,ty);c2d.lineTo(group.x,group.y);c2d.stroke();
      c2d.fillStyle=hot?'rgba(249,115,22,.20)':'rgba(56,189,248,.18)';
      c2d.beginPath();c2d.arc(group.x,group.y,rr+2,0,Math.PI*2);c2d.fill();
      c2d.fillStyle=ghostWave?'#ddd6fe':hot?'#fdba74':'#eaffff';c2d.beginPath();c2d.arc(group.x,group.y,rr,0,Math.PI*2);c2d.fill();

    }

    }

    // Particles
    for (const pt of particles) {
      c2d.fillStyle = pt.col;
      c2d.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      c2d.beginPath(); c2d.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); c2d.fill();
    }
    c2d.globalAlpha = 1;

    // Popups
    for (const po of popups) {
      c2d.fillStyle = po.col;
      c2d.globalAlpha = Math.max(0, po.life);
      c2d.font = '800 13px "Space Grotesk", sans-serif';
      c2d.textAlign = 'center';
      c2d.fillText(po.text, po.x, po.y);
    }
    c2d.globalAlpha = 1;

    if (clearActive) fx.allClear(allClearInfo, clearElapsed, allClearFxTimer);

    if (over) {
      c2d.fillStyle = 'rgba(7,9,15,0.78)';
      c2d.fillRect(0, 0, W, H);
      c2d.fillStyle = '#fff';
      c2d.textAlign = 'center';
      c2d.font = '800 22px "Space Grotesk", sans-serif';
      c2d.fillText(`Ondata ${wave} · ${score} pt`, W / 2, 194);
      c2d.fillStyle = '#cbd5e1';
      c2d.font = '600 13px Inter, sans-serif';
      c2d.fillText('Tocca per ripartire subito', W / 2, 224);
    }
  };
}
