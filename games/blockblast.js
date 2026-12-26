import { playTone, playChord } from '../game-kit/audio.js';
import { randFloat, randInt } from '../game-kit/engine.js';

const BB_SHAPES = [
  { cells: [[0,0]], color: '#38bdf8' },
  { cells: [[0,0],[0,1]], color: '#4ade80' },
  { cells: [[0,0],[1,0]], color: '#4ade80' },
  { cells: [[0,0],[0,1],[0,2]], color: '#a78bfa' },
  { cells: [[0,0],[1,0],[2,0]], color: '#a78bfa' },
  { cells: [[0,0],[0,1],[1,0],[1,1]], color: '#facc15' },
  { cells: [[0,0],[1,0],[1,1]], color: '#fb923c' },
  { cells: [[0,1],[1,0],[1,1]], color: '#fb923c' },
  { cells: [[0,0],[0,1],[1,0]], color: '#fb7185' },
  { cells: [[0,0],[0,1],[1,1]], color: '#fb7185' },
  { cells: [[0,0],[0,1],[0,2],[0,3]], color: '#38bdf8' },
  { cells: [[0,0],[1,0],[2,0],[3,0]], color: '#38bdf8' },
  { cells: [[0,0],[0,1],[0,2],[1,1]], color: '#f472b6' },
  { cells: [[0,1],[1,0],[1,1],[1,2]], color: '#f472b6' },
  { cells: [[0,0],[1,0],[2,0],[1,1]], color: '#f472b6' },
  { cells: [[0,0],[1,0],[2,0],[2,1]], color: '#22d3ee' },
  { cells: [[0,1],[1,1],[2,0],[2,1]], color: '#22d3ee' },
  { cells: [[0,0],[0,1],[1,1],[1,2]], color: '#facc15' },
  { cells: [[0,1],[0,2],[1,0],[1,1]], color: '#4ade80' },
  { cells: [[0,1],[1,0],[1,1],[2,0]], color: '#38bdf8' },
  { cells: [[0,0],[1,0],[1,1],[2,1]], color: '#fb7185' },
  { cells: [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]], color: '#c084fc' },
  { cells: [[0,0],[0,1],[1,0],[1,1],[2,0],[2,1]], color: '#c084fc' }
];

export function mountBlockBlast(stage, ctx) {
  let grid = Array.from({ length: 8 }, () => Array(8).fill(null));
  let score = 0;
  let combo = 0;
  const maxComboMoves = Math.max(2, Math.min(5, Number(ctx.config?.comboMoves) || 3));
  let comboMovesLeft = 0; // Authentic Block Blast combo timer (default 3 moves)
  let lastComboSpeechTs = 0;
  let speechHideTimer = null;
  let tray = [];
  let justDealt = false;
  let gameOver = false;
  let dragging = null;

  // Relaxing pentatonic marimba/kalimba sound palette (respects global mute via playTone/playChord)
  const BB_SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
  const playBbPick = () => playTone(392, 0.045, 'sine', 0.032);
  const playBbPlace = () => {
    playTone(261.6, 0.07, 'sine', 0.052);
    setTimeout(() => playTone(523.25, 0.045, 'sine', 0.022), 18);
  };
  const playBbThumb = () => {
    playTone(659.25, 0.11, 'sine', 0.042);
    setTimeout(() => playTone(880, 0.15, 'sine', 0.04), 55);
  };
  const playBbClear = (cleared, comboVal) => {
    const startIdx = Math.min(3, Math.max(0, comboVal - 1));
    const count = Math.min(5, 2 + cleared);
    for (let i = 0; i < count; i++) {
      const freq = BB_SCALE[(startIdx + i) % BB_SCALE.length];
      setTimeout(() => playTone(freq, 0.18, 'sine', 0.048), i * 42);
    }
  };
  const playBbDeal = () => {
    [329.6, 392, 440].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.055, 'sine', 0.022), i * 35);
    });
  };
  const playBbCancel = () => playTone(196, 0.05, 'sine', 0.03);
  const playBbOver = () => {
    [392, 329.6, 261.6].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.24, 'sine', 0.045), i * 110);
    });
  };

  stage.innerHTML = `
    <div class="bb-hud-row">
      <div class="bb-avatar-cluster">
        <div id="bb-avatar-wrap" class="bb-avatar-wrap pulse-calm">
          <img src="${ctx.avatarImg}" alt="${ctx.avatarName}" class="bb-avatar-img" />
          <span id="bb-combo-badge" class="bb-combo-badge hidden">×1</span>
        </div>
        <div class="bb-hud-meta">
          <div class="bb-score-line">
            <span>Punti <strong id="bb-score">0</strong></span>
            <span>·</span>
            <span>Record <strong id="bb-best">${ctx.bestScore || 0}</strong></span>
          </div>
          <div id="bb-moves-dots" class="bb-moves-dots" title="Mosse rimaste per la combo">
            <span class="bb-mdot"></span><span class="bb-mdot"></span><span class="bb-mdot"></span>
            <span id="bb-combo-label" class="bb-combo-label">Nessuna combo</span>
          </div>
        </div>
      </div>
    </div>
    <div id="bb-speech" class="bb-speech hidden"></div>
    <div class="bb-stage-wrap" id="bb-stage-wrap">
      <div id="bb-board" class="bb-board"></div>
    </div>
    <p class="gm-hint" id="bb-hint">Trascina un blocco sulla griglia 8×8 · Hai 3 mosse per mantenere la combo!</p>
    <div id="bb-tray" class="bb-tray"></div>
    <button id="bb-restart" class="btn btn-primary btn-full hidden" style="margin-top:10px;">Nuova partita</button>
  `;

  const wrapEl = stage.querySelector('#bb-stage-wrap');
  const boardEl = stage.querySelector('#bb-board');
  const trayEl = stage.querySelector('#bb-tray');
  const scoreEl = stage.querySelector('#bb-score');
  const bestEl = stage.querySelector('#bb-best');
  const avatarWrap = stage.querySelector('#bb-avatar-wrap');
  const comboBadge = stage.querySelector('#bb-combo-badge');
  const comboLabel = stage.querySelector('#bb-combo-label');
  const moveDots = stage.querySelectorAll('.bb-mdot');
  const speechEl = stage.querySelector('#bb-speech');
  const hintEl = stage.querySelector('#bb-hint');
  const restartBtn = stage.querySelector('#bb-restart');

  const showAvatarSpeech = (text, isUrgent = false) => {
    if (!text) return;
    clearTimeout(speechHideTimer);
    speechEl.textContent = text;
    speechEl.classList.remove('hidden', 'urgent', 'quote-swap');
    if (isUrgent) speechEl.classList.add('urgent');
    void speechEl.offsetWidth;
    speechEl.classList.add('quote-swap');
    speechHideTimer = setTimeout(() => {
      speechEl.classList.add('hidden');
    }, isUrgent ? 3800 : 3200);
  };

  const updateComboHud = () => {
    avatarWrap.classList.remove('pulse-calm', 'pulse-warn', 'pulse-urgent');
    if (combo <= 0) {
      avatarWrap.classList.add('pulse-calm');
      comboBadge.classList.add('hidden');
      comboLabel.textContent = 'Pronto';
      moveDots.forEach((d) => d.classList.remove('on', 'warn', 'urgent'));
      return;
    }

    comboBadge.classList.remove('hidden');
    comboBadge.textContent = `×${combo}`;

    if (comboMovesLeft >= 3) {
      avatarWrap.classList.add('pulse-calm');
      comboLabel.textContent = `Combo ×${combo} · 3 mosse`;
    } else if (comboMovesLeft === 2) {
      avatarWrap.classList.add('pulse-warn');
      comboLabel.textContent = `Combo ×${combo} · 2 mosse`;
    } else {
      avatarWrap.classList.add('pulse-urgent');
      comboLabel.textContent = `Combo ×${combo} · 1 MOSSA!`;
    }

    moveDots.forEach((d, idx) => {
      const active = idx < comboMovesLeft;
      d.classList.toggle('on', active);
      d.classList.toggle('warn', active && comboMovesLeft === 2);
      d.classList.toggle('urgent', active && comboMovesLeft === 1);
    });
  };

  const cloneGrid = (g) => g.map((row) => row.slice());

  const canPlaceOn = (g, shape, r0, c0) => {
    for (const [dr, dc] of shape.cells) {
      const r = r0 + dr, c = c0 + dc;
      if (r < 0 || r >= 8 || c < 0 || c >= 8 || g[r][c]) return false;
    }
    return true;
  };

  const canPlace = (shape, r0, c0) => canPlaceOn(grid, shape, r0, c0);

  const listPlacements = (g, shape) => {
    const out = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (canPlaceOn(g, shape, r, c)) out.push([r, c]);
      }
    }
    return out;
  };

  const hasAnyMoveOn = (g, piece) => {
    if (!piece) return false;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (canPlaceOn(g, piece, r, c)) return true;
      }
    }
    return false;
  };

  const hasAnyMove = (piece) => hasAnyMoveOn(grid, piece);

  const placeAndClearOn = (g, shape, r0, c0) => {
    const next = cloneGrid(g);
    for (const [dr, dc] of shape.cells) next[r0 + dr][c0 + dc] = shape.color;
    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < 8; r++) if (next[r].every(Boolean)) fullRows.push(r);
    for (let c = 0; c < 8; c++) if (next.every((row) => row[c])) fullCols.push(c);
    fullRows.forEach((r) => { for (let c = 0; c < 8; c++) next[r][c] = null; });
    fullCols.forEach((c) => { for (let r = 0; r < 8; r++) next[r][c] = null; });
    return { nextGrid: next, cleared: fullRows.length + fullCols.length };
  };

  const computeSnugRatio = (g, shape, r0, c0) => {
    const own = new Set(shape.cells.map(([dr, dc]) => `${r0 + dr},${c0 + dc}`));
    let exposed = 0;
    let touching = 0;
    for (const [dr, dc] of shape.cells) {
      const r = r0 + dr, c = c0 + dc;
      for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
        if (own.has(`${nr},${nc}`)) continue;
        exposed += 1;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8 || g[nr][nc]) touching += 1;
      }
    }
    return exposed > 0 ? touching / exposed : 0;
  };

  const gridOccupancy = (g) => {
    let filled = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) if (g[r][c]) filled += 1;
    }
    return filled / 64;
  };

  // Precomputed bitmasks for ultra-fast (< 0.5ms) solvable tray generation on mobile
  const BB_BITS = BB_SHAPES.map((s) => {
    const h = Math.max(...s.cells.map(([r]) => r)) + 1;
    const w = Math.max(...s.cells.map(([, c]) => c)) + 1;
    const rowMasks = new Uint8Array(h);
    for (const [dr, dc] of s.cells) rowMasks[dr] |= (1 << dc);
    return { shape: s, h, w, rowMasks };
  });
  const gridToBits = (g) => {
    const b = new Uint8Array(8);
    for (let r = 0; r < 8; r++) {
      let m = 0;
      for (let c = 0; c < 8; c++) if (g[r][c]) m |= (1 << c);
      b[r] = m;
    }
    return b;
  };
  const canPlaceBits = (bits, sh, r0, c0) => {
    if (r0 < 0 || c0 < 0 || r0 + sh.h > 8 || c0 + sh.w > 8) return false;
    for (let dr = 0; dr < sh.h; dr++) {
      if (bits[r0 + dr] & (sh.rowMasks[dr] << c0)) return false;
    }
    return true;
  };
  const placeAndClearBits = (bits, sh, r0, c0) => {
    const next = new Uint8Array(bits);
    for (let dr = 0; dr < sh.h; dr++) next[r0 + dr] |= (sh.rowMasks[dr] << c0);
    let fullRowCount = 0;
    let colAnd = 255;
    for (let r = 0; r < 8; r++) {
      if (next[r] === 255) fullRowCount += 1;
      colAnd &= next[r];
    }
    let cleared = fullRowCount;
    if (fullRowCount > 0 || colAnd !== 0) {
      let colMask = colAnd;
      while (colMask) { cleared += 1; colMask &= colMask - 1; }
      const keepMask = (~colAnd) & 255;
      for (let r = 0; r < 8; r++) {
        next[r] = next[r] === 255 ? 0 : (next[r] & keepMask);
      }
    }
    return { next, cleared };
  };
  const listPlacementsBits = (bits, sh) => {
    const out = [];
    const maxR = 8 - sh.h;
    const maxC = 8 - sh.w;
    for (let r = 0; r <= maxR; r++) {
      for (let c = 0; c <= maxC; c++) {
        if (canPlaceBits(bits, sh, r, c)) out.push([r, c]);
      }
    }
    return out;
  };

  // Constructive guaranteed-solvable 3-piece tray dealer (bitmask fast path!)
  const buildSolvableTray = (baseGrid) => {
    const baseBits = gridToBits(baseGrid);
    const occ = gridOccupancy(baseGrid);

    for (let attempt = 0; attempt < 8; attempt++) {
      let simBits = new Uint8Array(baseBits);
      const picked = [];
      let ok = true;

      for (let slot = 0; slot < 3; slot++) {
        const order = BB_BITS.map((_, i) => i).sort(() => randFloat() - 0.5);
        const candidates = [];

        for (let k = 0; k < order.length; k++) {
          const sh = BB_BITS[order[k]];
          if (picked.length === 2 && picked[0] === sh.shape && picked[1] === sh.shape) continue;
          const placements = listPlacementsBits(simBits, sh);
          if (placements.length === 0) continue;

          if (occ > 0.4) {
            const sampleCount = Math.min(6, placements.length);
            let bestNext = null;
            let bestScore = -1;
            for (let s = 0; s < sampleCount; s++) {
              const pl = placements[Math.floor(randFloat() * placements.length)];
              const res = placeAndClearBits(simBits, sh, pl[0], pl[1]);
              const sc = res.cleared * 10 + (1 / (placements.length + 1));
              if (sc > bestScore) { bestScore = sc; bestNext = res.next; }
            }
            candidates.push({ shape: sh.shape, next: bestNext, score: bestScore });
            if (candidates.length >= 6 && bestScore >= 10) break;
          } else {
            const pl = placements[Math.floor(randFloat() * placements.length)];
            const res = placeAndClearBits(simBits, sh, pl[0], pl[1]);
            candidates.push({ shape: sh.shape, next: res.next, score: 0 });
            if (candidates.length >= 4) break;
          }
        }

        if (candidates.length === 0) { ok = false; break; }

        let chosen;
        if (occ > 0.4 && randFloat() < 0.55) {
          candidates.sort((a, b) => b.score - a.score);
          chosen = candidates[0];
        } else {
          chosen = candidates[Math.floor(randFloat() * candidates.length)];
        }
        picked.push(chosen.shape);
        simBits = chosen.next;
      }

      if (ok && picked.length === 3) {
        return picked.sort(() => randFloat() - 0.5);
      }
    }

    // Tight-board greedy fallback: smallest fitting shapes first
    const bySize = [...BB_BITS].sort((a, b) => a.shape.cells.length - b.shape.cells.length);
    let simBits = new Uint8Array(baseBits);
    const fallback = [];
    for (let slot = 0; slot < 3; slot++) {
      let chosen = null;
      let nextB = simBits;
      for (const sh of bySize) {
        const placements = listPlacementsBits(simBits, sh);
        if (placements.length > 0) {
          let best = null;
          let bestClr = -1;
          for (const pl of placements) {
            const res = placeAndClearBits(simBits, sh, pl[0], pl[1]);
            if (res.cleared > bestClr) {
              bestClr = res.cleared;
              best = res.next;
              if (bestClr > 0) break;
            }
          }
          chosen = sh.shape;
          nextB = best;
          break;
        }
      }
      fallback.push(chosen ? chosen : bySize[0].shape);
      simBits = nextB;
    }
    return fallback;
  };

  const dealTray = (suppressAudio = false) => {
    tray = buildSolvableTray(grid);
    justDealt = true;
    if (!suppressAudio) playBbDeal();
  };

  const spawnFloatPopup = (text) => {
    const pop = document.createElement('div');
    pop.className = 'bb-float-score';
    pop.textContent = text;
    wrapEl.appendChild(pop);
    setTimeout(() => pop.remove(), 860);
  };

  const spawnThumbsOnCells = (placedCells) => {
    placedCells.forEach(([r, c], i) => {
      const cellEl = boardEl.children[r * 8 + c];
      if (!cellEl) return;
      const badge = document.createElement('span');
      badge.className = 'bb-thumb-pop';
      badge.textContent = '👍';
      badge.style.animationDelay = `${i * 38}ms`;
      cellEl.appendChild(badge);
      setTimeout(() => badge.remove(), 920 + i * 38);
    });
  };

  const cellCache = new Array(64).fill('');

  const spawnClearShards = (clearCoords, colorMap) => {
    const pad = 9;
    const gap = 5;
    const cellW = (boardEl.clientWidth - pad * 2 - gap * 7) / 8;
    const bLeft = boardEl.offsetLeft;
    const bTop = boardEl.offsetTop;
    const step = Math.max(1, Math.ceil(clearCoords.length / 10));
    let made = 0;
    for (let i = 0; i < clearCoords.length && made < 10; i += step) {
      const ci = clearCoords[i];
      const r = Math.floor(ci / 8);
      const c = ci % 8;
      const cx = bLeft + pad + c * (cellW + gap) + cellW / 2;
      const cy = bTop + pad + r * (cellW + gap) + cellW / 2;
      const ang = randFloat() * Math.PI * 2;
      const dist = 26 + randFloat() * 40;
      const shard = document.createElement('span');
      shard.className = 'bb-shard';
      shard.style.left = `${cx}px`;
      shard.style.top = `${cy}px`;
      shard.style.setProperty('--sh-c', colorMap.get(ci) || '#fde047');
      shard.style.setProperty('--sh-tx', `${Math.round(Math.cos(ang) * dist)}px`);
      shard.style.setProperty('--sh-ty', `${Math.round(Math.sin(ang) * dist - 14)}px`);
      wrapEl.appendChild(shard);
      setTimeout(() => shard.remove(), 500);
      made += 1;
    }
  };

  const renderBoard = (previewAnchor = null, previewPiece = null) => {
    const ghostSet = new Set();
    const clearRows = new Set();
    const clearCols = new Set();

    if (previewAnchor && previewPiece && canPlace(previewPiece, previewAnchor[0], previewAnchor[1])) {
      const [ar, ac] = previewAnchor;
      for (const [dr, dc] of previewPiece.cells) ghostSet.add(`${ar + dr},${ac + dc}`);

      // Pre-highlight lines that WILL clear if dropped here!
      for (let r = 0; r < 8; r++) {
        let full = true;
        for (let c = 0; c < 8; c++) {
          if (!grid[r][c] && !ghostSet.has(`${r},${c}`)) { full = false; break; }
        }
        if (full) clearRows.add(r);
      }
      for (let c = 0; c < 8; c++) {
        let full = true;
        for (let r = 0; r < 8; r++) {
          if (!grid[r][c] && !ghostSet.has(`${r},${c}`)) { full = false; break; }
        }
        if (full) clearCols.add(c);
      }
    }

    if (boardEl.children.length !== 64) {
      boardEl.innerHTML = '';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const cell = document.createElement('div');
          cell.className = 'bb-cell';
          cell.dataset.r = r;
          cell.dataset.c = c;
          boardEl.appendChild(cell);
        }
      }
      cellCache.fill('');
    }

    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8);
      const c = i % 8;
      const key = `${r},${c}`;
      const col = grid[r][c];
      const isGhost = ghostSet.has(key);
      const willClear = clearRows.has(r) || clearCols.has(c);
      const stateKey = `${col || ''}|${isGhost && previewPiece ? previewPiece.color : ''}|${willClear ? 1 : 0}`;
      if (cellCache[i] === stateKey) continue;
      cellCache[i] = stateKey;

      const cell = boardEl.children[i];
      cell.classList.toggle('filled', Boolean(col));
      cell.classList.toggle('ghost-valid', isGhost);
      cell.classList.toggle('will-clear', willClear);
      if (col) cell.style.setProperty('--cell-c', col);
      else cell.style.removeProperty('--cell-c');
      if (isGhost && previewPiece) cell.style.setProperty('--ghost-c', previewPiece.color);
      else cell.style.removeProperty('--ghost-c');
    }
    boardEl.classList.toggle('bb-will-clear-active', clearRows.size > 0 || clearCols.size > 0);
  };

  const spawnLineSweeps = (rows, cols) => {
    const innerH = boardEl.clientHeight - 18;
    const innerW = boardEl.clientWidth - 18;
    const cellH = (innerH - 35) / 8;
    const cellW = (innerW - 35) / 8;
    rows.forEach((r) => {
      const el = document.createElement('div');
      el.className = 'bb-line-sweep is-row';
      el.style.top = `${9 + r * (cellH + 5)}px`;
      el.style.height = `${Math.max(12, cellH)}px`;
      boardEl.appendChild(el);
      setTimeout(() => el.remove(), 340);
    });
    cols.forEach((c) => {
      const el = document.createElement('div');
      el.className = 'bb-line-sweep is-col';
      el.style.left = `${9 + c * (cellW + 5)}px`;
      el.style.width = `${Math.max(12, cellW)}px`;
      boardEl.appendChild(el);
      setTimeout(() => el.remove(), 340);
    });
  };

  const renderTray = () => {
    scoreEl.textContent = score;
    if (score > Number(bestEl.textContent)) bestEl.textContent = score;
    updateComboHud();

    trayEl.innerHTML = tray.map((piece, idx) => {
      if (!piece) return `<div class="bb-slot empty"></div>`;
      const maxR = Math.max(...piece.cells.map(([r]) => r)) + 1;
      const maxC = Math.max(...piece.cells.map(([, c]) => c)) + 1;
      const miniCells = [];
      for (let r = 0; r < maxR; r++) {
        for (let c = 0; c < maxC; c++) {
          const on = piece.cells.some(([pr, pc]) => pr === r && pc === c);
          miniCells.push(`<span class="bb-mini ${on ? 'on' : ''}" style="${on ? `--cell-c:${piece.color}` : ''}"></span>`);
        }
      }
      const isDrag = dragging && dragging.idx === idx;
      const dealCls = justDealt ? 'dealing' : '';
      const dealStyle = justDealt ? ` style="animation-delay:${idx * 55}ms;"` : '';
      return `
        <div class="bb-slot ${isDrag ? 'dragging' : ''} ${dealCls}" data-slot="${idx}"${dealStyle}>
          <div class="bb-mini-grid" style="grid-template-columns:repeat(${maxC},15px);">${miniCells.join('')}</div>
        </div>`;
    }).join('');
    justDealt = false;
  };

  const getBoardAnchorForPoint = (clientX, clientY, piece, cachedRect = null) => {
    const rect = cachedRect || boardEl.getBoundingClientRect();
    const pad = 9;
    const innerW = rect.width - pad * 2;
    const innerH = rect.height - pad * 2;
    const cellW = innerW / 8;
    const cellH = innerH / 8;

    const maxR = Math.max(...piece.cells.map(([r]) => r));
    const maxC = Math.max(...piece.cells.map(([, c]) => c));
    const centerC = (clientX - rect.left - pad) / cellW;
    const centerR = (clientY - rect.top - pad) / cellH;

    const r0 = Math.round(centerR - (maxR + 1) / 2);
    const c0 = Math.round(centerC - (maxC + 1) / 2);

    if (canPlace(piece, r0, c0)) return [r0, c0];
    // Gentle 1-cell magnetic snap forgiveness around finger!
    const offsets = [[0,0],[-1,0],[1,0],[0,-1],[0,1]];
    for (const [dr, dc] of offsets) {
      if (canPlace(piece, r0 + dr, c0 + dc)) return [r0 + dr, c0 + dc];
    }
    return null;
  };

  const commitPlace = (idx, piece, r0, c0) => {
    // Evaluate smart-move signals BEFORE mutating the board
    const validMovesCount = listPlacements(grid, piece).length;
    const snugRatio = computeSnugRatio(grid, piece, r0, c0);
    const blockedBefore = tray
      .map((p, i) => (i !== idx && p && !hasAnyMoveOn(grid, p) ? i : -1))
      .filter((i) => i >= 0);

    const placedCells = piece.cells.map(([dr, dc]) => [r0 + dr, c0 + dc]);
    for (const [r, c] of placedCells) {
      grid[r][c] = piece.color;
    }
    score += piece.cells.length * 2;
    tray[idx] = null;
    playBbPlace();
    if (navigator.vibrate) navigator.vibrate(10);

    const fullRows = [];
    const fullCols = [];
    for (let r = 0; r < 8; r++) if (grid[r].every(Boolean)) fullRows.push(r);
    for (let c = 0; c < 8; c++) if (grid.every((row) => row[c])) fullCols.push(c);

    const cleared = fullRows.length + fullCols.length;
    const clearSet = new Set();
    const clearColorMap = new Map();
    if (cleared > 0) {
      fullRows.forEach((r) => {
        for (let c = 0; c < 8; c++) {
          const ci = r * 8 + c;
          clearSet.add(ci);
          clearColorMap.set(ci, grid[r][c] || piece.color);
        }
      });
      fullCols.forEach((c) => {
        for (let r = 0; r < 8; r++) {
          const ci = r * 8 + c;
          clearSet.add(ci);
          clearColorMap.set(ci, grid[r][c] || piece.color);
        }
      });
      fullRows.forEach((r) => { for (let c = 0; c < 8; c++) grid[r][c] = null; });
      fullCols.forEach((c) => { for (let r = 0; r < 8; r++) grid[r][c] = null; });
    }

    // Check if clearing freed a previously blocked piece (clutch save!)
    const clutchSave = cleared > 0 && blockedBefore.some((bi) => hasAnyMoveOn(grid, tray[bi]));
    const isSmartMove = (validMovesCount <= 3) || clutchSave || (cleared >= 2) || (piece.cells.length >= 3 && snugRatio >= 0.72);

    if (cleared > 0) {
      // Autentico sistema combo Block Blast: mantiene/incrementa combo e resetta il timer a 3 mosse!
      combo += 1;
      comboMovesLeft = maxComboMoves;
      const bonus = cleared * 18 * combo;
      score += bonus;

      const clearCells = Array.from(clearSet);
      clearCells.forEach((ci) => {
        const el = boardEl.children[ci];
        if (!el) return;
        const r = Math.floor(ci / 8);
        const c = ci % 8;
        const waveStep = fullRows.includes(r) ? c : r;
        el.style.setProperty('--clear-delay', `${waveStep * 22}ms`);
        el.classList.add('clearing');
      });
      spawnLineSweeps(fullRows, fullCols);
      spawnClearShards(clearCells, clearColorMap);

      boardEl.classList.remove('bb-combo-flash');
      requestAnimationFrame(() => {
        boardEl.classList.add('bb-combo-flash');
        setTimeout(() => boardEl.classList.remove('bb-combo-flash'), 300);
      });

      if (cleared >= 2 || combo >= 2) {
        boardEl.classList.remove('board-bump');
        requestAnimationFrame(() => {
          boardEl.classList.add('board-bump');
          setTimeout(() => boardEl.classList.remove('board-bump'), 220);
        });
      }

      playBbClear(cleared, combo);
      if (navigator.vibrate) navigator.vibrate([16, 24, 18]);
      const lineTag = cleared >= 3 ? 'TRIPLA! ' : cleared === 2 ? 'DOPPIA! ' : '';
      spawnFloatPopup(combo > 1 ? `COMBO ×${combo} · +${bonus}!` : `${lineTag}+${bonus}!`);

      if (isSmartMove) {
        spawnThumbsOnCells(placedCells);
        playBbThumb();
      }

      // Messaggio dialogo combo dell'avatar (cooldown 15 secondi)
      const nowTs = Date.now();
      if (nowTs - lastComboSpeechTs >= 15000) {
        const pool = ctx.bbComboQuotes?.length ? ctx.bbComboQuotes : ['“Bella combo! Continua così!”'];
        const line = pool[randInt(0, pool.length - 1)];
        lastComboSpeechTs = nowTs;
        showAvatarSpeech(line, false);
      }

      // ALL CLEAR! Griglia completamente vuota -> animazione epica + bonus +300!
      const isAllClear = grid.every((row) => row.every((cell) => !cell));
      if (isAllClear) {
        score += 300;
        playChord([523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], 0.3, 0.075);
        if (navigator.vibrate) navigator.vibrate([25, 35, 45]);
        const fx = document.createElement('div');
        fx.className = 'all-clear-fx';
        const spCols = ['#fde047', '#38bdf8', '#f472b6', '#4ade80', '#fb923c', '#c084fc'];
        let sparksHtml = '';
        for (let i = 0; i < 26; i++) {
          const ang = (i / 26) * Math.PI * 2;
          const dist = 95 + (i % 3) * 38;
          const tx = Math.round(Math.cos(ang) * dist);
          const ty = Math.round(Math.sin(ang) * dist);
          sparksHtml += `<span class="ac-spark" style="--sc:${spCols[i % spCols.length]};--tx:${tx}px;--ty:${ty}px;"></span>`;
        }
        fx.innerHTML = `<span class="ac-ring"></span><span class="ac-ring r2"></span>${sparksHtml}<div class="ac-banner">✨ ALL CLEAR! +300 ✨</div>`;
        wrapEl.appendChild(fx);
        setTimeout(() => fx.remove(), 1600);
      }

      setTimeout(() => {
        clearCells.forEach((ci) => {
          const el = boardEl.children[ci];
          if (!el) return;
          el.classList.remove('clearing');
          el.style.removeProperty('--clear-delay');
        });
        renderBoard();
      }, 340);
    } else {
      // Nessuna riga completata: scala di 1 il timer delle 3 mosse!
      if (combo > 0) {
        comboMovesLeft -= 1;
        if (comboMovesLeft <= 0) {
          combo = 0;
          comboMovesLeft = 0;
        } else if (comboMovesLeft === 1) {
          // 1 mossa rimanente -> NESSUN cooldown, avvisa subito con il dialogo urgente dell'avatar!
          const pool = ctx.bbUrgentQuotes?.length ? ctx.bbUrgentQuotes : ['“Attento! Ti resta 1 sola mossa per la combo!”'];
          const line = pool[randInt(0, pool.length - 1)];
          showAvatarSpeech(line, true);
        }
      }
      renderBoard();
      const placedEls = placedCells.map(([r, c]) => boardEl.children[r * 8 + c]).filter(Boolean);
      placedEls.forEach((el) => el.classList.remove('just-placed'));
      requestAnimationFrame(() => {
        placedEls.forEach((el) => el.classList.add('just-placed'));
        setTimeout(() => placedEls.forEach((el) => el.classList.remove('just-placed')), 220);
      });
      if (isSmartMove) {
        spawnThumbsOnCells(placedCells);
        playBbThumb();
        if (validMovesCount <= 3 || clutchSave) {
          spawnFloatPopup('👍 MOSSA GENIALE!');
        }
      }
    }

    if (tray.every((p) => !p)) dealTray();
    if (!tray.some((p) => hasAnyMove(p))) {
      gameOver = true;
      playBbOver();
      hintEl.classList.add('gm-result');
      hintEl.textContent = `Nessuna mossa possibile! Punteggio finale: ${score} pt`;
      restartBtn.classList.remove('hidden');
      endRunBtn?.classList.add('hidden');
      ctx.onScore(score);
      ctx.onGameComplete?.();
    } else {
      ctx.onScore(score);
    }
    renderTray();
  };

  const cleanupDrag = () => {
    if (dragging?.rafId) cancelAnimationFrame(dragging.rafId);
    if (dragging?.floatEl) dragging.floatEl.remove();
    dragging = null;
    renderBoard();
    renderTray();
  };

  const onSlotPointerDown = (e) => {
    if (gameOver) return;
    const slot = e.target.closest('[data-slot]');
    if (!slot) return;
    const idx = Number(slot.dataset.slot);
    const piece = tray[idx];
    if (!piece) return;
    e.preventDefault();

    const rect = boardEl.getBoundingClientRect();
    const cellPx = Math.max(24, Math.floor((rect.width - 18 - 35) / 8));
    const maxR = Math.max(...piece.cells.map(([r]) => r)) + 1;
    const maxC = Math.max(...piece.cells.map(([, c]) => c)) + 1;

    const floatEl = document.createElement('div');
    floatEl.className = 'bb-drag-float';
    floatEl.style.setProperty('--bb-cell-px', `${cellPx}px`);
    const cellsHtml = [];
    for (let r = 0; r < maxR; r++) {
      for (let c = 0; c < maxC; c++) {
        const on = piece.cells.some(([pr, pc]) => pr === r && pc === c);
        cellsHtml.push(`<div class="bb-float-cell ${on ? 'on' : ''}" style="${on ? `--cell-c:${piece.color}` : ''}"></div>`);
      }
    }
    floatEl.innerHTML = `<div class="bb-float-grid" style="grid-template-columns:repeat(${maxC}, ${cellPx}px);">${cellsHtml.join('')}</div>`;
    document.body.appendChild(floatEl);

    const liftY = e.pointerType === 'touch' ? 62 : 0;
    const fx = e.clientX;
    const fy = e.clientY - liftY;
    floatEl.style.transform = `translate3d(${fx}px, ${fy}px, 0) translate(-50%, -50%) scale(1.12)`;

    const initAnchor = getBoardAnchorForPoint(fx, fy, piece, rect);
    const initKey = initAnchor ? `${initAnchor[0]},${initAnchor[1]}` : '';
    dragging = {
      idx, piece, floatEl, liftY, boardRect: rect,
      hoverAnchor: initAnchor, lastKey: initKey,
      pendingX: e.clientX, pendingY: e.clientY, rafId: null
    };
    playBbPick();
    renderTray();
    renderBoard(dragging.hoverAnchor, piece);
  };

  const applyDragFrame = () => {
    if (!dragging) return;
    dragging.rafId = null;
    const fx = dragging.pendingX;
    const fy = dragging.pendingY - dragging.liftY;
    dragging.floatEl.style.transform = `translate3d(${fx}px, ${fy}px, 0) translate(-50%, -50%) scale(1.12)`;
    const nextAnchor = getBoardAnchorForPoint(fx, fy, dragging.piece, dragging.boardRect);
    const nextKey = nextAnchor ? `${nextAnchor[0]},${nextAnchor[1]}` : '';
    if (nextKey !== dragging.lastKey) {
      dragging.lastKey = nextKey;
      dragging.hoverAnchor = nextAnchor;
      renderBoard(nextAnchor, dragging.piece);
    }
  };

  const onWindowPointerMove = (e) => {
    if (!dragging || !stage.isConnected) return;
    e.preventDefault();
    dragging.pendingX = e.clientX;
    dragging.pendingY = e.clientY;
    if (!dragging.rafId) {
      dragging.rafId = requestAnimationFrame(applyDragFrame);
    }
  };

  const onWindowPointerUp = () => {
    if (!dragging || !stage.isConnected) return;
    if (dragging.rafId) cancelAnimationFrame(dragging.rafId);
    const { idx, piece, hoverAnchor } = dragging;
    dragging.floatEl.remove();
    dragging = null;
    if (hoverAnchor) {
      commitPlace(idx, piece, hoverAnchor[0], hoverAnchor[1]);
    } else {
      playBbCancel();
      renderBoard();
      renderTray();
    }
  };

  trayEl.addEventListener('pointerdown', onSlotPointerDown);
  window.addEventListener('pointermove', onWindowPointerMove, { passive: false });
  window.addEventListener('pointerup', onWindowPointerUp);
  window.addEventListener('pointercancel', cleanupDrag);

  restartBtn.addEventListener('click', () => {
    grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    score = 0; combo = 0; comboMovesLeft = 0; gameOver = false;
    speechEl.classList.add('hidden');
    restartBtn.classList.add('hidden');
    hintEl.classList.remove('gm-result');
    hintEl.textContent = 'Trascina un blocco sulla griglia 8×8 · Hai 3 mosse per mantenere la combo!';
    dealTray();
    renderBoard();
    renderTray();
  });

  if (ctx.initialSavedState?.grid && Array.isArray(ctx.initialSavedState.grid) && ctx.initialSavedState.grid.length === 8) {
    grid = ctx.initialSavedState.grid.map((row) => row.slice(0, 8));
    tray = Array.isArray(ctx.initialSavedState.tray) ? ctx.initialSavedState.tray.slice(0, 3) : [];
    score = Math.max(0, Number(ctx.initialSavedState.score) || 0);
    combo = Math.max(0, Number(ctx.initialSavedState.combo) || 0);
    comboMovesLeft = Math.max(0, Number(ctx.initialSavedState.comboMovesLeft) || 0);
    if (!tray.some(Boolean)) dealTray(true);
    if (score > 0) ctx.onScore?.(score);
  } else {
    dealTray(true);
  }
  ctx.registerSerializer?.(() => ({ grid, tray, score, combo, comboMovesLeft }));
  renderBoard();
  renderTray();

  return () => {
    clearTimeout(speechHideTimer);
    cleanupDrag();
    trayEl.removeEventListener('pointerdown', onSlotPointerDown);
    window.removeEventListener('pointermove', onWindowPointerMove);
    window.removeEventListener('pointerup', onWindowPointerUp);
    window.removeEventListener('pointercancel', cleanupDrag);
  };
}
