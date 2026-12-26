
export function bindNavigation(appRuntime, appServices) {
    const switchView = (target, slideDir = null) => {
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === target));
      document.querySelectorAll('.view').forEach((v) => {
        const isActive = v.id === `view-${target}`;
        v.classList.remove('slide-from-left', 'slide-from-right');
        v.classList.toggle('active', isActive);
        if (isActive && slideDir) {
          void v.offsetWidth;
          v.classList.add(slideDir === 'right' ? 'slide-from-right' : 'slide-from-left');
        }
      });
      if (target === 'settings') void appServices.refreshSettings();
      if (target === 'leaderboard') appServices.loadGameLeaderboard(appRuntime.selectedLbGameId);
      if (target === 'duels') {
        appServices.loadMyDuels();
        clearTimeout(appRuntime.duelsReadTimer);
        appRuntime.duelsReadTimer = setTimeout(appServices.markDuelsOutcomesRead, 1400);
      }
      if (target === 'friends') {
        appServices.scrollChatToBottom();
        appServices.updateChatMentionBadges();
        appServices.updateChatInputState();
        if (appServices.getUnreadMentionCount() > 0) {
          clearTimeout(appRuntime.chatMentionReadTimer);
          appRuntime.chatMentionReadTimer = setTimeout(appServices.markChatMentionsRead, 2200);
        }
      }
    };

    appRuntime.$('bottom-nav')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-btn');
      if (btn) switchView(btn.dataset.view);
    });

    // iOS-style horizontal swipe navigation between visible tabs (Giochi <-> Cerchia <-> Impostazioni)
    let swStartX = 0;
    let swStartY = 0;
    let swIgnore = false;
    const mainContent = document.querySelector('.main-content');
    mainContent?.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { swIgnore = true; return; }
      const t = e.target;
      const modalOpen = Boolean(document.querySelector('.modal-backdrop:not(.hidden), .launcher-screen:not(.hidden)'));
      swIgnore = modalOpen || Boolean(t.closest('.filter-row, input, textarea, select, canvas'));
      swStartX = e.touches[0].clientX;
      swStartY = e.touches[0].clientY;
    }, { passive: true });

    mainContent?.addEventListener('touchend', (e) => {
      if (swIgnore || !e.changedTouches?.length) return;
      const dx = e.changedTouches[0].clientX - swStartX;
      const dy = e.changedTouches[0].clientY - swStartY;
      if (Math.abs(dx) < 58 || Math.abs(dx) < Math.abs(dy) * 1.45) return;

      const visibleTabs = Array.from(document.querySelectorAll('.nav-btn'))
        .filter((b) => getComputedStyle(b).display !== 'none')
        .map((b) => b.dataset.view);
      const activeBtn = document.querySelector('.nav-btn.active');
      const curIdx = visibleTabs.indexOf(activeBtn?.dataset.view);
      if (curIdx === -1) return;

      if (dx < 0 && curIdx < visibleTabs.length - 1) {
        switchView(visibleTabs[curIdx + 1], 'right');
      } else if (dx > 0 && curIdx > 0) {
        switchView(visibleTabs[curIdx - 1], 'left');
      }
    }, { passive: true });

    appRuntime.$('games-avatar-img')?.addEventListener('click', () => {
      appServices.cycleQuote();
    });

    // Launcher events (tutti gli utenti, inclusi admin, entrano in Giochi con tap/tasto)
    appRuntime.$('launcher-screen')?.addEventListener('click', () => {
      appServices.dismissLauncherAndEnter('games');
    });
    window.addEventListener('keydown', () => {
      const scr = appRuntime.$('launcher-screen');
      if (!scr || scr.classList.contains('hidden')) return;
      appServices.dismissLauncherAndEnter('games');
    });

}
