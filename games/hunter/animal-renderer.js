import { getAnimalZones, shapeZones } from './hitboxes.js';
  // Articulated 2-segment leg helper (supports hooves, shorter boar legs, and wolf paws)
  const drawLeg = (c2d,hx, hy, swing, s, d, col, gallop, spec) => {
    const isBoar = spec && spec.bodyType === 'boar';
    const isWolf = spec && spec.paws;
    const legLen = isBoar ? 18 : isWolf ? 21 : 23.5;
    const kneeYOff = legLen * 0.52;
    const kneeX = hx + (swing * (gallop ? 0.9 : 0.52) + d * 1.4) * s;
    const kneeY = hy + (kneeYOff - Math.abs(swing) * (gallop ? 0.45 : 0.18)) * s;
    const footX = hx + (swing * (gallop ? 1.25 : 0.65) - (gallop ? d * 2.5 : 0)) * s;
    const footY = hy + (legLen - (gallop ? Math.max(0, swing) * 0.75 : Math.max(0, -swing) * 0.2)) * s;
    c2d.strokeStyle = col;
    c2d.lineWidth = Math.max(2.1, (isBoar ? 4.6 : 4.0) * s);
    c2d.lineCap = 'round';
    c2d.lineJoin = 'round';
    c2d.beginPath();
    c2d.moveTo(hx, hy);
    c2d.lineTo(kneeX, kneeY);
    c2d.lineTo(footX, footY);
    c2d.stroke();
    // Foot tip: padded wolf paw vs dark split hoof
    if (isWolf) {
      c2d.fillStyle = col;
      c2d.beginPath();
      c2d.ellipse(footX + d * 1.6 * s, footY + 0.4 * s, Math.max(2.2, 3.1 * s), Math.max(1.3, 1.7 * s), 0, 0, Math.PI * 2);
      c2d.fill();
    } else {
      c2d.fillStyle = '#181412';
      c2d.beginPath();
      c2d.ellipse(footX + d * 0.8 * s, footY + 0.5 * s, Math.max(1.6, 2.4 * s), Math.max(1.1, 1.6 * s), 0, 0, Math.PI * 2);
      c2d.fill();
    }
  };

  // Upgraded sculpted wildlife anatomy + 1:1 tactical blueprint X-ray (zero gore)
export const drawAnimal = (c2d,a, tacticalMode = false,swayT) => {
    const z = getAnimalZones(a);
    const { cx, cy, s, d, hopY } = z;
    const spec = a.spec;
    const isBoar = spec.bodyType === 'boar';
    const isWolf = spec.bodyType === 'wolf';
    const isMoose = spec.bodyType === 'moose';
    const groundY = a.y + (isBoar ? 25.5 : isWolf ? 27.5 : 29.5) * s;
    const moving = a.behavior === 'walk' || a.fleeing;
    const stride = moving ? Math.sin(a.walkT * 4.2) * (a.fleeing ? 8.5 : 5.2) : 0;
    const breathExpand = Math.sin(swayT * 1.9 + a.breathPhase) * 0.65 * s;
    const tailFlick = Math.sin(swayT * 4.5 + a.tailPhase) * (a.behavior === 'alert' ? 0.35 : 0.14);

    c2d.save();
    c2d.globalAlpha = a.alpha;

    // Ground contact shadow (shrinks softly during flee hop)
    const hopScale = Math.max(0.55, 1 + hopY / 65);
    c2d.fillStyle = `rgba(0,0,0,${0.36 * hopScale})`;
    c2d.beginPath();
    c2d.ellipse(cx, groundY, 31 * s * hopScale, 6.2 * s * hopScale, 0, 0, Math.PI * 2);
    c2d.fill();

    // Rear legs (darker for depth)
    const backLegCol = tacticalMode ? 'rgba(100,116,139,0.42)' : spec.furDark;
    drawLeg(c2d,cx - d * 17 * s, cy + 7 * s, -stride, s, d, backLegCol, a.fleeing, spec);
    drawLeg(c2d,cx + d * 13 * s, cy + 7 * s, stride, s, d, backLegCol, a.fleeing, spec);

    // Tail (species-specific: bushy wolf tail, curly boar tail, or pale cervid rump & tail)
    const rumpX = cx - d * 24 * s;
    if (spec.wolfTail) {
      c2d.save();
      c2d.translate(cx - d * 25 * s, cy - 1 * s);
      c2d.rotate(d * (0.48 + tailFlick * 0.7));
      c2d.fillStyle = tacticalMode ? 'rgba(148,163,184,0.45)' : spec.furDark;
      c2d.beginPath();
      c2d.moveTo(0, 0);
      c2d.quadraticCurveTo(-d * 9 * s, 9 * s, -d * 5 * s, 21 * s);
      c2d.quadraticCurveTo(d * 2 * s, 14 * s, d * 3 * s, 3 * s);
      c2d.closePath();
      c2d.fill();
      if (!tacticalMode) {
        c2d.fillStyle = spec.belly;
        c2d.beginPath();
        c2d.ellipse(-d * 4.5 * s, 18.5 * s, 2.2 * s, 3.4 * s, 0, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.restore();
    } else if (isBoar) {
      c2d.strokeStyle = tacticalMode ? 'rgba(148,163,184,0.45)' : spec.furDark;
      c2d.lineWidth = Math.max(1.4, 2.1 * s);
      c2d.lineCap = 'round';
      c2d.beginPath();
      c2d.moveTo(cx - d * 25 * s, cy - 2 * s);
      c2d.bezierCurveTo(cx - d * 32 * s, cy - 6 * s, cx - d * 33 * s, cy + 3 * s, cx - d * 28 * s, cy + 4 * s);
      c2d.stroke();
    } else {
      if (!tacticalMode) {
        c2d.fillStyle = spec.rump;
        c2d.beginPath();
        c2d.ellipse(rumpX, cy - 1 * s, 5.5 * s, 8 * s, d * 0.25, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.save();
      c2d.translate(cx - d * 27.5 * s, cy - 2 * s);
      c2d.rotate(d * (0.45 + tailFlick));
      c2d.fillStyle = tacticalMode ? 'rgba(148,163,184,0.35)' : spec.rump;
      c2d.beginPath();
      c2d.ellipse(0, 3 * s, 2.8 * s, 5.8 * s, 0, 0, Math.PI * 2);
      c2d.fill();
      c2d.restore();
    }

    // Rear antler/horn (depth layer)
    const drawAntler = (isFront) => {
      const ax = z.headPivotX - d * (isFront ? 0.5 : 3.5) * s;
      const ay = z.headPivotY - 5.5 * s;
      if (spec.antlers === 'royal') {
        c2d.strokeStyle = tacticalMode ? '#fde047' : (isFront ? '#efe2c6' : '#c7b290');
        c2d.lineWidth = Math.max(1.5, 2.3 * s);
        c2d.lineCap = 'round';
        c2d.beginPath();
        c2d.moveTo(ax, ay);
        c2d.quadraticCurveTo(ax - d * 8 * s, ay - 12 * s, ax - d * 4 * s, ay - 25 * s);
        c2d.moveTo(ax - d * 5 * s, ay - 9 * s);
        c2d.lineTo(ax + d * 4.5 * s, ay - 15 * s);
        c2d.moveTo(ax - d * 6 * s, ay - 16 * s);
        c2d.lineTo(ax + d * 2.5 * s, ay - 23 * s);
        c2d.moveTo(ax - d * 4 * s, ay - 21 * s);
        c2d.lineTo(ax - d * 10.5 * s, ay - 28 * s);
        c2d.stroke();
      } else if (spec.antlers === 'moose') {
        c2d.strokeStyle = tacticalMode ? '#fde047' : (isFront ? '#e5d4b6' : '#b8a17d');
        c2d.fillStyle = tacticalMode ? 'rgba(253,224,71,0.32)' : (isFront ? '#d9c39f' : '#ab9473');
        c2d.lineWidth = Math.max(1.8, 2.8 * s);
        c2d.beginPath();
        c2d.moveTo(ax, ay);
        c2d.lineTo(ax - d * 3 * s, ay - 9 * s);
        c2d.stroke();
        c2d.beginPath();
        c2d.ellipse(ax - d * 4 * s, ay - 15.5 * s, 11.2 * s, 7.0 * s, -d * 0.25, 0, Math.PI * 2);
        c2d.fill();
        // Palmate tines
        c2d.beginPath();
        for (let ti = -1; ti <= 1; ti++) {
          const tx = ax - d * (4 + ti * 4.5) * s;
          c2d.moveTo(tx, ay - 19 * s);
          c2d.lineTo(tx - d * 1.5 * s, ay - 24 * s);
        }
        c2d.stroke();
      } else if (spec.horns) {
        c2d.strokeStyle = tacticalMode ? '#fde047' : (isFront ? '#d6d3d1' : '#a8a29e');
        c2d.lineWidth = Math.max(2.0, 3.2 * s);
        c2d.lineCap = 'round';
        c2d.beginPath();
        if (d > 0) c2d.arc(ax - 8 * s, ay - 3 * s, 12.5 * s, -Math.PI * 0.62, Math.PI * 0.16);
        else c2d.arc(ax + 8 * s, ay - 3 * s, 12.5 * s, Math.PI * 0.84, Math.PI * 1.62);
        c2d.stroke();
      }
    };
    drawAntler(false);

    // Sculpted anatomical torso (species-shaped Bezier silhouette)
    c2d.fillStyle = tacticalMode ? 'rgba(15,23,42,0.78)' : spec.fur;
    c2d.strokeStyle = tacticalMode ? 'rgba(56,189,248,0.8)' : spec.furDark;
    c2d.lineWidth = tacticalMode ? 1.6 : 1.15;
    c2d.beginPath();
    if (isBoar) {
      // Stocky hunched boar body with tall shoulders & tapered hindquarters
      c2d.moveTo(cx - d * 26 * s, cy + 2 * s);
      c2d.bezierCurveTo(cx - d * 25 * s, cy - 13 * s, cx - d * 4 * s, cy - 16 * s, cx + d * 14 * s, cy - 15 * s);
      c2d.bezierCurveTo(cx + d * 27 * s, cy - 13 * s, cx + d * 29 * s, cy + 5 * s, cx + d * 18 * s, cy + 12 * s + breathExpand);
      c2d.bezierCurveTo(cx + d * 4 * s, cy + 15 * s + breathExpand, cx - d * 18 * s, cy + 14 * s, cx - d * 26 * s, cy + 2 * s);
    } else if (isWolf) {
      // Sleek predatory chest + tucked athletic waist
      c2d.moveTo(cx - d * 26 * s, cy - 2 * s);
      c2d.bezierCurveTo(cx - d * 18 * s, cy - 12 * s, cx + d * 4 * s, cy - 13 * s, cx + d * 20 * s, cy - 12 * s);
      c2d.bezierCurveTo(cx + d * 29 * s, cy - 9 * s, cx + d * 28 * s, cy + 7 * s, cx + d * 16 * s, cy + 11 * s + breathExpand);
      c2d.bezierCurveTo(cx + d * 2 * s, cy + 10 * s + breathExpand, cx - d * 12 * s, cy + 6 * s, cx - d * 26 * s, cy - 2 * s);
    } else {
      // Athletic cervid / ibex / moose torso (with moose shoulder hump)
      const humpY = isMoose ? -18.5 : -14.2;
      c2d.moveTo(cx - d * 28 * s, cy + 1 * s);
      c2d.bezierCurveTo(cx - d * 26 * s, cy - 13 * s, cx - d * 6 * s, cy - 12.5 * s, cx + d * 14 * s, cy + humpY * s);
      c2d.bezierCurveTo(cx + d * 28 * s, cy - 12 * s, cx + d * 30 * s, cy + 5 * s, cx + d * 18 * s, cy + 12 * s + breathExpand);
      c2d.bezierCurveTo(cx + d * 3 * s, cy + 14.5 * s + breathExpand, cx - d * 20 * s, cy + 13 * s, cx - d * 28 * s, cy + 1 * s);
    }
    c2d.closePath();
    c2d.fill();
    c2d.stroke();

    if (!tacticalMode) {
      // Sunlit dorsal fur highlight
      c2d.fillStyle = spec.furLight;
      c2d.beginPath();
      c2d.ellipse(cx + d * 2 * s, cy - (isBoar ? 8.5 : 7.5) * s, 20 * s, 4.4 * s, 0, 0, Math.PI * 2);
      c2d.fill();
      // Underbelly shading
      c2d.fillStyle = spec.belly;
      c2d.beginPath();
      c2d.ellipse(cx + d * (isWolf ? 4 : -1) * s, cy + (isWolf ? 5.5 : 6.8) * s, (isWolf ? 16 : 19.5) * s, 4.8 * s + breathExpand * 0.4, 0, 0, Math.PI * 2);
      c2d.fill();
      // Boar dorsal bristles ridge
      if (spec.bristles) {
        c2d.strokeStyle = spec.furDark;
        c2d.lineWidth = Math.max(1.4, 2.2 * s);
        c2d.beginPath();
        for (let bi = -12; bi <= 16; bi += 4.5) {
          const bx = cx + d * bi * s;
          c2d.moveTo(bx, cy - 13 * s);
          c2d.lineTo(bx - d * 2.2 * s, cy - 17.5 * s);
        }
        c2d.stroke();
      }
      // Muscular shoulder & haunch depth contour
      c2d.fillStyle = spec.furDark;
      c2d.globalAlpha = a.alpha * 0.2;
      c2d.beginPath();
      c2d.ellipse(cx + d * 16 * s, cy - 1.5 * s, 9.5 * s, 10.5 * s, d * 0.2, 0, Math.PI * 2);
      c2d.fill();
      c2d.beginPath();
      c2d.ellipse(cx - d * 17 * s, cy + 1 * s, 8.5 * s, 9.2 * s, -d * 0.18, 0, Math.PI * 2);
      c2d.fill();
      c2d.globalAlpha = a.alpha;
    }

    // Front legs
    const frontLegCol = tacticalMode ? 'rgba(148,163,184,0.6)' : (isMoose ? '#8e735c' : spec.fur);
    drawLeg(c2d,cx - d * 11 * s, cy + 7.5 * s, stride, s, d, frontLegCol, a.fleeing, spec);
    drawLeg(c2d,cx + d * 19 * s, cy + 7.5 * s, -stride, s, d, frontLegCol, a.fleeing, spec);

    // Tapered muscular neck (plus moose throat dewlap or wolf ruff)
    c2d.fillStyle = tacticalMode ? 'rgba(15,23,42,0.8)' : spec.fur;
    c2d.beginPath();
    c2d.moveTo(z.neckBaseX - d * 7.5 * s, z.neckBaseY + 7.5 * s);
    c2d.lineTo(z.neckBaseX + d * 8.5 * s, z.neckBaseY - 4.5 * s);
    c2d.lineTo(z.headPivotX + d * 4 * s, z.headPivotY - 3 * s);
    c2d.lineTo(z.headPivotX - d * 5.5 * s, z.headPivotY + 5.5 * s);
    c2d.closePath();
    c2d.fill();
    if (!tacticalMode) {
      c2d.fillStyle = spec.furDark;
      c2d.beginPath();
      c2d.moveTo(z.neckBaseX - d * 7.5 * s, z.neckBaseY + 7.5 * s);
      c2d.lineTo(z.neckBaseX - d * 2 * s, z.neckBaseY + 1 * s);
      c2d.lineTo(z.headPivotX - d * 2 * s, z.headPivotY + 3 * s);
      c2d.lineTo(z.headPivotX - d * 5.5 * s, z.headPivotY + 5.5 * s);
      c2d.closePath();
      c2d.fill();
      if (spec.dewlap) {
        c2d.fillStyle = spec.furDark;
        c2d.beginPath();
        c2d.ellipse(z.headPivotX - d * 1.5 * s, z.headPivotY + 8 * s, 3.0 * s, 5.2 * s, d * 0.2, 0, Math.PI * 2);
        c2d.fill();
      }
      if (isWolf) {
        c2d.fillStyle = spec.belly;
        c2d.beginPath();
        c2d.ellipse(z.neckBaseX + d * 4 * s, z.neckBaseY + 3 * s, 5.5 * s, 4.5 * s, 0, 0, Math.PI * 2);
        c2d.fill();
      }
    }

    // Front antler/horn
    drawAntler(true);

    // Sculpted Head + Species-specific Snout / Tusks / Ears
    c2d.save();
    c2d.translate(z.head.x, z.head.y);
    c2d.rotate(z.head.rot);
    c2d.fillStyle = tacticalMode ? 'rgba(15,23,42,0.88)' : spec.fur;
    c2d.strokeStyle = tacticalMode ? '#fde047' : spec.furDark;
    c2d.lineWidth = tacticalMode ? 1.5 : 1.05;
    c2d.beginPath();
    c2d.ellipse(0, 0, (isBoar ? 12.2 : 11.2) * s, (isBoar ? 8.2 : 7.2) * s, 0, 0, Math.PI * 2);
    c2d.fill();
    c2d.stroke();

    // Snout
    c2d.fillStyle = tacticalMode ? 'rgba(15,23,42,0.85)' : (isWolf ? spec.belly : spec.furLight);
    c2d.beginPath();
    if (isBoar) {
      c2d.ellipse(d * 9.5 * s, 2.2 * s, 6.2 * s, 4.1 * s, d * 0.12, 0, Math.PI * 2);
    } else if (isWolf) {
      c2d.ellipse(d * 9.2 * s, 1.5 * s, 6.4 * s, 3.4 * s, 0, 0, Math.PI * 2);
    } else {
      c2d.ellipse(d * 8.5 * s, 1.4 * s, 5.4 * s, 3.8 * s, 0, 0, Math.PI * 2);
    }
    c2d.fill();

    if (!tacticalMode) {
      // Nose
      c2d.fillStyle = '#181412';
      c2d.beginPath();
      c2d.ellipse(d * (isBoar ? 14.5 : 13.0) * s, (isBoar ? 2.1 : 1.0) * s, (isBoar ? 2.4 : 2.1) * s, (isBoar ? 2.6 : 1.6) * s, 0, 0, Math.PI * 2);
      c2d.fill();
      // Curved ivory boar tusks
      if (spec.tusks) {
        c2d.strokeStyle = '#f8f5e6';
        c2d.lineWidth = Math.max(1.5, 2.2 * s);
        c2d.lineCap = 'round';
        c2d.beginPath();
        c2d.moveTo(d * 9.5 * s, 4.2 * s);
        c2d.quadraticCurveTo(d * 13.5 * s, 3.8 * s, d * 12.5 * s, -1.2 * s);
        c2d.stroke();
      }
      // Ibex chin beard
      if (spec.beard) {
        c2d.fillStyle = spec.furDark;
        c2d.beginPath();
        c2d.moveTo(d * 6 * s, 4.5 * s);
        c2d.lineTo(d * 8.5 * s, 10.5 * s);
        c2d.lineTo(d * 4 * s, 6.2 * s);
        c2d.closePath();
        c2d.fill();
      }
      // Eye + bright catchlight (amber wolf eye vs dark wildlife eye)
      c2d.fillStyle = isWolf ? '#eab308' : '#0f172a';
      c2d.beginPath();
      c2d.arc(d * 2.8 * s, -1.6 * s, 1.9 * s, 0, Math.PI * 2);
      c2d.fill();
      if (isWolf) {
        c2d.fillStyle = '#0f172a';
        c2d.beginPath();
        c2d.arc(d * 3.0 * s, -1.6 * s, 0.9 * s, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.fillStyle = '#ffffff';
      c2d.beginPath();
      c2d.arc(d * 3.3 * s, -2.1 * s, 0.65 * s, 0, Math.PI * 2);
      c2d.fill();
    }
    // Animated twitching ear (pointed upright for wolf, oval for others)
    c2d.save();
    c2d.translate(-d * 5.8 * s, -4.8 * s);
    c2d.rotate(-d * (isWolf ? 0.15 : 0.45) + Math.sin(a.earTwitch * 22) * (a.earTwitch > 0 ? 0.35 : 0));
    c2d.fillStyle = tacticalMode ? 'rgba(56,189,248,0.65)' : spec.furDark;
    c2d.beginPath();
    if (isWolf) {
      c2d.moveTo(-2.8 * s, 1 * s);
      c2d.lineTo(0, -8.5 * s);
      c2d.lineTo(3.0 * s, 1 * s);
      c2d.closePath();
    } else {
      c2d.ellipse(0, -3 * s, 2.6 * s, 5.4 * s, 0, 0, Math.PI * 2);
    }
    c2d.fill();
    c2d.restore();
    c2d.restore();

    // 1:1 Tactical X-Ray Blueprint overlay during slow-mo impact (zero gore!)
    if (tacticalMode) {
      c2d.save();
      const zone=(e,fill,stroke)=>{
        c2d.save();c2d.translate(e.x,e.y);c2d.rotate(e.rot||0);
        c2d.fillStyle=fill;c2d.strokeStyle=stroke;c2d.lineWidth=.85;
        c2d.beginPath();c2d.ellipse(0,0,e.rx,e.ry,0,0,Math.PI*2);c2d.fill();c2d.stroke();c2d.restore();
      };
      const q=shapeZones(z,a,swayT),poly=(pts,fill,stroke)=>{c2d.beginPath();c2d.moveTo(...pts[0]);for(const p of pts.slice(1))c2d.lineTo(...p);c2d.closePath();c2d.fillStyle=fill;c2d.strokeStyle=stroke;c2d.lineWidth=.85;c2d.fill();c2d.stroke();};
      c2d.strokeStyle='#fb7185aa';c2d.lineCap='round';
      for(const leg of z.legs){c2d.lineWidth=leg.r*2;c2d.beginPath();c2d.moveTo(leg.hx,leg.hy);c2d.lineTo(leg.kx,leg.ky);c2d.lineTo(leg.fx,leg.fy);c2d.stroke();}
      poly(q.body,'#f43f5e66','#fb7185');poly(q.neck,'#f43f5e66','#fb7185');
      for(const e of q.red)zone(e,'#f43f5e66','#fb7185');
      poly(q.innerBody,'#eab308e0','#fde047');poly(q.innerNeck,'#eab308e0','#fde047');
      for(const e of q.yellow)zone(e,'#eab308e0','#fde047');
      for(const e of q.green)zone(e,'#22c55ef2','#b7f7d1');
      c2d.restore();
    }

    c2d.restore();
  };

