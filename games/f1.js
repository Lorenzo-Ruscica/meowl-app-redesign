import { playTone } from '../game-kit/audio.js';
import { randFloat } from '../game-kit/engine.js';

export function mountF1Reflex(stage, ctx) {
  let phase = 'idle'; // 'idle' | 'lights' | 'armed' | 'go' | 'false' | 'done'
  let timers = [];
  let goTs = 0;
  let attempts = [];
  let runBestMs = null;
  let bestMs = ctx.bestScore > 0 ? ctx.bestScore : null;

  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Tentativo: <strong id="f1-round">0 / 5</strong></span>
      <span class="gm-pill">Partenza Casuale</span>
      <span>Record: <strong id="f1-best">${bestMs ? bestMs + ' ms' : '—'}</strong></span>
    </div>
    <div class="f1-gantry" id="f1-gantry">
      ${[0,1,2,3,4].map((i) => `<div class="f1-col" data-col="${i}"><span class="f1-lamp"></span><span class="f1-lamp"></span></div>`).join('')}
    </div>
    <button id="f1-pad" type="button" class="f1-pad">
      <strong id="f1-main">Tocca per iniziare</strong>
      <span id="f1-sub">Aspetta che si spengano tutte le luci rosse!</span>
    </button>
    <div id="f1-history" class="f1-history"></div>
  `;

  const pad = stage.querySelector('#f1-pad');
  const mainTxt = stage.querySelector('#f1-main');
  const subTxt = stage.querySelector('#f1-sub');
  const roundEl = stage.querySelector('#f1-round');
  const bestEl = stage.querySelector('#f1-best');
  const histEl = stage.querySelector('#f1-history');

  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const setLitCols = (count) => {
    stage.querySelectorAll('.f1-col').forEach((col, i) => col.classList.toggle('lit', i < count));
  };

  const startSequence = () => {
    clearTimers();
    if (attempts.length >= 5) {
      attempts = [];
      histEl.innerHTML = '';
    }
    phase = 'lights';
    pad.className = 'f1-pad waiting';
    mainTxt.textContent = 'ATTENDI...';
    subTxt.textContent = 'Non toccare prima dello spegnimento!';
    setLitCols(0);

    // Light up 5 columns one by one (every ~650ms), then RANDOM unpredictable delay 1300-4800ms!
    for (let i = 1; i <= 5; i++) {
      timers.push(setTimeout(() => {
        setLitCols(i);
        playTone(320, 0.08, 'square', 0.04);
      }, i * 620));
    }

    const delayMode = ctx.config?.delayMode || 'normal';
    const minWait = delayMode === 'fast' ? 800 : delayMode === 'long' ? 2000 : 1300;
    const spanWait = delayMode === 'fast' ? 1800 : delayMode === 'long' ? 4000 : 3500;
    const randomDelay = 5 * 620 + minWait + Math.floor(randFloat() * spanWait);
    timers.push(setTimeout(() => {
      setLitCols(0);
      phase = 'go';
      goTs = performance.now();
      pad.className = 'f1-pad go';
      mainTxt.textContent = 'VIA! TOCCA ORA!';
      subTxt.textContent = 'LUCI SPENTE!';
      playTone(880, 0.12, 'triangle', 0.08);
    }, randomDelay));
  };

  const onTap = (e) => {
    e.preventDefault();
    if (phase === 'idle' || phase === 'false' || phase === 'done') {
      startSequence();
      return;
    }
    if (phase === 'lights') {
      clearTimers();
      setLitCols(0);
      phase = 'false';
      pad.className = 'f1-pad false-start';
      mainTxt.textContent = 'FALSA PARTENZA!';
      subTxt.textContent = 'Troppo presto! Tocca per riprovare questo giro.';
      playTone(150, 0.25, 'sawtooth', 0.07);
      return;
    }
    if (phase === 'go') {
      const ms = Math.max(80, Math.round(performance.now() - goTs));
      attempts.push(ms);
      phase = 'done';
      pad.className = 'f1-pad';
      roundEl.textContent = `${attempts.length} / 5`;

      if (!runBestMs || ms < runBestMs) {
        runBestMs = ms;
        ctx.onScore(runBestMs);
      }
      if (!bestMs || ms < bestMs) {
        bestMs = ms;
        bestEl.textContent = `${bestMs} ms`;
      }

      histEl.innerHTML = attempts.map((v, idx) => `<span class="f1-chip">#${idx + 1}: ${v} ms</span>`).join('');

      if (attempts.length === 5) {
        const avg = Math.round(attempts.reduce((a, b) => a + b, 0) / 5);
        mainTxt.textContent = `${ms} ms · Media: ${avg} ms`;
        subTxt.textContent = 'Serie completata! Tocca per una nuova serie da 5.';
        ctx.onSecondaryScore?.('f1_avg', avg);
        ctx.onGameComplete?.();
      } else {
        mainTxt.textContent = `${ms} ms`;
        subTxt.textContent = 'Ottimo! Tocca per il prossimo semaforo.';
      }
      playTone(680, 0.09, 'sine', 0.07);
    }
  };

  pad.addEventListener('pointerdown', onTap);
  return () => {
    clearTimers();
    pad.removeEventListener('pointerdown', onTap);
  };
}
