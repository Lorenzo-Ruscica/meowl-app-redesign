const PU_STYLES = {
  rocket: { bg:'#7c2d12', ring:'#fdba74', halo:'#fb923c', fg:'#fff7ed' },
  shield: { bg: '#0284c7', ring: '#bae6fd', halo: '#38bdf8', fg: '#f0f9ff' },
  magnet: { bg: '#7e22ce', ring: '#e9d5ff', halo: '#c084fc', fg: '#f8fafc' },
  bolt:   { bg: '#ca8a04', ring: '#fef08a', halo: '#facc15', fg: '#fefce8' },
  clock:  { bg: '#7e22ce', ring: '#e9d5ff', halo: '#c084fc', fg: '#f8fafc' },
  star:   { bg: '#ca8a04', ring: '#fef08a', halo: '#facc15', fg: '#fef9c3' },
  bomb:   { bg: '#dc2626', ring: '#fecaca', halo: '#f97316', fg: '#0f172a' },
  wipe:   { bg: '#e2e8f0', ring: '#ffffff', halo: '#bae6fd', fg: '#0f172a' },
  aim:    { bg: '#ca8a04', ring: '#fef08a', halo: '#eab308', fg: '#fefce8' },
  splash: { bg: '#7e22ce', ring: '#e9d5ff', halo: '#a855f7', fg: '#faf5ff' }
};

export function drawPowerupBadge(c2d, kind, x, y, r, opts = {}) {
  const st = PU_STYLES[kind] || PU_STYLES.star;
  const s = r * 0.56;
  c2d.save();
  c2d.translate(x, y);

  // Soft translucent outer halo (zero shadowBlur!)
  if (opts.halo !== false) {
    c2d.globalAlpha = 0.25;
    c2d.fillStyle = st.halo;
    c2d.beginPath(); c2d.arc(0, 0, r + 4.5, 0, Math.PI * 2); c2d.fill();
    c2d.globalAlpha = 1;
  }

  // Glossy circular badge
  c2d.fillStyle = opts.bg || st.bg;
  c2d.strokeStyle = opts.ring || st.ring;
  c2d.lineWidth = opts.lineWidth || 2;
  c2d.beginPath(); c2d.arc(0, 0, r, 0, Math.PI * 2); c2d.fill(); c2d.stroke();

  // Top-left specular glass sheen
  c2d.strokeStyle = 'rgba(255,255,255,0.34)';
  c2d.lineWidth = Math.max(1.2, r * 0.12);
  c2d.lineCap = 'round';
  c2d.beginPath(); c2d.arc(0, 0, r - Math.max(2, r * 0.18), -Math.PI * 0.88, -Math.PI * 0.52); c2d.stroke();

  // Crisp vector icon inside (matching app UI Lucide style)
  c2d.fillStyle = opts.fg || st.fg;
  c2d.strokeStyle = opts.fg || st.fg;
  c2d.lineJoin = 'round';
  c2d.lineCap = 'round';

  if(kind==='rocket'){
    c2d.beginPath();c2d.moveTo(0,-s*1.35);c2d.quadraticCurveTo(s*1.05,-s*.45,s*.55,s*.62);c2d.lineTo(-s*.55,s*.62);c2d.quadraticCurveTo(-s*1.05,-s*.45,0,-s*1.35);c2d.fill();
    c2d.fillStyle='#fb923c';c2d.beginPath();c2d.moveTo(-s*.38,s*.78);c2d.lineTo(0,s*1.42);c2d.lineTo(s*.38,s*.78);c2d.fill();
    c2d.fillStyle='#38bdf8';c2d.beginPath();c2d.arc(0,-s*.35,s*.28,0,Math.PI*2);c2d.fill();
  } else if (kind === 'shield') {
    c2d.lineWidth = Math.max(1.5, s * 0.22);
    c2d.beginPath();
    c2d.moveTo(0, -s * 1.05);
    c2d.lineTo(s * 0.88, -s * 0.66);
    c2d.lineTo(s * 0.82, s * 0.12);
    c2d.quadraticCurveTo(s * 0.62, s * 0.78, 0, s * 1.08);
    c2d.quadraticCurveTo(-s * 0.62, s * 0.78, -s * 0.82, s * 0.12);
    c2d.lineTo(-s * 0.88, -s * 0.66);
    c2d.closePath();
    c2d.fill();
    // Subtle inner vertical sheen split
    c2d.fillStyle = 'rgba(2,132,199,0.28)';
    c2d.beginPath();
    c2d.moveTo(0, -s * 0.92);
    c2d.lineTo(s * 0.72, -s * 0.58);
    c2d.lineTo(s * 0.68, s * 0.1);
    c2d.quadraticCurveTo(s * 0.5, s * 0.65, 0, s * 0.92);
    c2d.closePath();
    c2d.fill();
  } else if (kind === 'magnet') {
    c2d.lineWidth = Math.max(2.6, s * 0.42);
    c2d.beginPath();
    c2d.arc(0, s * 0.08, s * 0.66, 0, Math.PI, false);
    c2d.stroke();
    c2d.beginPath();
    c2d.moveTo(-s * 0.66, s * 0.08); c2d.lineTo(-s * 0.66, -s * 0.62);
    c2d.moveTo(s * 0.66, s * 0.08); c2d.lineTo(s * 0.66, -s * 0.62);
    c2d.stroke();
    // Silver pole tips
    c2d.strokeStyle = '#94a3b8';
    c2d.beginPath();
    c2d.moveTo(-s * 0.66, -s * 0.45); c2d.lineTo(-s * 0.66, -s * 0.76);
    c2d.moveTo(s * 0.66, -s * 0.45); c2d.lineTo(s * 0.66, -s * 0.76);
    c2d.stroke();
  } else if (kind === 'bolt') {
    c2d.beginPath();
    c2d.moveTo(s * 0.16, -s * 1.05);
    c2d.lineTo(-s * 0.62, s * 0.1);
    c2d.lineTo(s * 0.02, s * 0.1);
    c2d.lineTo(-s * 0.16, s * 1.05);
    c2d.lineTo(s * 0.62, -s * 0.12);
    c2d.lineTo(-s * 0.02, -s * 0.12);
    c2d.closePath();
    c2d.fill();
  } else if (kind === 'clock') {
    c2d.lineWidth = Math.max(1.5, s * 0.22);
    c2d.beginPath(); c2d.arc(0, s * 0.1, s * 0.78, 0, Math.PI * 2); c2d.stroke();
    // Top crown button
    c2d.beginPath();
    c2d.moveTo(-s * 0.26, -s * 0.92); c2d.lineTo(s * 0.26, -s * 0.92);
    c2d.moveTo(0, -s * 0.92); c2d.lineTo(0, -s * 0.68);
    c2d.stroke();
    // Hands
    c2d.beginPath();
    c2d.moveTo(0, s * 0.1); c2d.lineTo(0, -s * 0.34);
    c2d.moveTo(0, s * 0.1); c2d.lineTo(s * 0.38, s * 0.26);
    c2d.stroke();
  } else if (kind === 'star') {
    c2d.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? s * 1.06 : s * 0.46;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) c2d.moveTo(px, py);
      else c2d.lineTo(px, py);
    }
    c2d.closePath();
    c2d.fill();
  } else if (kind === 'bomb') {
    c2d.beginPath(); c2d.arc(-s * 0.06, s * 0.2, s * 0.66, 0, Math.PI * 2); c2d.fill();
    c2d.fillRect(-s * 0.28, -s * 0.56, s * 0.44, s * 0.26);
    c2d.strokeStyle = '#fde047';
    c2d.lineWidth = Math.max(1.5, s * 0.2);
    c2d.beginPath();
    c2d.moveTo(0, -s * 0.54);
    c2d.quadraticCurveTo(s * 0.35, -s * 0.98, s * 0.72, -s * 0.74);
    c2d.stroke();
    c2d.fillStyle = '#fef08a';
    c2d.beginPath(); c2d.arc(s * 0.72, -s * 0.74, s * 0.24, 0, Math.PI * 2); c2d.fill();
  } else if (kind === 'wipe') {
    c2d.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? s * 1.12 : s * 0.32;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) c2d.moveTo(px, py);
      else c2d.lineTo(px, py);
    }
    c2d.closePath();
    c2d.fill();
  } else if (kind === 'aim') {
    c2d.lineWidth = Math.max(1.5, s * 0.2);
    c2d.beginPath(); c2d.arc(0, 0, s * 0.64, 0, Math.PI * 2); c2d.stroke();
    c2d.beginPath();
    c2d.moveTo(-s * 0.98, 0); c2d.lineTo(-s * 0.42, 0);
    c2d.moveTo(s * 0.42, 0); c2d.lineTo(s * 0.98, 0);
    c2d.moveTo(0, -s * 0.98); c2d.lineTo(0, -s * 0.42);
    c2d.moveTo(0, s * 0.42); c2d.lineTo(0, s * 0.98);
    c2d.stroke();
    c2d.beginPath(); c2d.arc(0, 0, s * 0.2, 0, Math.PI * 2); c2d.fill();
  } else if (kind === 'splash') {
    c2d.lineWidth = Math.max(1.4, s * 0.19);
    c2d.beginPath(); c2d.arc(0, 0, s * 0.84, 0, Math.PI * 2); c2d.stroke();
    c2d.beginPath(); c2d.arc(0, 0, s * 0.46, 0, Math.PI * 2); c2d.stroke();
    c2d.beginPath(); c2d.arc(0, 0, s * 0.19, 0, Math.PI * 2); c2d.fill();
  }

  c2d.restore();
}

export function getHiDpi2d(canvas, opts) {
  const logicalW = canvas.width;
  const logicalH = canvas.height;
  const saver = globalThis.document?.body?.classList.contains('perf-battery-saver');
  // Supersample all Canvas games within a bounded backing-store budget.
  // Never change the logical dimensions or game physics; battery saver remains 2×.
  const nativeDpr = globalThis.window?.devicePixelRatio || 1;
  const dpr = saver ? 2 : Math.min(4.5, Math.max(3.5, nativeDpr * 1.33), Math.sqrt(3200000 / (logicalW * logicalH)));
  canvas.width = Math.round(logicalW * dpr);
  canvas.height = Math.round(logicalH * dpr);
  const pixelW = canvas.width, pixelH = canvas.height;
  Object.defineProperty(canvas, 'width', { get: () => logicalW, configurable: true });
  Object.defineProperty(canvas, 'height', { get: () => logicalH, configurable: true });
  const c2d = canvas.getContext('2d', opts);
  c2d.scale(pixelW / logicalW, pixelH / logicalH);
  c2d.imageSmoothingEnabled = true;
  try { c2d.imageSmoothingQuality = 'high'; } catch {}
  return c2d;
}

export function getCanvasPoint(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  // Account for contain letterboxing on short/mobile landscape screens.
  const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height) || 1;
  const width = canvas.width * scale, height = canvas.height * scale;
  return {
    x: (e.clientX - rect.left - (rect.width - width) / 2) / scale,
    y: (e.clientY - rect.top - (rect.height - height) / 2) / scale
  };
}

// Compact single score notification, used only by the arcade games which opt in.
export function drawArcadePopup(c, popup, width=340) {
  const life=Math.max(0,popup.life), total=popup.total||1, t=Math.min(1,life/total);
  if(!life)return;
  const title=popup.label||'', text=String(popup.text||''), big=popup.big||false;
  c.save();
  c.translate(Math.max(60,Math.min(width-60,popup.x||width/2)),Math.max(58,popup.y||105));
  const size=big?20:16, scale=.82+.18*Math.min(1,(1-t)*13)+.10*Math.sin(Math.min(1,(1-t)*7)*Math.PI);
  c.scale(scale,scale);c.globalAlpha=Math.max(0,Math.min(1,life*4,(1-t)*12+.12));
  c.textAlign='center';c.textBaseline='middle';c.shadowColor='#030712';c.shadowBlur=4;
  if(title){c.font='900 9px Inter,sans-serif';c.fillStyle=popup.col||'#bae6fd';c.fillText(title,0,-10);}
  c.font='900 '+size+'px "Space Grotesk",sans-serif';const tw=c.measureText(text).width;if(tw>width-32)c.font='900 '+Math.max(11,Math.floor(size*(width-32)/tw))+'px "Space Grotesk",sans-serif';c.fillStyle=popup.col||'#7dd3fc';
  c.strokeStyle='#060b17';c.lineWidth=2.5;c.strokeText(text,0,title?6:0);c.fillText(text,0,title?6:0);c.restore();
}


// Keep exact score text for existing numeric comparisons, persistence and access.
// Only the CSS-rendered value changes; never feed abbreviated strings into game logic.
export function compactScore(value) {
  const raw=String(value).trim();
  if(!/^\d+(?:\.\d+)?$/.test(raw))return raw;
  const n=Number(raw);
  if(!Number.isFinite(n)||n<10000)return raw;
  const units=['','K','M','B','T','Q'];
  let i=Math.min(units.length-1,Math.floor(Math.log10(n)/3));
  let shown=Math.floor(n/1000**i*10)/10;
  return String(shown).replace('.',',')+units[i];
}

export function bindCompactGameHud(stage) {
  // Observe only small HUD trees, not the canvas, board or animated game elements.
  const roots=Array.from(stage.querySelectorAll('.gm-topbar,.bb-score-line'));
  const update=()=>{
    for(const root of roots)for(const el of root.querySelectorAll('strong')){
      const raw=String(el.textContent).trim(), compact=compactScore(raw);
      if(compact!==raw){if(el.dataset.compactScore!==compact)el.dataset.compactScore=compact;if(el.getAttribute('title')!==raw)el.setAttribute('title',raw);}
      else if(el.dataset.compactScore!==undefined){delete el.dataset.compactScore;el.removeAttribute('title');}
    }
  };
  update();
  if(typeof MutationObserver!=='function'||!roots.length)return ()=>{};
  const observer=new MutationObserver(update);
  for(const root of roots)observer.observe(root,{childList:true,characterData:true,subtree:true});
  return ()=>observer.disconnect();
}
