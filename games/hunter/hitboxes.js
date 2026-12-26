// Shared game-space geometry for hit detection and the visual overlay.
const BULLET_PAD = 1.25;
  // Exact 1:1 world-space hit zones matching drawAnimal()
  const shrinkPoly=(p,k)=>{const cx=p.reduce((v,a)=>v+a[0],0)/p.length,cy=p.reduce((v,a)=>v+a[1],0)/p.length;return p.map(([x,y])=>[cx+(x-cx)*k,cy+(y-cy)*k]);};
  const insidePoly=(x,y,p)=>{let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [xi,yi]=p[i],[xj,yj]=p[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;}return hit;};
  const bezierPoly=(start,curves)=>{const p=[start];let a=start;for(const [b,c,d] of curves){for(let i=1;i<=12;i++){const t=i/12,u=1-t;p.push([u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]]);}a=d;}return p;};
export function shapeZones(z,a,swayT){
    const {cx,cy,s,d,head,neckBaseX:nx,neckBaseY:ny,headPivotX:hx,headPivotY:hy}=z;
    const type=a.spec.bodyType,boar=type==='boar',wolf=type==='wolf',moose=type==='moose';
    const start=boar?[-26,2]:wolf?[-26,-2]:[-28,1];
    const breath=Math.sin(swayT*1.9+a.breathPhase)*.65;
    const curves=boar?[[[-25,-13],[-4,-16],[14,-15]],[[27,-13],[29,5],[18,12+breath]],[[4,15+breath],[-18,14],start]]:wolf?[[[-18,-12],[4,-13],[20,-12]],[[29,-9],[28,7],[16,11+breath]],[[2,10+breath],[-12,6],start]]:[[[-26,-13],[-6,-12.5],[14,moose?-18.5:-14.2]],[[28,-12],[30,5],[18,12+breath]],[[3,14.5+breath],[-20,13],start]];
    const body=bezierPoly(start,curves).map(([x,y])=>[cx+d*x*s,cy+y*s]);
    const neck=[[nx-d*7.5*s,ny+7.5*s],[nx+d*8.5*s,ny-4.5*s],[hx+d*4*s,hy-3*s],[hx-d*5.5*s,hy+5.5*s]];
    const localHead=(x,y,rx,ry)=>({x:head.x+(x*d*Math.cos(head.rot)-y*Math.sin(head.rot))*s,y:head.y+(x*d*Math.sin(head.rot)+y*Math.cos(head.rot))*s,rx:rx*s,ry:ry*s,rot:head.rot});
    const skull=localHead(0,0,boar?12.2:11.2,boar?8.2:7.2);
    const snout=localHead(boar?9.5:wolf?9.2:8.5,boar?2.2:wolf?1.5:1.4,boar?6.2:wolf?6.4:5.4,boar?4.1:wolf?3.4:3.8);
    const ear=localHead(-5.8,-7.8,2.7,wolf?5.8:5.4);
    // Generous arcade targets aligned to the on-screen artwork.
    const green=[skull,snout,{x:cx+d*13*s,y:cy+2.5*s,rx:6.4*s,ry:7*s,rot:d*.2}];
    const yellow=[];
    const tailFlick=Math.sin(swayT*4.5+a.tailPhase)*(a.behavior==='alert'?.35:.14),ta=d*(.45+tailFlick);
    const tail=boar?{x:cx-d*29*s,y:cy,rx:4*s,ry:3*s,rot:d*.2}:wolf?{x:cx-d*30*s,y:cy+9*s,rx:4.2*s,ry:10*s,rot:ta}:{x:cx-d*27.5*s-Math.sin(ta)*3*s,y:cy-2*s+Math.cos(ta)*3*s,rx:2.8*s,ry:5.8*s,rot:ta};
    return {body,neck,innerBody:shrinkPoly(body,.92),innerNeck:shrinkPoly(neck,.86),red:[skull,snout,ear,tail],yellow,green};
  }

export const getAnimalZones = (a) => {
    const s = a.scale;
    const d = a.dir;
    const bob = Math.sin(a.walkT * 4.2) * (a.behavior === 'walk' ? 1.5 : 0.45) * s;
    const hopY = a.hopY || 0;
    const cx = a.x;
    const cy = a.y + bob + hopY;

    const neckBaseX = cx + d * (a.spec.bodyType === 'boar' ? 18 : 21) * s;
    const neckBaseY = cy - (a.spec.bodyType === 'boar' ? 2.5 : 7) * s;
    const pitch = a.headPitch;
    const nLen = a.spec.neckLen || 17.5;
    const nLift = a.spec.neckLift != null ? a.spec.neckLift : 12.5;
    const headPivotX = neckBaseX + d * (nLen * Math.cos(pitch)) * s;
    const headPivotY = neckBaseY - (nLen * Math.sin(pitch) + nLift) * s;

    return {
      cx, cy, s, d, bob, hopY,
      neckBaseX, neckBaseY, headPivotX, headPivotY,
      head: {
        x: headPivotX + d * 3 * s,
        y: headPivotY,
        rx: 13.5 * s,
        ry: 10.2 * s,
        rot: d * (-pitch * 0.42)
      },
      neckSeg: {
        x1: neckBaseX,
        y1: neckBaseY,
        x2: headPivotX,
        y2: headPivotY + 1.5 * s,
        r: 6.7 * s
      },
      shoulder: {
        x: cx + d * 18 * s,
        y: cy - 6.5 * s,
        rx: Math.max(10, 12.5 * s),
        ry: Math.max(8.5, 10 * s),
        rot: 0
      },
      organs: {
        x: cx - d * 3 * s,
        y: cy + 2.5 * s,
        rx: 20.5 * s,
        ry: 11.5 * s,
        rot: 0
      },
      body: {
        x: cx - d * 2 * s,
        y: cy + 2 * s,
        rx: 27 * s,
        ry: (a.spec.bodyType === "wolf" ? 11.5 : 14) * s,
        rot: 0
      },
      legs: (() => {
        const moving=a.behavior==='walk'||a.fleeing, stride=moving?Math.sin(a.walkT*4.2)*(a.fleeing?8.5:5.2):0;
        const len=a.spec.bodyType==='boar'?18:a.spec.bodyType==='wolf'?21:23.5;
        return [[-17,7,-stride],[13,7,stride],[-11,7.5,stride],[19,7.5,-stride]].map(([x,y,sw])=>{
          const hx=cx+d*x*s,hy=cy+y*s;
          const kx=hx+(sw*(a.fleeing?.9:.52)+d*1.4)*s,ky=hy+(len*.52-Math.abs(sw)*(a.fleeing?.45:.18))*s;
          const fx=hx+(sw*(a.fleeing?1.25:.65)-(a.fleeing?d*2.5:0))*s,fy=hy+(len-(a.fleeing?Math.max(0,sw)*.75:Math.max(0,-sw)*.2))*s;
          return {hx,hy,kx,ky,fx,fy,r:Math.max(1.7,2.7*s)};
        });
      })()
    };
  };

  const inRotEllipse = (px, py, e, pad = BULLET_PAD) => {
    const dx = px - e.x;
    const dy = py - e.y;
    const rot = e.rot || 0;
    const cos = Math.cos(-rot);
    const sin = Math.sin(-rot);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const rx = e.rx + pad;
    const ry = e.ry + pad;
    return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1.0;
  };

  const distToSegment = (px, py, x1, y1, x2, y2) => {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const len2 = vx * vx + vy * vy;
    let t = len2 > 0 ? ((px - x1) * vx + (py - y1) * vy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
  };

export const evaluateHit = (px, py, a, swayT) => {
    const z = getAnimalZones(a);
    const q=shapeZones(z,a,swayT);
    if(q.green.some(e=>inRotEllipse(px,py,e,0)))return {tier:'instant',pts:300,label:'PRECISIONE',sub:'Zona verde · massimo bonus',col:'#4ade80',keepCombo:true};
    if(insidePoly(px,py,q.innerBody)||insidePoly(px,py,q.innerNeck)||q.yellow.some(e=>inRotEllipse(px,py,e,0)))return {tier:'precision',pts:120,label:'BUON COLPO',sub:'Zona gialla · punteggio medio',col:'#fde047',keepCombo:true};
    const legs=z.legs.some(l=>Math.min(distToSegment(px,py,l.hx,l.hy,l.kx,l.ky),distToSegment(px,py,l.kx,l.ky,l.fx,l.fy))<=l.r+1.1);
    if(insidePoly(px,py,q.body)||insidePoly(px,py,q.neck)||q.red.some(e=>inRotEllipse(px,py,e,0))||legs)
      return {tier:'graze',pts:-50,label:'COLPO MARGINALE',sub:'Zona rossa · nessuna vita persa',col:'#fb7185',keepCombo:false};
    return null;
  };

