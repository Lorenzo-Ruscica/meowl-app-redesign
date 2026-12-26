import { toggleSoundMuted } from '../../games.js';

export function bindGamesAndStreak(appRuntime, appServices) {
    // Mini-Games Hub, Recent Games & Announcements events
    appRuntime.$('games-grid')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-open-game]');
      if (card) appServices.openMiniGame(card.dataset.openGame);
    });
    appRuntime.$('recent-games-list')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-open-game]');
      if (card) appServices.openMiniGame(card.dataset.openGame);
    });
    appRuntime.$('btn-close-announcement')?.addEventListener('click', () => {
      appRuntime.$('announcement-modal')?.classList.add('hidden');
      if (appRuntime.unreadAnnouncements.length) setTimeout(() => appServices.showNextAnnouncement(), 250);
    });
    appRuntime.$('btn-close-game')?.addEventListener('click', appServices.openGameExitPrompt);
    appRuntime.$('btn-gm-restart')?.addEventListener('click', appServices.restartActiveMiniGame);
    appRuntime.$('gm-quick-games')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-switch-game]');
      if (btn) appServices.switchMiniGameFromArena(btn.dataset.switchGame);
    });
    appRuntime.$('gm-exit-resume')?.addEventListener('click', appServices.resumeGameExitPrompt);
    appRuntime.$('gm-exit-save')?.addEventListener('click', appServices.saveFromGameExitPrompt);
    appRuntime.$('gm-exit-finish')?.addEventListener('click', appServices.endAndCloseMiniGame);
    appRuntime.$('btn-ps-close')?.addEventListener('click', appServices.closePausedSessionPrompt);
    appRuntime.$('paused-session-modal')?.addEventListener('click', (e) => {
      if (e.target === appRuntime.$('paused-session-modal')) appServices.closePausedSessionPrompt();
    });
    appRuntime.$('btn-ps-resume')?.addEventListener('click', () => {
      const gId = appRuntime.pendingPausedPromptGameId;
      appServices.closePausedSessionPrompt();
      if (gId) appServices.openMiniGame(gId, null, 'resume');
    });
    appRuntime.$('btn-ps-new')?.addEventListener('click', () => {
      appRuntime.$('ps-step-choose')?.classList.add('hidden');
      appRuntime.$('ps-step-confirm')?.classList.remove('hidden');
    });
    appRuntime.$('btn-ps-back')?.addEventListener('click', () => {
      appRuntime.$('ps-step-confirm')?.classList.add('hidden');
      appRuntime.$('ps-step-choose')?.classList.remove('hidden');
    });
    appRuntime.$('btn-ps-confirm-new')?.addEventListener('click', () => {
      const gId = appRuntime.pendingPausedPromptGameId;
      appServices.closePausedSessionPrompt();
      if (gId) appServices.openMiniGame(gId, null, 'fresh');
    });
    appRuntime.$('game-modal')?.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
    appRuntime.$('game-modal')?.addEventListener('dragstart', (e) => {
      if (e.target.closest('canvas, img')) e.preventDefault();
    });
    appRuntime.$('btn-ignite-fire')?.addEventListener('click', appServices.igniteDailyStreakFire);
    appRuntime.$('streak-fire-modal')?.addEventListener('click', (e) => {
      if (!appRuntime.streakIgnitedInModal && !e.target.closest('#btn-close-streak-fire')) {
        appServices.igniteDailyStreakFire();
      }
    });
    appRuntime.$('btn-close-streak-fire')?.addEventListener('click', () => {
      appRuntime.$('streak-fire-modal')?.classList.add('hidden');
      if (appRuntime.unreadAnnouncements.length > 0) setTimeout(() => appServices.showNextAnnouncement(), 350);
    });
    appRuntime.$('hdr-streak-chip')?.addEventListener('click', appServices.openStreakInfoModal);
    appRuntime.$('hdr-streak-chip')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        appServices.openStreakInfoModal();
      }
    });
    appRuntime.$('btn-close-streak-info')?.addEventListener('click', appServices.closeStreakInfoModal);
    appRuntime.$('streak-info-modal')?.addEventListener('click', (e) => {
      if (e.target === appRuntime.$('streak-info-modal')) {
        appServices.closeStreakInfoModal();
        return;
      }
      const tip = appRuntime.$('si-freeze-tip');
      if (tip && !tip.classList.contains('hidden') && !e.target.closest('#btn-si-freeze-help, #si-freeze-tip')) {
        clearTimeout(appRuntime.freezeTipTimer);
        appRuntime.freezeTipTimer = null;
        tip.classList.add('hidden');
        appRuntime.$('btn-si-freeze-help')?.setAttribute('aria-expanded', 'false');
      }
    });
    appRuntime.$('btn-si-freeze-help')?.addEventListener('click', () => {
      const tip = appRuntime.$('si-freeze-tip');
      const btn = appRuntime.$('btn-si-freeze-help');
      if (!tip) return;
      const willShow = tip.classList.contains('hidden');
      clearTimeout(appRuntime.freezeTipTimer);
      appRuntime.freezeTipTimer = null;
      tip.classList.toggle('hidden', !willShow);
      btn?.setAttribute('aria-expanded', String(willShow));
      if (willShow) {
        appRuntime.freezeTipTimer = setTimeout(() => {
          tip.classList.add('hidden');
          btn?.setAttribute('aria-expanded', 'false');
          appRuntime.freezeTipTimer = null;
        }, 4200);
      }
    });
    appRuntime.$('btn-reveal-streak-lost')?.addEventListener('click', (e) => {
      e.stopPropagation();
      appServices.revealStreakLostAnimation();
    });
    appRuntime.$('streak-lost-modal')?.addEventListener('click', (e) => {
      if (appRuntime.$('streak-lost-modal')?.classList.contains('sl-mystery') && !e.target.closest('#btn-close-streak-lost')) {
        appServices.revealStreakLostAnimation();
      }
    });
    appRuntime.$('btn-close-streak-lost')?.addEventListener('click', () => {
      appRuntime.streakLostTimers.forEach((id) => clearTimeout(id));
      appRuntime.streakLostTimers = [];
      appRuntime.$('streak-lost-modal')?.classList.add('hidden');
      if (appRuntime.pendingAvatarPromptId) {
        appServices.openAvatarPicker(true);
      } else {
        setTimeout(() => appServices.maybeShowPushPermissionModal(), 300);
      }
    });
    appRuntime.$('btn-gm-mute')?.addEventListener('click', () => {
      const muted = toggleSoundMuted();
      appServices.syncArenaMuteUi?.(muted);
      appServices.recordSetting('meowl_sfx_muted_v1');
      appServices.showToast(muted ? 'Audio disattivato' : 'Audio attivo');
    });
}
