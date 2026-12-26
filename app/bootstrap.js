import { getRandomQuote } from '../characters.js';
import { pickCircleMember } from '../arcade-state.js';

// Domain: bootstrap. Cross-domain calls use the injected service registry.
export function createBootstrap(appRuntime, appServices) {
  async function initApp() {
    const cl=appRuntime.$('btn-open-changelog');if(cl)cl.textContent='Meowl v1.0.20 · Changelog';
    appRuntime.$('btn-app-update-reload')?.addEventListener('click', appServices.reloadForAppUpdate);
    if ('serviceWorker' in navigator) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !appRuntime.updateReloadTriggered) {
          appServices.showAppUpdateBanner();
        }
      });
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        appRuntime.swRegistration = reg;
        reg.update?.().catch(() => {});
      }).catch(() => {});
    }
    clearInterval(appRuntime.versionCheckInterval);
    appRuntime.versionCheckInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {appServices.checkAppVersionUpdate();void appServices.refreshSettings();}
    }, 45000);
    setTimeout(appServices.checkAppVersionUpdate, 8000);
    if (navigator.storage?.persist) {
      navigator.storage.persist().catch(() => {});
    }
    window.addEventListener('pagehide', () => {
      if (appRuntime.activeGameId && appServices.canRecordActiveGame() && !appRuntime.activeRunCompleted && appRuntime.activeRunScore > 0) {
        appServices.recordGameScore(appRuntime.activeGameId, appRuntime.activeRunScore);
      }
      appServices.saveDemoState();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        appServices.saveDemoState();
        appServices.stopSnow();
      } else {
        if ((appRuntime.snowEnabled||appRuntime.newYearEnabled) && appRuntime.appMode !== 'admin' && !appRuntime.snowPausedForGame) {
          appServices.startSnow();
        }
        appServices.checkAppVersionUpdate();
        appServices.syncChatAndDuelsBackground();
        void appServices.refreshPausedRuns();
        void appServices.refreshSettings();
      }
    });

    window.addEventListener('online', () => {void appServices.refreshPausedRuns();void appServices.refreshSettings();});
    appServices.enhanceModernSelects();
    appServices.initAppearance();
    appServices.initChristmasTheme();
    appServices.initStandalonePrompt();
    appServices.disableMobileZoom();
    const updatePcBigGameScale = () => {
      const isDesktop = !window.matchMedia('(pointer: coarse)').matches;
      const zoomScale = window.visualViewport?.scale || 1;
      // Su PC con zoom <= 100% e finestra ampia -> ingrandisce automaticamente l'interfaccia di gioco!
      const enableBig = isDesktop && zoomScale <= 1.02 && window.innerWidth >= 1180 && window.innerHeight >= 700;
      document.body.classList.toggle('pc-big-game', enableBig);
    };
    updatePcBigGameScale();
    window.addEventListener('resize', updatePcBigGameScale, { passive: true });
    appServices.bindUIEvents();

    if (!appRuntime.USE_SUPABASE) {
      appRuntime.state = await appServices.loadDemoState();
      const todayD = appRuntime.todayItalyIso();
      if ((appRuntime.state.profile.streak_days || 0) > 0 && appRuntime.state.profile.streak_last_date && appServices.daysBetweenIso(appRuntime.state.profile.streak_last_date, todayD) >= 3) {
        appRuntime.pendingStreakLostCount = appRuntime.state.profile.streak_days;
        appRuntime.state.profile.streak_days = 0;
        appRuntime.state.profile.streak_last_date = null;
        try { localStorage.removeItem(appRuntime.STREAK_CLAIMED_KEY); } catch {}
      }
      appServices.saveDemoState();
      appServices.loadLocalGameScores();
      appRuntime.currentQuote = getRandomQuote(appRuntime.state.profile.avatar_id);
      appServices.updateModePill();
      appServices.renderAll();
      hideAuthScreen();
      if (!appRuntime.state.onboarding_done) {
        appServices.openOnboarding();
      } else {
        appServices.showLauncherScreen();
      }
      return;
    }

    appServices.updateModePill();
    appRuntime.$('btn-logout-or-reset').textContent = 'Esci dall’account';

    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2');
    appRuntime.supabase = createClient(appRuntime.CONFIG.SUPABASE_URL, appRuntime.CONFIG.SUPABASE_ANON_KEY);

    const { data: { session } } = await appRuntime.supabase.auth.getSession();
    if (!session) {
      showAuthScreen();
      return;
    }

    await loadSupabaseData(session.user);
  }

  function showAuthScreen() {
    appRuntime.$('auth-screen').classList.remove('hidden');
    appRuntime.$('app-shell').classList.add('hidden');
  }

  function hideAuthScreen() {
    appRuntime.$('auth-screen').classList.add('hidden');
    appRuntime.$('app-shell').classList.remove('hidden');
  }

  async function loadSupabaseData(user) {
    const { data: profile, error: profErr } = await appRuntime.supabase
      .from('profiles')
      .select('id,username,display_name,avatar_id,streak_days,streak_last_date,onboarding_done,created_at,username_changed_notice,last_seen_at,current_game,current_game_score,chat_hidden,chat_muted_until')
      .eq('id', user.id)
      .single();

    if (profErr || !profile) {
      showAuthScreen();
      appRuntime.$('auth-feedback').textContent = 'Questo username non è autorizzato o il profilo non è disponibile.';
      appRuntime.$('auth-feedback').style.color = '#fda4af';
      await appRuntime.supabase.auth.signOut();
      return;
    }

    if (profile.streak_last_date === appRuntime.todayItalyIso()) {
      try { localStorage.setItem(appRuntime.STREAK_CLAIMED_KEY, appRuntime.todayItalyIso()); } catch {}
    } else {
      try { localStorage.removeItem(appRuntime.STREAK_CLAIMED_KEY); } catch {}
    }
    appRuntime.pendingStreakLostCount = 0;
    if ((profile.streak_days || 0) > 0 && profile.streak_last_date && appServices.daysBetweenIso(profile.streak_last_date, appRuntime.todayItalyIso()) >= 3) {
      appRuntime.pendingStreakLostCount = profile.streak_days;
      profile.streak_days = 0;
      profile.streak_last_date = null;
      try { localStorage.removeItem(appRuntime.STREAK_CLAIMED_KEY); } catch {}
      appRuntime.supabase.from('profiles').update({ streak_days: 0, streak_last_date: null }).eq('id', user.id).then(() => {});
    }

    const [{ data: circle }, { data: wlRows }, { data: chatRows }, { data: myScores }, { data: cfgRows }, { data: appSetRow }] = await Promise.all([
      appRuntime.supabase.rpc('get_circle_leaderboard'),
      appRuntime.supabase.from('whitelist').select('username,is_admin,created_at').order('created_at', { ascending: true }),
      appRuntime.supabase.from('circle_messages').select('*').order('created_at', { ascending: false }).limit(40),
      appRuntime.supabase.from('game_scores').select('game_id,best_score').eq('user_id', user.id),
      appRuntime.supabase.from('game_config').select('game_id,settings'),
      appRuntime.supabase.from('app_settings').select('avatar_prompt_id, push_prompt_id').eq('id', 1).maybeSingle()
    ]);

    appRuntime.pendingAvatarPromptId = null;
    if (appSetRow?.avatar_prompt_id) {
      const promptId = String(appSetRow.avatar_prompt_id);
      const promptMs = Number(promptId) * 1000;
      const createdMs = profile.created_at ? Date.parse(profile.created_at) : 0;
      const existedBeforePrompt = !(Number.isFinite(promptMs) && promptMs > 0) || (createdMs > 0 && createdMs < promptMs);
      if (existedBeforePrompt && localStorage.getItem('meowl_seen_avatar_prompt_' + profile.id) !== promptId) {
        appRuntime.pendingAvatarPromptId = promptId;
      }
    }
    appRuntime.pendingPushPromptId = null;
    if (appSetRow?.push_prompt_id) {
      const pushPromptId = String(appSetRow.push_prompt_id);
      if (localStorage.getItem('meowl_seen_push_prompt_' + profile.id) !== pushPromptId) {
        appRuntime.pendingPushPromptId = pushPromptId;
      }
    }

    appRuntime.gameConfigs = {};
    (cfgRows || []).forEach((r) => { appRuntime.gameConfigs[r.game_id] = r.settings || {}; });

    // Supabase è l'unica fonte di verità: evita che punteggi eliminati dall'Admin risorgano dalla cache locale
    appRuntime.localGameScores = {};
    (myScores || []).forEach((row) => {
      appRuntime.localGameScores[row.game_id] = row.best_score;
    });
    appServices.saveLocalGameScores();

    const myWl = (wlRows || []).find((w) => (w.username || '').toLowerCase() === (profile.username || '').toLowerCase());
    profile.is_admin = Boolean(myWl?.is_admin);
    profile.avatar_id = profile.avatar_id || 'meowl';

    appRuntime.state = {
      onboarding_done: Boolean(profile.onboarding_done) || localStorage.getItem('meowl_live_ob_' + profile.id) === '1',
      profile,
      friends: (circle || []).filter((c) => c.id !== profile.id).map(pickCircleMember),
      whitelist: wlRows || [],
      messages: (chatRows || []).reverse()
    };

    void appServices.attachSettingsAccount(profile.id);
    appRuntime.currentQuote = getRandomQuote(appRuntime.state.profile.avatar_id);
    appServices.enforceAdminDomIsolation();
    if (appRuntime.state.profile.is_admin) await appServices.mountServerGatedAdminUi();
    appServices.renderAll();
    hideAuthScreen();
    void appServices.attachPausedAccount(profile.id,profile.username);
    appServices.subscribeCircleChat();
    appServices.subscribeDuelsRealtime();
    appServices.subscribeAnnouncements();
    appServices.checkUnreadAnnouncements();
    appServices.updateChatInputState();
    // Se l'admin ha rinominato lo username di questo utente, mostragli subito l'avviso "Nuovo username: (...)"!
    if (profile.username_changed_notice) {
      const newU = profile.username_changed_notice;
      appRuntime.unreadAnnouncements.unshift({
        id: 'rename_' + newU + '_' + Date.now(),
        title: `Nuovo username: ${newU}`,
        body: `Un admin ha aggiornato il tuo username di accesso in "${newU}". Usalo al prossimo login insieme alla tua password!`,
        author_name: 'Sistema',
        author_avatar: 'meowl',
        created_at: new Date().toISOString()
      });
      appRuntime.supabase.from('profiles').update({ username_changed_notice: null }).eq('id', profile.id).then(() => {});
    }
    appServices.startPresenceHeartbeat();
    appServices.startCommunitySyncLoop();
    appServices.loadMyDuels();
    appServices.syncExistingPushSubscriptionToDb(true);
    if (!appRuntime.state.onboarding_done) {
      appServices.openOnboarding();
    } else {
      appServices.showLauncherScreen();
    }
  }

  return {
    initApp,
    showAuthScreen,
    hideAuthScreen,
    loadSupabaseData,
  };
}
