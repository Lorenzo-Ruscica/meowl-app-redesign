import { playTone, playChord } from '../game-kit/audio.js';
import { randFloat, randInt } from '../game-kit/engine.js';

export function mount2048(stage, ctx) {
  let grid = Array.from({ length: 4 }, () => Array(4).fill(0));
  let score = 0;

  stage.innerHTML = `
    <div class="gm-topbar">
      <span>Punti: <strong id="g2-score">0</strong></span>
      <button id="g2-reset" class="btn btn-ghost btn-xs">Ricomincia</button>
      <span>Record: <strong id="g2-best">${ctx.bestScore || 0}</strong></span>
    </div>
    <div id="g2-board" class="g2-board"></div>
    <p class="gm-hint">Fai swipe sul tabellone (o usa le frecce da PC)</p>
  `;

  const boardEl = stage.querySelector('#g2-board');
  const scoreEl = stage.querySelector('#g2-score');
  const bestEl = stage.querySelector('#g2-best');

  let lastSpawnKey = '';
  let mergedKeys = new Set();

  const spawn = () => {
    const empty = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!grid[r][c]) empty.push([r, c]);
    if (!empty.length) return;
    const [r, c] = empty[randInt(0, empty.length - 1)];
    grid[r][c] = randFloat() < 0.9 ? 2 : 4;
    lastSpawnKey = `${r},${c}`;
  };

  const slideLine = (line) => {
    const nz = line.filter(Boolean);
    const out = [];
    const mergedIndices = [];
    for (let i = 0; i < nz.length; i++) {
      if (nz[i] === nz[i + 1]) {
        const merged = nz[i] * 2;
        mergedIndices.push(out.length);
        out.push(merged);
        score += merged;
        i++;
      } else {
        out.push(nz[i]);
      }
    }
    while (out.length < 4) out.push(0);
    return { out, mergedIndices };
  };

  const canMove = () => {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (!grid[r][c]) return true;
        if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
        if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      }
    }
    return false;
  };

  const render = () => {
    scoreEl.textContent = score;
    if (score > Number(bestEl.textContent)) bestEl.textContent = score;
    let html = '';
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const v = grid[r][c];
        const key = `${r},${c}`;
        const anim = mergedKeys.has(key) ? 'g2-merge-pop' : (key === lastSpawnKey ? 'g2-spawn-pop' : '');
        html += `<div class="g2-tile g2-v-${Math.min(v, 2048)} ${anim}">${v || ''}</div>`;
      }
    }
    boardEl.innerHTML = html;
  };

  const move = (dir) => {
    const before = JSON.stringify(grid);
    mergedKeys = new Set();
    let mergeCount = 0;

    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < 4; r++) {
        let row = [...grid[r]];
        if (dir === 'right') row.reverse();
        const { out, mergedIndices } = slideLine(row);
        mergedIndices.forEach((idx) => {
          const col = dir === 'right' ? 3 - idx : idx;
          mergedKeys.add(`${r},${col}`);
          mergeCount += 1;
        });
        if (dir === 'right') out.reverse();
        grid[r] = out;
      }
    } else {
      for (let c = 0; c < 4; c++) {
        let col = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
        if (dir === 'down') col.reverse();
        const { out, mergedIndices } = slideLine(col);
        mergedIndices.forEach((idx) => {
          const row = dir === 'down' ? 3 - idx : idx;
          mergedKeys.add(`${row},${c}`);
          mergeCount += 1;
        });
        if (dir === 'down') out.reverse();
        for (let r = 0; r < 4; r++) grid[r][c] = out[r];
      }
    }

    if (JSON.stringify(grid) !== before) {
      spawn();
      if (mergeCount > 0) playChord([523, 659 + Math.min(300, mergeCount * 60)], 0.14, 0.05);
      else playTone(380, 0.06, 'sine', 0.045);
      boardEl.classList.remove('nudge-left', 'nudge-right', 'nudge-up', 'nudge-down');
      void boardEl.offsetWidth;
      boardEl.classList.add(`nudge-${dir}`);
      render();
      ctx.onScore(score);
      if (!canMove()) {
        playChord([320, 260, 200], 0.2, 0.05);
        stage.querySelector('.gm-hint').classList.add('gm-result');
        stage.querySelector('.gm-hint').textContent = `Partita finita! Punteggio: ${score} pt`;
        ctx.onGameComplete?.();
      }
    }
  };

  let sx = 0, sy = 0, dragging = false;
  const onPointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    sx = e.clientX;
    sy = e.clientY;
    e.preventDefault();
  };
  const onPointerUp = (e) => {
    if (!dragging || !stage.isConnected) return;
    dragging = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  };
  const onPointerCancel = () => { dragging = false; };
  const onKey = (e) => {
    if (!stage.isConnected) return;
    const map = {
      ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
      a: 'left', A: 'left', d: 'right', D: 'right', w: 'up', W: 'up', s: 'down', S: 'down'
    };
    if (map[e.key]) { e.preventDefault(); move(map[e.key]); }
  };

  boardEl.style.cursor = 'grab';
  boardEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('keydown', onKey);
  stage.querySelector('#g2-reset').addEventListener('click', () => {
    grid = Array.from({ length: 4 }, () => Array(4).fill(0));
    score = 0;
    stage.querySelector('.gm-hint').classList.remove('gm-result');
    stage.querySelector('.gm-hint').textContent = 'Fai swipe col dito o col mouse (oppure frecce / WASD)';
    spawn(); spawn(); render();
  });

  if (ctx.initialSavedState?.grid && Array.isArray(ctx.initialSavedState.grid) && ctx.initialSavedState.grid.length === 4) {
    grid = ctx.initialSavedState.grid.map((row) => row.slice(0, 4));
    score = Math.max(0, Number(ctx.initialSavedState.score) || 0);
    if (score > 0) ctx.onScore?.(score);
  } else {
    spawn(); spawn();
  }
  ctx.registerSerializer?.(() => ({ grid, score }));
  render();
  return () => {
    boardEl.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    window.removeEventListener('keydown', onKey);
  };
}
