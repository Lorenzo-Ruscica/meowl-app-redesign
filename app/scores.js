import { getGameCardScene } from './game-card-scenes.js';
import { GAMES_CATALOG } from '../game-catalog.js';
import { getCharacter } from '../characters.js';

// Domain: scores. Cross-domain calls use the injected service registry.
export function createScores(appRuntime, appServices) {
  function getGameNameById(id) {
    return GAMES_CATALOG.find((g) => g.id === id)?.name || id;
  }

  function loadLocalGameScores() {
    try {
      appRuntime.localGameScores = JSON.parse(localStorage.getItem(appRuntime.GAME_SCORES_KEY) || '{}') || {};
      appRuntime.recentGames = JSON.parse(localStorage.getItem(appRuntime.RECENT_GAMES_KEY) || '[]') || [];
    } catch {
      appRuntime.localGameScores = {};
      appRuntime.recentGames = [];
    }
  }

  function saveLocalGameScores() {
    try {
      localStorage.setItem(appRuntime.GAME_SCORES_KEY, JSON.stringify(appRuntime.localGameScores));
      localStorage.setItem(appRuntime.RECENT_GAMES_KEY, JSON.stringify(appRuntime.recentGames));
    } catch {}
  }

  function pushRecentGame(gameId) {
    appRuntime.recentGames = [
      { id: gameId, at: new Date().toISOString() },
      ...appRuntime.recentGames.filter((r) => r.id !== gameId)
    ].slice(0, 3);
    saveLocalGameScores();
    renderRecentGames();
  }

  function calcTotalArcadeScore() {
    return GAMES_CATALOG.reduce((sum, g) => {
      const val = appRuntime.localGameScores[g.id];
      if (val == null || val <= 0) return sum;
      if (g.id === 'f1') return sum + Math.max(50, Math.min(500, 600 - val));
      return sum + val;
    }, 0);
  }

  function renderPinnedGame() {
    const card = appRuntime.$('pinned-game-card');
    const slot = appRuntime.$('pinned-game-slot');
    if (!card || !slot) return;
    const favId = localStorage.getItem(appRuntime.FAV_GAME_KEY);
    const meta = GAMES_CATALOG.find((g) => g.id === favId);
    if (!meta) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    const best = appRuntime.localGameScores[meta.id];
    const bestTxt = best != null ? `Record: ${best} ${meta.unit}` : gameCatLabel(meta);
    slot.innerHTML = `
      <button type="button" class="pinned-game-hero" data-open-game="${meta.id}" style="--game-accent:${meta.accent};">
        ${getGameCardScene(meta.id)}
        <div class="pinned-hero-top">
          <span class="game-ico-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${meta.svg}</svg>
          </span>
          <span class="recent-play-pill">Gioca</span>
        </div>
        <div class="pinned-hero-info">
          <strong>${meta.name}</strong>
          <p>${bestTxt}</p>
        </div>
      </button>`;
  }

  function renderRecentGames() {
    const card = appRuntime.$('recent-games-card');
    const list = appRuntime.$('recent-games-list');
    if (!card || !list) return;
    if (!appRuntime.recentGames.some(r=>GAMES_CATALOG.some(g=>g.id===r.id))) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    list.innerHTML = appRuntime.recentGames.map((item) => {
      const meta = GAMES_CATALOG.find((g) => g.id === item.id);
      if (!meta) return '';
      const best = appRuntime.localGameScores[meta.id];
      const bestTxt = best != null ? `Record: ${best} ${meta.unit}` : gameCatLabel(meta);
      const pausedMeta = appServices.getPausedSessionMeta(meta.id);
      const pillTxt = pausedMeta ? 'In pausa' : 'Gioca';
      return `
        <button type="button" class="recent-game-row" data-open-game="${meta.id}" style="--game-accent:${meta.accent};">
          <div class="recent-game-left">
            <span class="game-ico-badge sm">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${meta.svg}</svg>
            </span>
            <div>
              <strong>${meta.name}</strong>
              <span>${pausedMeta ? `${pausedMeta.score} ${meta.unit} in pausa` : bestTxt}</span>
            </div>
          </div>
          <span class="recent-play-pill">${pillTxt}</span>
        </button>`;
    }).join('');
  }

  async function flushPendingScoreSync() {
    clearTimeout(appRuntime.pendingScoreTimer);
    appRuntime.pendingScoreTimer = null;
    if (!appRuntime.pendingScorePayload) return;
    const { gameId, val } = appRuntime.pendingScorePayload;
    appRuntime.pendingScorePayload = null;
    saveLocalGameScores();
    renderGamesGrid();
    renderPinnedGame();
    appServices.renderHeaderAndHero();
    if (appRuntime.USE_SUPABASE && appRuntime.supabase && appRuntime.state?.profile?.id) {
      try {
        const { data, error } = await appRuntime.supabase.rpc('submit_game_score', {
          p_game_id: gameId,
          p_score: val
        });
        if (!error && Array.isArray(data) && data[0]?.best_score != null) {
          appRuntime.localGameScores[gameId] = data[0].best_score;
          saveLocalGameScores();
          renderGamesGrid();
          renderPinnedGame();
          appServices.renderHeaderAndHero();
        }
        if (appRuntime.selectedLbGameId === gameId) {
          await loadGameLeaderboard(gameId);
        } else {
          delete appRuntime.gameLeaderboards[gameId];
          loadGameLeaderboard(appRuntime.selectedLbGameId);
        }
      } catch {}
    }
  }

  function recordGameScore(gameId, scoreVal, immediate = false) {
    const meta = GAMES_CATALOG.find((g) => g.id === gameId);
    if (!meta) return;
    const val = Math.round(Number(scoreVal) || 0);
    if (val <= 0) return;

    const prev = appRuntime.localGameScores[gameId];
    const isBetter = prev == null || (meta.lowerBetter ? val < prev : val > prev);
    if (isBetter) {
      appRuntime.localGameScores[gameId] = val;
      // Segna il nuovo record ma mostra la notifica SOLO a fine run!
      appRuntime.runNewRecord = { gameId, score: val };
    }

    // Segna che il player ha completato almeno una partita oggi -> pronto per ravvivare la streak!
    if (localStorage.getItem(appRuntime.STREAK_CLAIMED_KEY) !== appRuntime.todayIso()) {
      appRuntime.pendingStreakIgnite = true;
    }

    appRuntime.pendingScorePayload = { gameId, val };
    clearTimeout(appRuntime.pendingScoreTimer);
    if (immediate) {
      flushPendingScoreSync();
    } else {
      appRuntime.pendingScoreTimer = setTimeout(() => {
        flushPendingScoreSync();
      }, 700);
    }
  }

  async function loadGameLeaderboard(gameId) {
    const meta = GAMES_CATALOG.find(g=>g.id===gameId)||GAMES_CATALOG.find(g=>g.id==='blockblast');
    appRuntime.selectedLbGameId=meta.id;
    if (appRuntime.$('lb-game-pill')) appRuntime.$('lb-game-pill').textContent = meta.name;

    const requestedId=meta.id;
    if(appRuntime.$('lb-game-tabs')){appRuntime.$('lb-game-tabs').value=requestedId;appRuntime.$('lb-game-tabs')._meowlSelectSync?.();}
    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      if (requestedId === 'f1') {
        const [{ data: bestRows }, { data: avgRows }] = await Promise.all([
          appRuntime.supabase.rpc('get_game_leaderboard', { p_game_id: 'f1' }),
          appRuntime.supabase.rpc('get_game_leaderboard', { p_game_id: 'f1_avg' })
        ]);
        appRuntime.gameLeaderboards['f1'] = bestRows || [];
        appRuntime.gameLeaderboards['f1_avg'] = avgRows || [];
      } else {
        const { data } = await appRuntime.supabase.rpc('get_game_leaderboard', { p_game_id: requestedId });
        appRuntime.gameLeaderboards[requestedId] = data || [];
      }
    } else {
      const myBest = appRuntime.localGameScores[appRuntime.selectedLbGameId];
      appRuntime.gameLeaderboards[appRuntime.selectedLbGameId] = myBest != null
        ? [{ user_id: appRuntime.state.profile.id, display_name: appRuntime.state.profile.display_name, avatar_id: appRuntime.state.profile.avatar_id, best_score: myBest }]
        : [];
    }
    renderGameLeaderboard();
  }

  function gameCatLabel(g) {
    return g?.category === 'sports' ? 'Sports' : g?.category === 'simulation' ? 'Simulation' : 'Arcade';
  }

  function renderGamesGrid() {
    const grid = appRuntime.$('games-grid');
    if (!grid) return;
    const list = GAMES_CATALOG.filter((g) => {
      if (appRuntime.selectedGamesCat === 'sports') return g.category === 'sports';
      if (appRuntime.selectedGamesCat === 'simulation') return g.category === 'simulation';
      if (appRuntime.selectedGamesCat === 'arcade') return !g.category || g.category === 'arcade';
      return true;
    });
    grid.innerHTML = list.map((g) => {
      const best = appRuntime.localGameScores[g.id];
      const bestTxt = best != null ? `${best} ${g.unit}` : '—';
      const isOos = appRuntime.OUT_OF_SERVICE_GAMES.has(g.id);
      const isMeteorFeatured = !isOos && g.id === 'dodge';
      const openAttr = isOos ? 'disabled aria-disabled="true"' : `data-open-game="${g.id}"`;
      const cardCls = isOos
        ? 'game-card game-card-oos'
        : (isMeteorFeatured ? 'game-card game-card-meteor-featured' : 'game-card');
      const oosBanner = isOos
        ? '<div class="oos-banner" aria-hidden="true"><span>MAINTENANCE</span></div>'
        : '';
      const cardFx = isOos ? '' : getGameCardScene(g.id);
      return `
        <button type="button" class="${cardCls}${g.isNew ? " game-card-is-new" : ""}" ${openAttr} style="--game-accent:${g.accent};">
          ${cardFx}
          <div class="game-card-body">
            <div class="game-card-top">
              <span class="game-card-icon-group"><span class="game-ico-badge">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${g.svg}</svg>
              </span>${g.isNew ? '<span class="game-new-label">Novità</span>' : ""}</span>
              <span class="game-card-tag">${gameCatLabel(g)}</span>
            </div>
            <div class="game-card-main">
              <strong class="game-card-title-txt">${g.name}</strong>
              ${isOos ? '' : `<div class="game-card-hover-info"><div class="game-card-hover-inner"><span class="game-card-hover-text"><span class="game-hover-style">${g.tag}</span> · ${g.tagline}</span></div></div>`}
            </div>
          </div>
          <div class="game-card-foot">
            ${appServices.hasPausedSession(g.id) ? `<span class="game-paused-pill">In pausa</span>` : `<span>Record</span>`}
            <b>${bestTxt}</b>
          </div>
          ${oosBanner}
        </button>`;
    }).join('');
  }

  function renderGameLeaderboard() {
    const tabs = appRuntime.$('lb-game-tabs');
    const list = appRuntime.$('game-lb-list');
    if (!tabs || !list) return;

    if(!tabs.innerHTML)tabs.innerHTML = GAMES_CATALOG.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
    tabs.value = appRuntime.selectedLbGameId;
    tabs._meowlSelectSync?.();

    const meta = GAMES_CATALOG.find((g) => g.id === appRuntime.selectedLbGameId) || GAMES_CATALOG[0];
    const rows = appRuntime.gameLeaderboards[appRuntime.selectedLbGameId] || [];

    list.classList.remove('lb-list-animate');
    void list.offsetWidth;
    list.classList.add('lb-list-animate');

    if (rows.length === 0) {
      list.innerHTML = `<div class="muted-small" style="padding:8px 2px;">Nessun record.</div>`;
      return;
    }

    const BOOBS_TITLE_IDS = new Set([
      'a3d31dfa-877d-485c-89a8-38364039f991', // lorenzo
      'a793cc4f-b2f5-4751-8269-3c355efbb3cb'  // eclisse
    ]);

    const f1AvgMap = appRuntime.selectedLbGameId === 'f1'
      ? new Map((appRuntime.gameLeaderboards['f1_avg'] || []).map((x) => [x.user_id, x.best_score]))
      : null;

    list.innerHTML = rows.map((r, idx) => {
      const char = getCharacter(r.avatar_id);
      const rankCls = idx === 0 ? 'rank-gold' : idx === 1 ? 'rank-silver' : idx === 2 ? 'rank-bronze' : '';
      const dNameLow = String(r.display_name || '').trim().toLowerCase();
      const hasBoobsTitle = BOOBS_TITLE_IDS.has(r.user_id) || dNameLow === 'lorenzo' || dNameLow === 'eclisse';
      const titleTag = hasBoobsTitle
        ? '<span class="title-eclipse-red">boobs</span>'
        : '';
      const avgVal = f1AvgMap?.get(r.user_id);
      const scoreHtml = f1AvgMap
        ? `<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
            <span class="friend-live-badge live-off">Migliore: ${r.best_score} ${meta.unit}</span>
            ${avgVal != null ? `<span class="friend-live-badge live-off" style="opacity:0.85;font-size:0.7rem;">Media: ${avgVal} ${meta.unit}</span>` : ''}
          </div>`
        : `<span class="friend-live-badge live-off">${r.best_score} ${meta.unit}</span>`;
      return `
        <div class="friend-card" style="--row-idx:${idx};">
          <div class="friend-left">
            <span class="friend-rank ${rankCls}">#${idx + 1}</span>
            <img src="${char.img}" alt="${appServices.escapeHtml(r.display_name)}" class="friend-avatar" loading="lazy" decoding="async" />
            <div>
              <div class="friend-name">${appServices.escapeHtml(r.display_name)} ${titleTag}</div>
              <div class="friend-sub"><span>${appServices.escapeHtml(char.name)}</span></div>
            </div>
          </div>
          ${scoreHtml}
        </div>`;
    }).join('');
  }

  function flushNewRecordToast() {
    if (!appRuntime.runNewRecord) return;
    const meta = GAMES_CATALOG.find((g) => g.id === appRuntime.runNewRecord.gameId);
    const val = appRuntime.runNewRecord.score;
    appRuntime.runNewRecord = null;
    if (meta) appServices.showToast(`Nuovo record su ${meta.name}: ${val} ${meta.unit}!`);
  }

  return {
    getGameNameById,
    loadLocalGameScores,
    saveLocalGameScores,
    pushRecentGame,
    calcTotalArcadeScore,
    renderPinnedGame,
    renderRecentGames,
    flushPendingScoreSync,
    recordGameScore,
    loadGameLeaderboard,
    gameCatLabel,
    renderGamesGrid,
    renderGameLeaderboard,
    flushNewRecordToast,
  };
}
