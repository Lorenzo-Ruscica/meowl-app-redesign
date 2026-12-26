// Domain: presence. Cross-domain calls use the injected service registry.
export function createPresence(appRuntime, appServices) {
  function stopLiveGameScoreSync() {
    if (appRuntime.liveScoreStartTimer) {
      clearTimeout(appRuntime.liveScoreStartTimer);
      appRuntime.liveScoreStartTimer = null;
    }
    if (appRuntime.liveScoreInterval) {
      clearInterval(appRuntime.liveScoreInterval);
      appRuntime.liveScoreInterval = null;
    }
  }

  function startLiveGameScoreSync() {
    stopLiveGameScoreSync();
    // Controlla il punteggio live solo su sessioni che durano più di 2 minuti,
    // poi lo aggiorna ogni 30 secondi.
    appRuntime.liveScoreStartTimer = setTimeout(() => {
      appRuntime.liveScoreStartTimer = null;
      if (!appRuntime.activeGameId || appRuntime.activeRunCompleted) return;
      updatePresence(appRuntime.activeGameId, appRuntime.activeRunScore);
      appRuntime.liveScoreInterval = setInterval(() => {
        if (!appRuntime.activeGameId || appRuntime.activeRunCompleted) {
          stopLiveGameScoreSync();
          return;
        }
        if (document.visibilityState === 'visible') {
          updatePresence(appRuntime.activeGameId, appRuntime.activeRunScore);
        }
      }, 30000);
    }, 120000);
  }

  async function updatePresence(gameId = undefined, gameScore = undefined) {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase || !appRuntime.state?.profile?.id) return;
    const payload = { last_seen_at: new Date().toISOString() };
    if (gameId !== undefined) {
      payload.current_game = gameId;
      if (gameId === null) {
        payload.current_game_score = null;
        stopLiveGameScoreSync();
      } else if (gameScore !== undefined) {
        payload.current_game_score = gameScore;
      } else {
        payload.current_game_score = null;
        startLiveGameScoreSync();
      }
    } else if (gameScore !== undefined) {
      payload.current_game_score = gameScore;
    }
    appRuntime.state.profile.last_seen_at = payload.last_seen_at;
    if (gameId !== undefined) appRuntime.state.profile.current_game = gameId;
    if ('current_game_score' in payload) appRuntime.state.profile.current_game_score = payload.current_game_score;
    try {
      await appRuntime.supabase.from('profiles').update(payload).eq('id', appRuntime.state.profile.id);
    } catch {}
  }

  function startPresenceHeartbeat() {
    clearInterval(appRuntime.presenceInterval);
    updatePresence(null);
    appRuntime.presenceInterval = setInterval(() => {
      if (document.visibilityState === 'visible') updatePresence();
    }, 45000);
    window.addEventListener('pagehide', () => updatePresence(null));
  }

  function formatLastSeen(isoStr) {
    if (!isoStr) return 'Offline';
    const diffSec = Math.floor((Date.now() - Date.parse(isoStr)) / 1000);
    if (diffSec < 90) return 'Online ora';
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return `${mins}m fa`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h fa`;
    const days = Math.floor(hrs / 24);
    if (days === 1) return 'Ieri';
    return new Date(isoStr).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' });
  }

  return {
    stopLiveGameScoreSync,
    startLiveGameScoreSync,
    updatePresence,
    startPresenceHeartbeat,
    formatLastSeen,
  };
}
