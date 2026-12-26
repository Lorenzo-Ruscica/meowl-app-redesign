import { GAMES_CATALOG } from '../game-catalog.js';
import { mountGame, isSoundMuted } from '../games.js';
import { createPausedCloud, CLOUD_GAMES } from './paused-cloud.js';
import { createGameLease } from './game-lease.js';
import { setGameRunGuard } from '../game-kit/engine.js';
import { getCharacter } from '../characters.js';

// Domain: game-session. Cross-domain calls use the injected service registry.
export function createGameSession(appRuntime, appServices) {
  const pausedCloud = createPausedCloud(appRuntime, appServices);
  let opening = false, pauseSync = false, exitPromptOpen = false;
  const lease=createGameLease(appRuntime,appServices,()=>{
    if(!appRuntime.activeGameId)return;
    if(!appRuntime.activeDuelContext && !appRuntime.activeRunCompleted)pauseActiveMiniGame();
    else closeMiniGame(true);
    appServices.showToast('Partita sospesa: connessione o sessione di gioco non più valida.');
  });
  setGameRunGuard(lease.guard);
  function detachPausedAccount() {
    if(appRuntime.activeGameId)closeMiniGame(true);
    lease.release();
    for(const session of appRuntime.pausedSessions.values()) {
      try { session.cleanup?.(); session.hostEl?.remove(); } catch {}
    }
    appRuntime.pausedSessions.clear();
    pausedCloud.detach();
  }

  function setAvatarBarTone(tone) {
    const bar = appRuntime.$('gm-avatar-bar');
    if (!bar) return;
    bar.dataset.tone = tone;
    bar.classList.remove('is-idle');
    const lbl = appRuntime.$('gm-avatar-tone');
    if (lbl) lbl.textContent = appRuntime.AVATAR_TONE_LABELS[tone] || '';
    clearTimeout(appRuntime.avatarIdleTimer);
    appRuntime.avatarIdleTimer = setTimeout(() => bar.classList.add('is-idle'), 7000);
  }

  function loadSavedPausedRuns() {
    return Object.fromEntries(Object.entries(pausedCloud.load()).filter(([,v])=>v?.state && v.op !== 'delete'));
  }

  function savePausedRunsMap(mapObj) {
    return pausedCloud.save(mapObj);
  }

  function hasPausedSession(gameId) {
    if (!gameId) return false;
    if (appRuntime.pausedSessions.has(gameId)) return true;
    const saved = loadSavedPausedRuns();
    return Boolean(saved[gameId]?.state);
  }

  function getPausedSessionMeta(gameId) {
    if (!gameId) return null;
    if (appRuntime.pausedSessions.has(gameId)) {
      const s = appRuntime.pausedSessions.get(gameId);
      return { score: s.activeRunScore || 0, pausedAt: s.pausedAt || Date.now() };
    }
    const saved = loadSavedPausedRuns()[gameId];
    if (saved?.state) {
      return { score: Number(saved.score) || 0, pausedAt: saved.pausedAt || Date.now() };
    }
    return null;
  }

  function discardPausedSession(gameId) {
    if (!gameId) return;
    const live = appRuntime.pausedSessions.get(gameId);
    if (live) {
      try { live.cleanup?.(); } catch {}
      try { live.hostEl?.remove(); } catch {}
      appRuntime.pausedSessions.delete(gameId);
    }
    pausedCloud.discard(gameId);
  }

  function openPausedSessionPrompt(gameId) {
    const meta = GAMES_CATALOG.find((g) => g.id === gameId);
    const info = getPausedSessionMeta(gameId);
    if (!meta || !info) {
      openMiniGame(gameId, null, 'fresh');
      return;
    }
    appRuntime.pendingPausedPromptGameId = gameId;
    if (appRuntime.$('ps-game-title')) appRuntime.$('ps-game-title').textContent = meta.name;
    if (appRuntime.$('ps-saved-info')) {
      appRuntime.$('ps-saved-info').textContent = info.score > 0
        ? `In pausa · ${info.score} ${meta.unit}`
        : `In pausa · ${appServices.formatLastSeen(new Date(info.pausedAt).toISOString())}`;
    }
    if (appRuntime.$('ps-confirm-desc')) {
      appRuntime.$('ps-confirm-desc').textContent = `Iniziando una nuova partita su ${meta.name} la sessione salvata verrà eliminata senza salvare il punteggio in classifica.`;
    }
    appRuntime.$('ps-step-choose')?.classList.remove('hidden');
    appRuntime.$('ps-step-confirm')?.classList.add('hidden');
    appRuntime.$('paused-session-modal')?.classList.remove('hidden');
  }

  function closePausedSessionPrompt() {
    appRuntime.pendingPausedPromptGameId = null;
    appRuntime.$('paused-session-modal')?.classList.add('hidden');
    appRuntime.$('ps-step-choose')?.classList.remove('hidden');
    appRuntime.$('ps-step-confirm')?.classList.add('hidden');
  }

  function triggerGameAvatarCheer(gameId = '', force = false, tone = null) {
    const bar = appRuntime.$('gm-avatar-bar');
    if (!bar || bar.classList.contains('hidden')) return;
    const now = Date.now();
    if (!force && now - appRuntime.lastGameCheerTs < 15000) return;
    appRuntime.lastGameCheerTs = now;

    const char = getCharacter(appRuntime.state?.profile?.avatar_id || 'meowl');
    const gameSpecific = gameId && Array.isArray(char.gameQuotes?.[gameId]) && char.gameQuotes[gameId].length
      ? char.gameQuotes[gameId]
      : null;
    const pool = gameSpecific || (char.bbCombo?.length ? char.bbCombo : char.quotes);
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    if (!tone && appRuntime.runStartBest > 0 && appRuntime.activeRunScore >= appRuntime.runStartBest * 0.85 && appRuntime.activeRunScore < appRuntime.runStartBest && Math.random() < 0.6) tone = 'push';
    const useToneLine = tone && (tone === 'record' || tone === 'push' || Math.random() < 0.5);
    const line = useToneLine ? pick(appRuntime.AVATAR_TONE_LINES[tone]) : pick(pool);
    setAvatarBarTone(tone || 'combo');
    const msgEl = appRuntime.$('gm-avatar-msg');
    const imgEl = appRuntime.$('gm-avatar-img');
    if (msgEl) {
      msgEl.textContent = line;
      msgEl.classList.remove('quote-swap');
      void msgEl.offsetWidth;
      msgEl.classList.add('quote-swap');
    }
    if (imgEl) {
      imgEl.classList.remove('avatar-boop');
      void imgEl.offsetWidth;
      imgEl.classList.add('avatar-boop');
    }
  }

  function spawnGameScoreFx(type, text) {
    appServices.hapticTap(type === '1000' ? [30, 40, 30, 40, 60] : type === 'record' ? [20, 30, 40] : 12);
    if (appRuntime.qolOn('reduceFx') && type === '100') return;
    const modalCard = document.querySelector('#game-modal .game-modal-card');
    if (!modalCard) return;
    modalCard.style.position = 'relative';
    const el = document.createElement('div');
    el.className = `gm-fx-toast ${type === '1000' ? 'gm-fx-1000' : type === 'record' ? 'gm-fx-record' : 'gm-fx-100'}`;
    el.textContent = text;
    modalCard.appendChild(el);
    if (type === '1000') {
      modalCard.classList.add('gm-glow-1000');
      setTimeout(() => modalCard.classList.remove('gm-glow-1000'), 1400);
    }
    if (type === 'record') {
      const bestStrong = modalCard.querySelector('.gm-topbar > span:last-child strong');
      if (bestStrong) {
        bestStrong.classList.remove('gm-best-pulse');
        void bestStrong.offsetWidth;
        bestStrong.classList.add('gm-best-pulse');
      }
    }
    setTimeout(() => el.remove(), type === '1000' ? 1700 : 1550);
  }

  function commitFinishedRun(triggerStreakImmediately = false) {
    if (!appRuntime.activeGameId || !lease.guard()) return;
    const gId = appRuntime.activeGameId;
    const scoreVal = Math.round(Number(appRuntime.activeRunScore) || 0);
    const meta = GAMES_CATALOG.find((g) => g.id === gId);
    const hasUncommittedScore = scoreVal > 0 && scoreVal !== appRuntime.activeRunCommittedScore;
    if (appRuntime.activeRunCompleted && !hasUncommittedScore) return;
    appRuntime.activeRunCompleted = true;
    if (scoreVal > 0) appRuntime.activeRunCommittedScore = scoreVal;

    // A duel must never consume a separate paused solo run.
    if (!appRuntime.activeDuelContext) discardPausedSession(gId);

    if (scoreVal > 0 && meta) {
      appServices.recordGameScore(gId, scoreVal, true);
    }
    if (appRuntime.activeDuelContext) {
      appServices.finalizeActiveDuel(appRuntime.duelRunScore);
    } else {
      appServices.flushNewRecordToast();
      if (scoreVal > 0 && !appServices.isStreakLitToday()) {
        appRuntime.pendingStreakIgnite = true;
        if (triggerStreakImmediately) appServices.triggerDailyStreakCheck();
      }
    }
  }

  async function openMiniGame(gameId, duelOpts = null, mode = 'check') {
    if (opening || pauseSync || appRuntime.OUT_OF_SERVICE_GAMES.has(gameId)) return;
    if(!GAMES_CATALOG.some(g=>g.id===gameId))return;
    if(!appRuntime.USE_SUPABASE)return mountMiniGame(gameId,duelOpts,mode);
    opening=true;
    const owner=appRuntime.state?.profile?.id;
    let acquired=false, mounted=false;
    try{
      let saved=null;
      if(!duelOpts&&CLOUD_GAMES.has(gameId)){
        const previous=loadSavedPausedRuns()[gameId];
        if(!await pausedCloud.resolve(gameId)||owner!==appRuntime.state?.profile?.id)return;
        saved=loadSavedPausedRuns()[gameId];
        if((mode==='fresh'||mode==='resume')&&saved&&previous&&(saved.revision||saved.opId)!==(previous.revision||previous.opId)){
          openPausedSessionPrompt(gameId);return;
        }
        if(mode==='resume'&&!saved&&!appRuntime.pausedSessions.has(gameId)){
          appServices.showToast('La partita non è più in pausa.');return;
        }
      }
      if(!duelOpts&&mode==='check'&&hasPausedSession(gameId)){openPausedSessionPrompt(gameId);return;}
      if(!await lease.acquire())return;
      acquired=true;
      if(!duelOpts&&mode==='resume'&&saved&&!await pausedCloud.claim(gameId,saved.revision||saved.opId)){
        appServices.showToast('La partita è cambiata su un altro dispositivo. Riapri il gioco.');return;
      }
      if(owner!==appRuntime.state?.profile?.id||!lease.valid())return;
      mountMiniGame(gameId,duelOpts,mode,saved);mounted=true;
    }finally{
      if(acquired&&!mounted&&!appRuntime.activeHostEl)lease.release();
      opening=false;
    }
  }

  function syncArenaMuteUi(muted = isSoundMuted()) {
    const btn = appRuntime.$('btn-gm-mute');
    if (!btn) return;
    btn.classList.toggle('is-muted', Boolean(muted));
    btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
    btn.innerHTML = muted
      ? '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>'
      : '<svg class="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
  }

  function renderGameQuickSwitcher(activeId) {
    const list = appRuntime.$('gm-quick-games');
    const rail = appRuntime.$('gm-switch-rail');
    if (!list) return;
    if (rail) rail.classList.toggle('hidden', Boolean(appRuntime.activeDuelContext));
    const items = GAMES_CATALOG.filter((g) => !appRuntime.OUT_OF_SERVICE_GAMES.has(g.id));
    list.innerHTML = items.map((g) => {
      const isCur = g.id === activeId;
      const paused = !isCur && hasPausedSession(g.id);
      const best = appRuntime.localGameScores[g.id];
      const metaTxt = isCur ? 'In corso' : paused ? 'In pausa' : (best != null ? `${best} ${g.unit}` : g.tag);
      return `
        <button type="button" class="gm-qgame-btn ${isCur ? 'is-active' : ''}" data-switch-game="${g.id}" style="--game-accent:${g.accent};" ${isCur ? 'aria-current="true"' : ''}>
          <span class="gm-qgame-ico">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${g.svg}</svg>
          </span>
          <span class="gm-qgame-meta">
            <strong>${g.name}</strong>
            <span class="${paused ? 'is-paused' : ''}">${metaTxt}</span>
          </span>
        </button>`;
    }).join('');
  }

  function syncGameArenaChrome(gameId, duelOpts = null) {
    const meta = GAMES_CATALOG.find((g) => g.id === gameId);
    if (!meta) return;
    const ico = appRuntime.$('gm-game-ico');
    if (ico) {
      ico.style.setProperty('--game-accent', meta.accent);
      ico.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${meta.svg}</svg>`;
    }
    const tagEl = appRuntime.$('gm-game-tag');
    if (tagEl) tagEl.textContent = meta.tag || 'Arcade';
    const styleEl = appRuntime.$('gm-side-style');
    if (styleEl) styleEl.textContent = meta.tag || 'Arcade';
    const best = appRuntime.localGameScores[gameId];
    const bestEl = appRuntime.$('gm-side-best');
    if (bestEl) bestEl.textContent = best != null ? `${best} ${meta.unit}` : '—';

    const restartBtn = appRuntime.$('btn-gm-restart');
    if (restartBtn) restartBtn.classList.toggle('hidden', Boolean(duelOpts));

    const hintEl = appRuntime.$('gm-side-hint');
    if (hintEl) {
      const stageHint = appRuntime.$('game-stage')?.querySelector('.gm-hint')?.textContent?.trim();
      hintEl.textContent = stageHint || meta.tagline || '';
    }
    syncArenaMuteUi();
    renderGameQuickSwitcher(gameId);
  }

  function restartActiveMiniGame() {
    if (!appRuntime.activeGameId || appRuntime.activeDuelContext) return;
    const gId = appRuntime.activeGameId;
    if (exitPromptOpen) resumeGameExitPrompt();
    if (!appRuntime.activeRunCompleted && appRuntime.activeRunScore > 0) {
      commitFinishedRun(false);
    }
    discardPausedSession(gId);
    openMiniGame(gId, null, 'fresh');
  }

  function switchMiniGameFromArena(targetGameId) {
    if (!targetGameId || targetGameId === appRuntime.activeGameId || appRuntime.activeDuelContext) return;
    if (appRuntime.OUT_OF_SERVICE_GAMES.has(targetGameId)) return;
    if (exitPromptOpen) resumeGameExitPrompt();
    if (appRuntime.activeGameId && !appRuntime.activeRunCompleted && appRuntime.activeRunScore > 0) {
      pauseActiveMiniGame(true);
    } else if (appRuntime.activeGameId) {
      closeMiniGame(true);
    }
    openMiniGame(targetGameId, null, 'check');
  }

  function mountMiniGame(gameId, duelOpts = null, mode = 'check', claimedSnapshot = null) {
    if (appRuntime.OUT_OF_SERVICE_GAMES.has(gameId)) return;
    const meta = GAMES_CATALOG.find((g) => g.id === gameId);
    if (!meta) return;
    if (!duelOpts && mode === 'check' && hasPausedSession(gameId)) {
      openPausedSessionPrompt(gameId);
      return;
    }

    closeMiniGame(false);
    const char = getCharacter(appRuntime.state?.profile?.avatar_id || 'meowl');
    appRuntime.$('gm-title').textContent = duelOpts ? `Duello · ${meta.name}` : meta.name;


    const duelBanner = appRuntime.$('gm-duel-banner');
    if (duelBanner) {
      if (duelOpts) {
        duelBanner.classList.remove('hidden');
        duelBanner.textContent = duelOpts.mode === 'accept'
          ? `Duello 1v1 vs ${duelOpts.opponentName} · Batti ${duelOpts.targetScore} ${meta.unit || 'pt'}!`
          : `Duello 1v1 vs ${duelOpts.opponentName} · Fai il tuo punteggio migliore!`;
      } else {
        duelBanner.classList.add('hidden');
      }
    }

    const bar = appRuntime.$('gm-avatar-bar');
    if (bar) {
      const showBar = appRuntime.gameCheersEnabled && gameId !== 'blockblast';
      bar.classList.toggle('hidden', !showBar);
      if (showBar) {
        if (appRuntime.$('gm-avatar-img')) appRuntime.$('gm-avatar-img').src = char.img;
        if (appRuntime.$('gm-avatar-msg')) appRuntime.$('gm-avatar-msg').textContent = char.welcome || '“Buona partita! Dai il massimo!”';
        setAvatarBarTone('start');
      }
    }

    appServices.pushRecentGame(gameId);
    appServices.updatePresence(gameId);
    appRuntime.$('game-modal').classList.remove('hidden');
    appRuntime.snowPausedForGame = true;
    document.body.classList.add('perf-game-active');
    appServices.stopSnow();

    const stage = appRuntime.$('game-stage');
    stage.innerHTML = '';

    if (!duelOpts && mode === 'resume' && appRuntime.pausedSessions.has(gameId)) {
      const sess = appRuntime.pausedSessions.get(gameId);
      appRuntime.pausedSessions.delete(gameId);
      delete sess.hostEl.dataset.paused;
      stage.appendChild(sess.hostEl);
      appRuntime.activeGameId = gameId;
      appRuntime.activeHostEl = sess.hostEl;
      appRuntime.activeGameCleanup = sess.cleanup;
      appRuntime.activeSerializer = sess.serializer;
      appRuntime.activeRunScore = sess.activeRunScore || 0;
      appRuntime.activeRunCompleted = false;
      appRuntime.activeRunCommittedScore = 0;
      appRuntime.runNewRecord = null;
      appRuntime.runMilestone100 = sess.runMilestone100 || 0;
      appRuntime.runMilestone1000 = sess.runMilestone1000 || 0;
      appRuntime.runRecordBrokenFxShown = Boolean(sess.runRecordBrokenFxShown);
      appRuntime.runStartBest = sess.runStartBest || (appRuntime.localGameScores[gameId] || 0);
      appRuntime.activeDuelContext = null;
      appRuntime.duelRunScore = 0;
      appRuntime.lastGameCheerTs = Date.now() - 10000;
      appServices.renderGamesGrid();
      appServices.renderRecentGames();
      syncGameArenaChrome(gameId, null);
      return;
    }

    let initialSavedState = null;
    let restoredScore = 0;
    if (!duelOpts && mode === 'resume') {
      const saved = claimedSnapshot || loadSavedPausedRuns()[gameId];
      if (saved?.state) {
        initialSavedState = saved.state;
        restoredScore = Math.max(0, Number(saved.score) || 0);
      }
    } else if (!duelOpts && mode === 'fresh') {
      discardPausedSession(gameId);
    }

    appRuntime.runNewRecord = null;
    appRuntime.runMilestone100 = meta.lowerBetter ? 0 : Math.floor(restoredScore / 100);
    appRuntime.runMilestone1000 = meta.lowerBetter ? 0 : Math.floor(restoredScore / 1000);
    appRuntime.runRecordBrokenFxShown = false;
    appRuntime.runStartBest = appRuntime.localGameScores[gameId] || 0;
    appRuntime.activeGameId = gameId;
    appRuntime.activeRunScore = restoredScore;
    appRuntime.activeRunCompleted = false;
    appRuntime.activeRunCommittedScore = 0;
    appRuntime.activeDuelContext = duelOpts ? { ...duelOpts, gameId } : null;
    appRuntime.duelRunScore = 0;
    appRuntime.activeSerializer = null;
    appRuntime.lastGameCheerTs = Date.now() - 10000;

    const hostEl = document.createElement('div');
    hostEl.className = 'gm-session-host';
    stage.appendChild(hostEl);
    appRuntime.activeHostEl = hostEl;

    appRuntime.activeGameCleanup = mountGame(gameId, hostEl, {
      avatarImg: char.img,
      avatarName: char.name,
      bbComboQuotes: char.bbCombo || [],
      bbUrgentQuotes: char.bbUrgent || [],
      config: appRuntime.gameConfigs[gameId] || {},
      bestScore: appRuntime.localGameScores[gameId] || 0,
      initialSavedState,
      onPreferenceChange: (key) => appServices.recordSetting(key),
      registerSerializer: (fn) => { appRuntime.activeSerializer = fn; },
      onScore: (val) => {
        if(!lease.guard())return;
        const sc = Math.round(Number(val) || 0);
        if (appRuntime.activeRunCompleted) {
          // Il giocatore ha avviato una nuova partita dentro lo stesso modale!
          appRuntime.activeRunCompleted = false;
          appRuntime.activeRunScore = 0;
          appRuntime.activeRunCommittedScore = 0;
          appRuntime.runNewRecord = null;
          appRuntime.runMilestone100 = 0;
          appRuntime.runMilestone1000 = 0;
          appRuntime.runRecordBrokenFxShown = false;
          appRuntime.runStartBest = appRuntime.localGameScores[gameId] || 0;
          appServices.startLiveGameScoreSync();
        }
        if (gameId === 'hunter') { appRuntime.activeRunScore = Math.max(0,sc); } else if (meta.lowerBetter) {
          if (sc > 0 && (appRuntime.activeRunScore === 0 || sc < appRuntime.activeRunScore)) appRuntime.activeRunScore = sc;
        } else if (sc > appRuntime.activeRunScore) {
          appRuntime.activeRunScore = sc;
        }
        if (appRuntime.activeDuelContext) {
          if (gameId === 'hunter') { appRuntime.duelRunScore = Math.max(0,sc); } else if (meta.lowerBetter) {
            if (sc > 0 && (appRuntime.duelRunScore === 0 || sc < appRuntime.duelRunScore)) appRuntime.duelRunScore = sc;
          } else if (sc > appRuntime.duelRunScore) {
            appRuntime.duelRunScore = sc;
          }
        }
        if (!meta.lowerBetter && sc > 0) {
          const m1000 = Math.floor(sc / 1000);
          const m100 = Math.floor(sc / 100);
          if (m1000 > appRuntime.runMilestone1000) {
            appRuntime.runMilestone1000 = m1000;
            appRuntime.runMilestone100 = m100;
            appRuntime.pendingCheerTone = 'milestone'; spawnGameScoreFx('1000', `🔥 ${m1000 * 1000} PUNTI! 🔥`);
          } else if (m100 > appRuntime.runMilestone100) {
            appRuntime.runMilestone100 = m100;
            appRuntime.pendingCheerTone = 'milestone'; spawnGameScoreFx('100', `✨ ${m100 * 100} PT!`);
          }
        }
        const beatStartBest = appRuntime.runStartBest > 0 && (meta.lowerBetter ? (sc > 0 && sc < appRuntime.runStartBest) : sc > appRuntime.runStartBest);
        const sideBestEl = appRuntime.$('gm-side-best');
        if (sideBestEl && (appRuntime.runStartBest === 0 || beatStartBest) && sc > 0) {
          sideBestEl.textContent = `${sc} ${meta.unit}`;
        }
        if (beatStartBest && !appRuntime.runRecordBrokenFxShown) {
          appRuntime.runRecordBrokenFxShown = true;
          appRuntime.pendingCheerTone = 'record'; spawnGameScoreFx('record', `👑 NUOVO RECORD!`);
        }
        triggerGameAvatarCheer(gameId, appRuntime.pendingCheerTone === 'record', appRuntime.pendingCheerTone);
        appRuntime.pendingCheerTone = null;
      },
      onSecondaryScore: async (secId, secVal) => {
        const clean = Math.round(Number(secVal) || 0);
        if (!secId || clean <= 0) return;
        const prev = appRuntime.localGameScores[secId];
        if (prev == null || (secId === 'f1_avg' ? clean < prev : clean > prev)) {
          appRuntime.localGameScores[secId] = clean;
          appServices.saveLocalGameScores();
        }
        if (appRuntime.USE_SUPABASE && appRuntime.supabase && appRuntime.state?.profile?.id) {
          try {
            await appRuntime.supabase.rpc('submit_game_score', { p_game_id: secId, p_score: clean });
            if (appRuntime.selectedLbGameId === 'f1') appServices.loadGameLeaderboard('f1');
          } catch {}
        }
      },
      onGameComplete: () => {
        if(!lease.guard())return;
        commitFinishedRun(!appRuntime.activeDuelContext);
      },
      onShareToChat: (msg) => {
        appServices.sendCircleMessage(msg);
        appServices.showToast('Risultato condiviso nella Chat degli Amici!');
      }
    });
    syncGameArenaChrome(gameId, duelOpts);
  }

  function pauseActiveMiniGame(silent = false) {
    if (!appRuntime.activeGameId || appRuntime.activeDuelContext || appRuntime.activeRunCompleted || !appRuntime.activeHostEl) return;
    if(exitPromptOpen)resumeGameExitPrompt();
    const gId = appRuntime.activeGameId;
    appRuntime.activeHostEl.dataset.paused = '1';
    appRuntime.activeHostEl.remove();

    const savedAt = Date.now();
    appRuntime.pausedSessions.set(gId, {
      hostEl: appRuntime.activeHostEl,
      cleanup: appRuntime.activeGameCleanup,
      serializer: appRuntime.activeSerializer,
      activeRunScore: appRuntime.activeRunScore,
      runMilestone100: appRuntime.runMilestone100,
      runMilestone1000: appRuntime.runMilestone1000,
      runRecordBrokenFxShown: appRuntime.runRecordBrokenFxShown,
      runStartBest: appRuntime.runStartBest,
      pausedAt: savedAt
    });

    let persisted = false;
    if (typeof appRuntime.activeSerializer === 'function') {
      try {
        const st = appRuntime.activeSerializer();
        persisted = pausedCloud.store(gId,{score:appRuntime.activeRunScore,state:st,pausedAt:savedAt});
      } catch {}
    }

    appRuntime.activeGameCleanup = null;
    appRuntime.activeHostEl = null;
    appRuntime.activeSerializer = null;
    appRuntime.activeRunCompleted = false;
    appRuntime.activeRunCommittedScore = 0;
    appRuntime.activeRunScore = 0;
    pauseSync=persisted && appRuntime.USE_SUPABASE && CLOUD_GAMES.has(gId);
    closeMiniGame(true,!pauseSync);
    appServices.renderGamesGrid();
    appServices.renderRecentGames();
    if (!silent) {
      appServices.showToast(persisted ? 'Partita salvata sul dispositivo' : 'Sessione in pausa');
    }
    if(persisted && appRuntime.USE_SUPABASE && CLOUD_GAMES.has(gId)) {
      void pausedCloud.refresh(gId).then(ok=>{
        if(ok)appServices.showToast('Partita sincronizzata nel cloud');
        else appServices.showToast('Salvataggio locale mantenuto. Sincronizzazione in attesa.');
      }).finally(()=>{pauseSync=false;lease.release();});
    }
  }

  function resumeGameExitPrompt() {
    exitPromptOpen=false;
    appRuntime.$('gm-exit-prompt')?.classList.add('hidden');
    const host=appRuntime.activeHostEl;
    if(host){delete host.dataset.paused;host.inert=false;}
  }
  function openGameExitPrompt() {
    if(!appRuntime.activeGameId || exitPromptOpen)return;
    if(appRuntime.activeRunCompleted){endAndCloseMiniGame();return;}
    exitPromptOpen=true;
    const host=appRuntime.activeHostEl;
    if(host){host.dataset.paused='1';host.inert=true;}
    const canSave=!appRuntime.activeDuelContext;
    const durable=typeof appRuntime.activeSerializer==='function';
    const save=appRuntime.$('gm-exit-save');
    if(save){save.hidden=!canSave;save.classList.toggle('hidden',!canSave);save.textContent=durable?'Salva ed esci':'Metti in pausa ed esci';}
    const note=appRuntime.$('gm-exit-note');
    if(note)note.textContent=!canSave?'I duelli non possono essere salvati in pausa.':durable?'Riprendi la partita dal salvataggio.':'La sessione resta disponibile in questa scheda del browser.';
    appRuntime.$('gm-exit-prompt')?.classList.remove('hidden');
    appRuntime.$('gm-exit-resume')?.focus();
  }
  function saveFromGameExitPrompt(){resumeGameExitPrompt();pauseActiveMiniGame();}
  window.addEventListener('keydown',e=>{
    if((e.code==='Escape'||e.key==='Escape') && appRuntime.activeGameId){
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat){if(exitPromptOpen)resumeGameExitPrompt();else openGameExitPrompt();}
      return;
    }
    if(exitPromptOpen){ e.stopImmediatePropagation(); if(!['Tab','Enter','Space'].includes(e.code)||!e.target?.closest?.('#gm-exit-prompt'))e.preventDefault(); }
  },true);
  function endAndCloseMiniGame() {
    resumeGameExitPrompt();
    if (appRuntime.activeGameId) {
      commitFinishedRun(false);
    }
    closeMiniGame(true);
    appServices.renderGamesGrid();
    appServices.renderRecentGames();
    void pausedCloud.refresh();
  }

  function closeMiniGame(clearPresence = true, releaseLease = true) {
    if(exitPromptOpen)resumeGameExitPrompt();
    if (typeof appRuntime.activeGameCleanup === 'function') {
      appRuntime.activeGameCleanup();
      appRuntime.activeGameCleanup = null;
    }
    if (appRuntime.activeHostEl) {
      try { appRuntime.activeHostEl.remove(); } catch {}
      appRuntime.activeHostEl = null;
    }
    appRuntime.activeSerializer = null;
    if (clearPresence) {
      if(releaseLease)lease.release();
      appRuntime.activeGameId = null;
      appRuntime.activeRunScore = 0;
      appRuntime.activeRunCompleted = false;
      appRuntime.activeRunCommittedScore = 0;
      appRuntime.activeDuelContext = null;
      appRuntime.$('gm-duel-banner')?.classList.add('hidden');
      appServices.flushNewRecordToast();
      appServices.updatePresence(null);
      appRuntime.snowPausedForGame = false;
      document.body.classList.remove('perf-game-active');
      if ((appRuntime.snowEnabled||appRuntime.newYearEnabled) && appRuntime.appMode !== 'admin') appServices.startSnow();
    }
    appRuntime.$('game-modal')?.classList.add('hidden');
    if (appRuntime.$('game-stage')) appRuntime.$('game-stage').innerHTML = '';

    if (clearPresence && appRuntime.updateAvailableDetected) {
      appServices.showAppUpdateBanner();
    }

    if (clearPresence && appRuntime.pendingStreakIgnite && !appServices.isStreakLitToday()) {
      appRuntime.pendingStreakIgnite = false;
      setTimeout(() => { if (!appRuntime.activeGameId) appServices.openStreakFireModal(); }, 240);
    } else if (clearPresence && appRuntime.unreadAnnouncements.length > 0) {
      setTimeout(() => { if (!appRuntime.activeGameId) appServices.showNextAnnouncement(); }, 350);
    }
  }

  return {
    canRecordActiveGame: lease.valid,
    attachPausedAccount: pausedCloud.attach,
    detachPausedAccount,
    refreshPausedRuns: pausedCloud.refresh,
    setAvatarBarTone,
    loadSavedPausedRuns,
    savePausedRunsMap,
    hasPausedSession,
    getPausedSessionMeta,
    discardPausedSession,
    openPausedSessionPrompt,
    closePausedSessionPrompt,
    triggerGameAvatarCheer,
    spawnGameScoreFx,
    commitFinishedRun,
    openMiniGame,
    pauseActiveMiniGame,
    restartActiveMiniGame,
    switchMiniGameFromArena,
    syncArenaMuteUi,
    openGameExitPrompt, resumeGameExitPrompt, saveFromGameExitPrompt, endAndCloseMiniGame,
    closeMiniGame,
  };
}
