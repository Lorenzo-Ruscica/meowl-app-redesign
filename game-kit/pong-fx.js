// Cosmetic effects use their own deterministic sequence, never gameplay RNG.
const clamp = (n) => Math.max(0, Math.min(1, n));
const easeOut = (n) => 1 - (1 - clamp(n)) ** 3;
const fract = (n) => n - Math.floor(n);
const noise = (i) => fract(Math.sin(i * 127.1 + 31.7) * 43758.5453);

export function createPongFx(g, w, h) {
  const bg = g.createLinearGradient(0, 0, w * .5, h);
  bg.addColorStop(0, '#070c21');
  bg.addColorStop(.52, '#101e37');
  bg.addColorStop(1, '#08121f');
  const nebula = (x, y, radius, color) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    return grad;
  };
  const haze = [
    nebula(w * .18, h * .22, w * .65, 'rgba(70,78,174,.21)'),
    nebula(w * .92, h * .68, w * .70, 'rgba(24,128,157,.15)'),
    nebula(w * .51, h * .44, w * .53, 'rgba(64,211,218,.23)'),
  ];
  const stars = Array.from({ length: 68 }, (_, i) => ({
    x: noise(i * 5 + 1) * w, y: noise(i * 5 + 2) * h,
    size: .45 + noise(i * 5 + 3) * .85,
    layer: .25 + noise(i * 5 + 4), phase: i * 1.91,
  }));
  const meteors = Array.from({ length: 24 }, (_, i) => ({
    x: noise(i * 7 + 7) * (w + 190) - 100,
    delay: noise(i * 7 + 8) * 1.15,
    speed: 175 + noise(i * 7 + 9) * 250,
    length: 16 + noise(i * 7 + 10) * 39,
  }));
  let time = 0;
  const reduced = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    globalThis.document?.body?.classList.contains('pref-reduce-game-fx'));

  function background(dt, elapsed = -1, fade = 0, tier = 0) {
    const quiet = reduced();
    if (!quiet) time += dt;
    g.save();
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = haze[0]; g.fillRect(0, 0, w, h);
    g.fillStyle = haze[1]; g.fillRect(0, 0, w, h);
    for (const s of stars) {
      const x = (s.x + time * s.layer * 2.8) % w;
      const y = (s.y + time * s.layer * 4.1) % h;
      g.globalAlpha = .12 + s.layer * .24 + (quiet ? 0 : .09 * Math.sin(time * 1.8 + s.phase));
      g.fillStyle = s.layer > .85 ? '#b1e6ff' : '#9badd4';
      g.beginPath(); g.arc(x, y, s.size, 0, Math.PI * 2); g.fill();
    }
    if (elapsed >= 0) {
      g.globalAlpha = fade * .65;
      g.fillStyle = haze[2]; g.fillRect(0,0,w,h);
      if (!quiet) for (const m of meteors) {
        const age = elapsed - m.delay;
        if (age < 0 || age > 1.14) continue;
        const alpha = clamp(age * 8) * clamp((1.14 - age) * 3) * fade;
        const x = m.x + m.speed * age * .43;
        const y = -40 + m.speed * age;
        const tailX = x - m.length * .43, tailY = y - m.length;
        const trail = g.createLinearGradient(tailX, tailY, x, y);
        trail.addColorStop(0, 'rgba(150,225,255,0)');
        trail.addColorStop(.8, tier ? '#ffc886' : '#80e9eb');
        trail.addColorStop(1, '#fff');
        g.globalAlpha = alpha * .85;
        g.strokeStyle = trail; g.lineWidth = 1.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(tailX,tailY); g.lineTo(x,y); g.stroke();
        g.fillStyle='#f3ffff';g.beginPath();g.arc(x,y,1.3,0,Math.PI*2);g.fill();
      }
    }
    g.restore();
  }

  function allClear(info, elapsed, remaining) {
    const quiet = reduced();
    const fade = clamp(remaining / .38);
    const enter = quiet ? 1 : easeOut(elapsed / .35);
    const title = 'ALL CLEAR';
    const accent = info.tier ? '#ffdb91' : '#91fff0';
    const cy = h * .46;
    g.save();
    // Diffuse contrast only: no rectangular notification or full-screen flash.
    g.globalAlpha = fade * enter * .65;
    const halo = g.createRadialGradient(w/2,cy,12,w/2,cy,w*.51);
    halo.addColorStop(0,'rgba(4,10,26,.89)');
    halo.addColorStop(.66,'rgba(4,10,26,.52)');
    halo.addColorStop(1,'rgba(4,10,26,0)');
    g.fillStyle=halo;g.fillRect(0,0,w,h);
    if (!quiet) {
      // Expanding thin orbit and short directional glints, following the text reveal.
      const orbit = easeOut(elapsed / .86);
      g.globalAlpha = fade * (1-orbit) * .7;
      g.strokeStyle=accent;g.lineWidth=1.2;
      g.beginPath();g.ellipse(w/2,cy,42+orbit*133,18+orbit*72,-.18,.15,Math.PI*1.72);g.stroke();
      for (let i=0;i<12;i++) {
        const a=i/12*Math.PI*2, r=32+orbit*127;
        g.globalAlpha=fade*(1-orbit)*.8;
        g.beginPath();g.moveTo(w/2+Math.cos(a)*r,cy+Math.sin(a)*r*.59);
        g.lineTo(w/2+Math.cos(a)*(r+9),cy+Math.sin(a)*(r+9)*.59);g.stroke();
      }
    }
    g.textBaseline='middle';g.textAlign='center';
    g.globalAlpha=fade*enter;
    g.translate(w/2,cy+(quiet?0:(1-enter)*12));
    const scale=quiet?1:1+.055*Math.sin(clamp(elapsed/.55)*Math.PI);
    g.scale(scale,scale);
    g.font='900 35px "Space Grotesk",sans-serif';
    const titleGrad=g.createLinearGradient(0,-29,0,9);
    titleGrad.addColorStop(0,'#ffffff');titleGrad.addColorStop(.72,accent);titleGrad.addColorStop(1,info.tier?'#eaa557':'#43b9cf');
    g.strokeStyle='#071120';g.lineWidth=3.5;g.strokeText(title,0,-13);
    g.fillStyle=titleGrad;g.fillText(title,0,-13);
    // Single luminous underline sweeps outwards, never enclosing the text.
    const line=quiet?1:easeOut((elapsed-.08)/.38);
    const beam=g.createLinearGradient(-110,0,110,0);
    beam.addColorStop(0,'rgba(120,225,240,0)');beam.addColorStop(.5,accent);beam.addColorStop(1,'rgba(120,225,240,0)');
    g.strokeStyle=beam;g.lineWidth=1.5;g.beginPath();g.moveTo(-110*line,11);g.lineTo(110*line,11);g.stroke();
    g.globalAlpha=fade*(quiet?1:easeOut((elapsed-.12)/.3));
    g.fillStyle=accent;g.font='800 24px "JetBrains Mono",monospace';
    g.fillText('+'+info.bonus.toLocaleString('it-IT'),0,33);
    g.fillStyle='#c2d5e6';g.font='600 10px Inter,sans-serif';
    g.fillText('BONUS BASE  ·  ONDATA '+info.wave,0,54);
    g.restore();
  }
  return { background, allClear };
}
