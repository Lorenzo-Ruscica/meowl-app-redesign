import { playTone } from '../game-kit/audio.js';
import { randInt } from '../game-kit/engine.js';

const ITALIAN_WORDS_5 = [
  'AMORE','CUORE','NOTTE','VENTO','FIORE','PIZZA','PASTA','CAFFE','LIBRO','SOGNO',
  'TEMPO','MONDO','GIOCO','AMICO','GATTO','MONTE','BOSCO','FIUME','PIANO','FORTE',
  'CALMA','MENTE','RITMO','FESTA','PONTE','TORRE','CIELO','TERRA','FUOCO','ACQUA',
  'PERLA','CORSA','PASSO','SFIDA','SCALA','PORTA','VERDE','ROSSO','PIENO','NUOVO',
  'DOLCE','CALDO','TRENO','AEREO','BARCA','ISOLA','LUNGO','CARTA','TORTA','SONNO',
  'SUONO','PRATO','LEGNO','FERRO','BASSO','LARGO','LENTO','BUONO','BRAVO','SERIO',
  'SALTO','BALLO','CANTO','PALLA','PAUSA','PENNA','PESCE','PIEDE','PIUMA','POLSO',
  'PRIMO','PUNTO','QUOTA','RADIO','RAGNO','REGNO','RESTO','RUOTA','SASSO','SCENA',
  'SCUDO','SEGNO','SENSO','SERPE','SPADA','SPESA','SPINA','SPORT','STILE','TANGO',
  'TAPPO','TASTO','TENDA','TESTA','TETTO','TIGRE','TOCCO','TONNO','TRAMA','TRONO',
  'TUFFO','TUONO','TURNO','UMANO','UMORE','UNICO','VALLE','VASCA','VESTE','VETRO',
  'VIGNA','VILLA','VIOLA','VISTA','VOLPE','VOLTO','ZAINO','ZEBRA','ZUCCA','ZUPPA'
];

let italianDictSet = null;
let italianDictPromise = null;

function ensureItalianDictionary() {
  if (italianDictSet) return Promise.resolve(italianDictSet);
  if (!italianDictPromise) {
    italianDictPromise = fetch('./words-it-5.txt?v=2')
      .then((r) => (r.ok ? r.text() : ''))
      .then((txt) => {
        const set = new Set(ITALIAN_WORDS_5);
        txt.split(/\r?\n/).forEach((w) => {
          const clean = w.trim().toUpperCase();
          if (clean.length === 5) set.add(clean);
        });
        italianDictSet = set;
        return set;
      })
      .catch(() => {
        italianDictSet = new Set(ITALIAN_WORDS_5);
        return italianDictSet;
      });
  }
  return italianDictPromise;
}

function getDailyWord() {
  const days = Math.floor(Date.now() / 86400000);
  return ITALIAN_WORDS_5[days % ITALIAN_WORDS_5.length];
}

export function mountWordle(stage, ctx) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const customWord = (ctx.config?.customWord || '').trim().toUpperCase();
  const useCustom = customWord.length === 5 && /^[A-Z]{5}$/.test(customWord) && (!ctx.config?.customDate || ctx.config.customDate === todayIso);
  const dailySecret = useCustom ? customWord : getDailyWord();
  const todayKey = 'meowl_wordle_' + todayIso + '_' + dailySecret;

  let dailySaved = null;
  try {
    const parsed = JSON.parse(localStorage.getItem(todayKey) || 'null');
    if (parsed && Array.isArray(parsed.guesses)) dailySaved = parsed;
  } catch {}
  const dailyCompleted = Boolean(dailySaved?.finished);

  let mode = null; // 'daily' | 'infinite'
  let secret = dailySecret;
  let guesses = [];
  let current = '';
  let finished = false;
  let won = false;
  let infStreak = 0;
  const usedInfiniteWords = new Set();

  stage.innerHTML = `
    <div id="wd-mode-picker" class="tn-diff-picker">
      <span class="tn-diff-kicker">PAROLA DEL GIORNO</span>
      <strong class="tn-diff-heading">Scegli la modalità</strong>
      <div class="tn-diff-grid">
        <button type="button" class="tn-diff-card is-easy ${dailyCompleted ? 'is-locked' : ''}" data-wd-mode="daily" ${dailyCompleted ? 'disabled aria-disabled="true"' : ''}>
          <span class="tn-diff-icon" aria-hidden="true">${dailyCompleted ? '✓' : '📅'}</span>
          <span class="tn-diff-name">Parola del giorno</span>
          <span class="tn-diff-mult">${dailyCompleted ? 'Già fatta' : 'Classifica'}</span>
          <span class="tn-diff-desc">${dailyCompleted ? 'Completata oggi · Torna domani' : '1 parola al giorno uguale per tutti'}</span>
        </button>
        <button type="button" class="tn-diff-card is-hard" data-wd-mode="infinite">
          <span class="tn-diff-icon" aria-hidden="true">∞</span>
          <span class="tn-diff-name">Parola Infinite</span>
          <span class="tn-diff-mult">Infinita</span>
          <span class="tn-diff-desc">Parole sempre diverse all’infinito</span>
        </button>
      </div>
    </div>
    <div id="wd-play-wrap" class="hidden" style="width:100%;">
      <div class="gm-topbar">
        <span id="wd-mode-lbl">Parola del giorno</span>
        <span id="wd-status" class="gm-pill">6 tentativi</span>
        <span id="wd-right-stat">Record: <strong id="wd-best">${ctx.bestScore || 0}</strong></span>
      </div>
      <div id="wd-grid" class="wd-grid"></div>
      <form id="wd-native-form" class="wd-native-form" novalidate>
        <input id="wd-native-input" class="wd-native-input" type="text" inputmode="text" enterkeyhint="send" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" maxlength="5" placeholder="Tocca per usare la tastiera del dispositivo…" aria-label="Inserisci parola di 5 lettere" />
      </form>
      <div id="wd-kb" class="wd-kb"></div>
      <button id="wd-share" class="btn btn-success btn-full hidden" style="margin-top:8px;">Condividi risultato nella Chat degli Amici</button>
      <button id="wd-next-inf" class="btn btn-primary btn-full hidden" style="margin-top:8px;">Prossima parola →</button>
    </div>
  `;

  const pickerEl = stage.querySelector('#wd-mode-picker');
  const playWrap = stage.querySelector('#wd-play-wrap');
  const modeLblEl = stage.querySelector('#wd-mode-lbl');
  const rightStatEl = stage.querySelector('#wd-right-stat');
  const gridEl = stage.querySelector('#wd-grid');
  const nativeForm = stage.querySelector('#wd-native-form');
  const nativeInput = stage.querySelector('#wd-native-input');
  const kbEl = stage.querySelector('#wd-kb');
  const statusEl = stage.querySelector('#wd-status');
  const shareBtn = stage.querySelector('#wd-share');
  const nextInfBtn = stage.querySelector('#wd-next-inf');

  ensureItalianDictionary();
  let invalidMsgTimer = null;

  const pickNextInfiniteWord = () => {
    if (usedInfiniteWords.size >= ITALIAN_WORDS_5.length - 1) usedInfiniteWords.clear();
    let candidate = ITALIAN_WORDS_5[randInt(0, ITALIAN_WORDS_5.length - 1)];
    for (let tries = 0; tries < 24; tries++) {
      if (!usedInfiniteWords.has(candidate) && candidate !== dailySecret) break;
      candidate = ITALIAN_WORDS_5[randInt(0, ITALIAN_WORDS_5.length - 1)];
    }
    usedInfiniteWords.add(candidate);
    return candidate;
  };

  const evalGuess = (word) => {
    const res = Array(5).fill('absent');
    const rem = secret.split('');
    for (let i = 0; i < 5; i++) {
      if (word[i] === secret[i]) { res[i] = 'correct'; rem[i] = null; }
    }
    for (let i = 0; i < 5; i++) {
      if (res[i] === 'correct') continue;
      const idx = rem.indexOf(word[i]);
      if (idx !== -1) { res[i] = 'present'; rem[idx] = null; }
    }
    return res;
  };

  const render = (animateRow = -1) => {
    const keyStates = {};
    let html = '';
    for (let r = 0; r < 6; r++) {
      const g = guesses[r];
      const evals = g ? evalGuess(g) : null;
      if (g && evals) {
        g.split('').forEach((ch, idx) => {
          const st = evals[idx];
          if (st === 'correct' || (st === 'present' && keyStates[ch] !== 'correct') || !keyStates[ch]) {
            keyStates[ch] = st;
          }
        });
      }
      for (let c = 0; c < 5; c++) {
        const ch = g ? g[c] : (r === guesses.length ? (current[c] || '') : '');
        const shouldFlip = evals && r === animateRow;
        const cls = evals ? `${evals[c]}${shouldFlip ? ' wd-flip' : ''}` : (ch ? 'filled' : '');
        const delayStyle = shouldFlip ? `style="animation-delay:${c * 75}ms"` : '';
        html += `<div class="wd-cell ${cls}" data-wr="${r}" data-wc="${c}" ${delayStyle}>${ch}</div>`;
      }
    }
    gridEl.innerHTML = html;

    const rows = ['QWERTYUIOP', 'ASDFGHJKL', '⏎ZXCVBNM⌫'];
    kbEl.innerHTML = rows.map((row) => `
      <div class="wd-kb-row">
        ${row.split('').map((k) => {
          const cls = keyStates[k] || '';
          const wide = (k === '⏎' || k === '⌫') ? 'wide' : '';
          return `<button type="button" class="wd-key ${cls} ${wide}" data-k="${k}">${k}</button>`;
        }).join('')}
      </div>
    `).join('');

    if (finished) {
      statusEl.textContent = won ? `Indovinata in ${guesses.length}/6!` : `Era: ${secret}`;
      if (nativeInput) { nativeInput.value = ''; nativeInput.disabled = true; nativeInput.blur(); }
      if (mode === 'daily') {
        shareBtn.classList.remove('hidden');
        nextInfBtn.classList.add('hidden');
      } else {
        shareBtn.classList.add('hidden');
        nextInfBtn.classList.remove('hidden');
      }
    } else {
      statusEl.textContent = `${6 - guesses.length} rimasti`;
      if (nativeInput) { nativeInput.disabled = false; nativeInput.value = current; }
      shareBtn.classList.add('hidden');
      nextInfBtn.classList.add('hidden');
    }
  };

  const startDaily = () => {
    mode = 'daily';
    secret = dailySecret;
    guesses = dailySaved ? [...dailySaved.guesses] : [];
    finished = Boolean(dailySaved?.finished);
    won = Boolean(dailySaved?.won);
    current = '';
    modeLblEl.textContent = 'Parola del giorno';
    rightStatEl.innerHTML = `Record: <strong id="wd-best">${ctx.bestScore || 0}</strong>`;
    pickerEl.classList.add('hidden');
    playWrap.classList.remove('hidden');
    render();
  };

  const startInfiniteWord = () => {
    mode = 'infinite';
    secret = pickNextInfiniteWord();
    guesses = [];
    current = '';
    finished = false;
    won = false;
    modeLblEl.textContent = 'Parola Infinite';
    rightStatEl.innerHTML = `Serie: <strong id="wd-inf-streak">${infStreak}</strong>`;
    pickerEl.classList.add('hidden');
    playWrap.classList.remove('hidden');
    render();
  };

  pickerEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-wd-mode]');
    if (!btn || btn.disabled) return;
    if (btn.dataset.wdMode === 'daily') startDaily();
    else startInfiniteWord();
  });

  nextInfBtn.addEventListener('click', () => {
    if (mode === 'infinite') startInfiniteWord();
  });

  const updateActiveRow = () => {
    const r = guesses.length;
    for (let c = 0; c < 5; c++) {
      const cell = gridEl.querySelector(`[data-wr="${r}"][data-wc="${c}"]`);
      if (!cell) continue;
      const ch = current[c] || '';
      cell.textContent = ch;
      cell.classList.toggle('filled', Boolean(ch));
    }
  };

  const submit = async () => {
    if (!mode || finished || current.length < 5) return;
    const dict = italianDictSet || await ensureItalianDictionary();
    if (current !== secret && !dict.has(current)) {
      playTone(170, 0.12, 'triangle', 0.06);
      const r = guesses.length;
      for (let c = 0; c < 5; c++) {
        const cell = gridEl.querySelector(`[data-wr="${r}"][data-wc="${c}"]`);
        if (!cell) continue;
        cell.classList.remove('wd-invalid-shake');
        void cell.offsetWidth;
        cell.classList.add('wd-invalid-shake');
      }
      statusEl.textContent = 'Parola non valida!';
      statusEl.classList.add('wd-pill-err');
      clearTimeout(invalidMsgTimer);
      invalidMsgTimer = setTimeout(() => {
        statusEl.classList.remove('wd-pill-err');
        if (!finished) statusEl.textContent = `${6 - guesses.length} rimasti`;
      }, 1400);
      return;
    }
    guesses.push(current);
    const submittedRow = guesses.length - 1;
    if (current === secret) {
      finished = true; won = true;
      playTone(760, 0.16, 'triangle', 0.08);
      if (mode === 'daily') {
        const pts = (7 - guesses.length) * 100;
        ctx.onScore(pts);
        ctx.onGameComplete?.();
        const bestEl = stage.querySelector('#wd-best');
        if (bestEl && pts > Number(bestEl.textContent)) bestEl.textContent = pts;
      } else {
        infStreak += 1;
        const stEl = stage.querySelector('#wd-inf-streak');
        if (stEl) stEl.textContent = String(infStreak);
      }
    } else if (guesses.length >= 6) {
      finished = true; won = false;
      playTone(190, 0.22, 'sawtooth', 0.06);
      if (mode === 'daily') {
        ctx.onGameComplete?.();
      } else {
        infStreak = 0;
        const stEl = stage.querySelector('#wd-inf-streak');
        if (stEl) stEl.textContent = '0';
      }
    } else {
      playTone(460, 0.06, 'sine', 0.05);
    }
    current = '';
    if (mode === 'daily') {
      try { localStorage.setItem(todayKey, JSON.stringify({ guesses, finished, won })); } catch {}
    }
    render(submittedRow);
  };

  const pressKey = (k) => {
    if (!mode) return;
    if (finished) {
      if (mode === 'infinite' && (k === '⏎' || k === 'Enter')) startInfiniteWord();
      return;
    }
    if (k === '⌫' || k === 'Backspace') {
      if (current.length > 0) {
        current = current.slice(0, -1);
        if (nativeInput) nativeInput.value = current;
        updateActiveRow();
      }
      return;
    }
    if (k === '⏎' || k === 'Enter') { submit(); return; }
    if (/^[A-Z]$/.test(k) && current.length < 5) {
      current += k;
      if (nativeInput) nativeInput.value = current;
      playTone(540, 0.03, 'sine', 0.03);
      updateActiveRow();
    }
  };

  gridEl.addEventListener('click', () => {
    if (mode && !finished && nativeInput) nativeInput.focus();
  });
  nativeInput?.addEventListener('input', () => {
    if (!mode || finished) return;
    const cleaned = (nativeInput.value || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    if (nativeInput.value !== cleaned) nativeInput.value = cleaned;
    current = cleaned;
    updateActiveRow();
  });
  nativeForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!mode) return;
    if (finished && mode === 'infinite') { startInfiniteWord(); return; }
    submit();
  });

  kbEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-k]');
    if (btn) pressKey(btn.dataset.k);
  });
  const onKey = (e) => {
    if (!stage.isConnected || !mode) return;
    if (e.target === nativeInput) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (finished && mode === 'infinite') startInfiniteWord();
        else submit();
      }
      return;
    }
    if (e.key === 'Backspace' || e.key === 'Enter') pressKey(e.key);
    else if (/^[a-zA-Z]$/.test(e.key)) pressKey(e.key.toUpperCase());
  };
  window.addEventListener('keydown', onKey);

  shareBtn.addEventListener('click', () => {
    const codeMap = { correct: 'G', present: 'Y', absent: 'B' };
    const boardRows = guesses.map((g) => evalGuess(g).map((s) => codeMap[s]).join('')).join(',');
    const pts = won ? (7 - guesses.length) * 100 : 0;
    const scoreTag = won ? `${guesses.length}/6` : 'X/6';
    const summary = `[[SCORE|wordle|${scoreTag}|${pts} pt|${boardRows}]]`;
    ctx.onShareToChat?.(summary);
    shareBtn.disabled = true;
    shareBtn.textContent = 'Condiviso in Chat!';
  });

  return () => {
    clearTimeout(invalidMsgTimer);
    window.removeEventListener('keydown', onKey);
  };
}
