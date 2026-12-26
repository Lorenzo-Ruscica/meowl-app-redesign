import { playTone } from '../game-kit/audio.js';
import { randInt } from '../game-kit/engine.js';

export function mountSimon(stage, ctx) {
  const freqs = [330, 440, 554, 659];
  let seq = [];
  let userStep = 0;
  let accepting = false;
  let timers = [];

  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Livello: <strong id="sm-lvl">0</strong></span>
      <span id="sm-status" class="gm-pill">Pronto</span>
      <span>Record: <strong id="sm-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div class="sm-grid" id="sm-grid">
      <button type="button" class="sm-pad sm-0" data-pad="0"></button>
      <button type="button" class="sm-pad sm-1" data-pad="1"></button>
      <button type="button" class="sm-pad sm-2" data-pad="2"></button>
      <button type="button" class="sm-pad sm-3" data-pad="3"></button>
    </div>
    <button id="sm-start" class="btn btn-primary btn-full" style="margin-top:12px;">Inizia partita</button>
  `;

  const gridEl = stage.querySelector('#sm-grid');
  const lvlEl = stage.querySelector('#sm-lvl');
  const statusEl = stage.querySelector('#sm-status');
  const bestEl = stage.querySelector('#sm-best');
  const startBtn = stage.querySelector('#sm-start');

  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

  const flashPad = (idx, dur = 320) => {
    const el = gridEl.querySelector(`[data-pad="${idx}"]`);
    if (!el) return;
    el.classList.add('lit');
    playTone(freqs[idx], dur / 1000, 'sine', 0.08);
    timers.push(setTimeout(() => el.classList.remove('lit'), dur));
  };

  const nextRound = () => {
    accepting = false;
    seq.push(randInt(0, 3));
    userStep = 0;
    lvlEl.textContent = seq.length;
    statusEl.textContent = 'Guarda…';
    const stepMs = Math.max(290, 560 - seq.length * 16);

    seq.forEach((padIdx, i) => {
      timers.push(setTimeout(() => flashPad(padIdx, Math.round(stepMs * 0.62)), 450 + i * stepMs));
    });
    timers.push(setTimeout(() => {
      accepting = true;
      statusEl.textContent = 'Tocca tu!';
    }, 450 + seq.length * stepMs));
  };

  gridEl.addEventListener('pointerdown', (e) => {
    const pad = e.target.closest('[data-pad]');
    if (!pad || !accepting) return;
    const idx = Number(pad.dataset.pad);
    flashPad(idx, 200);

    if (idx !== seq[userStep]) {
      accepting = false;
      const achieved = Math.max(0, seq.length - 1);
      statusEl.textContent = `Errore! Livello ${achieved}`;
      playTone(155, 0.28, 'sawtooth', 0.07);
      ctx.onScore(achieved);
      ctx.onGameComplete?.();
      if (achieved > Number(bestEl.textContent)) bestEl.textContent = achieved;
      startBtn.classList.remove('hidden');
      startBtn.textContent = 'Riprova';
      return;
    }

    userStep += 1;
    if (userStep === seq.length) {
      accepting = false;
      statusEl.textContent = 'Esatto!';
      if (seq.length > Number(bestEl.textContent)) {
        bestEl.textContent = seq.length;
        ctx.onScore(seq.length);
      }
      timers.push(setTimeout(nextRound, 650));
    }
  });

  startBtn.addEventListener('click', () => {
    clearTimers();
    seq = [];
    startBtn.classList.add('hidden');
    nextRound();
  });

  return () => { clearTimers(); };
}
