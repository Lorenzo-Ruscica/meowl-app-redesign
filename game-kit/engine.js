// Fair crypto-backed uniform random helper
export function randFloat() {
  if (window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] / 4294967296;
  }
  return Math.random();
}
export function randInt(min, maxInclusive) {
  return min + Math.floor(randFloat() * (maxInclusive - min + 1));
}

let gameRunGuard = () => true;
export function setGameRunGuard(fn) { gameRunGuard = typeof fn==='function'?fn:()=>true; }

// 120fps delta-time loop helper (auto-freezes when hostEl is detached or paused)
export function create120Loop(stepFn, hostEl = null) {
  let rafId = null;
  let lastTs = 0;
  let stopped = false;
  const MIN_MS = 1000 / 120;

  const frame = (ts) => {
    if (stopped) return;
    if (!gameRunGuard() || (hostEl && (hostEl.dataset.paused === '1' || !hostEl.isConnected))) {
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
      return;
    }
    if (!lastTs) lastTs = ts;
    const elapsed = ts - lastTs;
    if (elapsed >= MIN_MS - 0.5) {
      const dt = Math.min(elapsed, 45) / 1000;
      lastTs = ts;
      stepFn(dt, ts);
    }
    rafId = requestAnimationFrame(frame);
  };
  rafId = requestAnimationFrame(frame);
  return () => {
    stopped = true;
    if (rafId) cancelAnimationFrame(rafId);
  };
}
