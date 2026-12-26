import { getCharacter, CHARACTER_LIST, getRandomQuote } from '../characters.js';
import { icon } from '../icons.js';
import { GAMES_CATALOG } from '../game-catalog.js';

// Domain: profile. Cross-domain calls use the injected service registry.
export function createProfile(appRuntime, appServices) {
  function openOnboarding() {
    appRuntime.obAvatar = appRuntime.state.profile.avatar_id || 'meowl';
    appRuntime.obFavGame = (localStorage.getItem(appRuntime.FAV_GAME_KEY)==='bowling'?'blockblast':localStorage.getItem(appRuntime.FAV_GAME_KEY)) || 'blockblast';
    appRuntime.$('ob-name-input').value = appRuntime.state.profile.display_name === 'Tu' ? '' : appRuntime.state.profile.display_name;
    renderOnboardingContent();
    updateOnboardingNameState();
    updateOnboardingAvatarPreview(appRuntime.obAvatar, false);
    goOnboardingStep(1);
    appRuntime.$('onboarding-modal').classList.remove('hidden');
  }

  function updateOnboardingAvatarPreview(avatarId, animate = true) {
    const char = getCharacter(avatarId);
    const box = appRuntime.$('ob-avatar-preview');
    if (!box) return;
    appRuntime.$('obp-img').src = char.img;
    appRuntime.$('obp-name').textContent = char.name;
    appRuntime.$('obp-quote').textContent = char.welcome || char.quotes[0];
    if (animate) {
      box.classList.remove('preview-pop');
      void box.offsetWidth;
      box.classList.add('preview-pop');
    }
  }

  function updateOnboardingNameState() {
    const val = (appRuntime.$('ob-name-input')?.value || '').trim();
    const counterEl = appRuntime.$('ob-name-counter');
    const next1 = appRuntime.$('btn-ob-next-1');
    if (!counterEl || !next1) return;
    if (val.length >= 2) {
      counterEl.textContent = 'Pronto';
      counterEl.classList.add('valid');
      next1.disabled = false;
    } else {
      counterEl.textContent = 'Minimo 2 caratteri';
      counterEl.classList.remove('valid');
      next1.disabled = true;
    }
  }

  function goOnboardingStep(step) {
    appRuntime.$('ob-step-label').textContent = `${step} / 3`;
    [1, 2, 3].forEach((n) => {
      appRuntime.$(`ob-step-${n}`)?.classList.toggle('hidden', n !== step);
    });
    document.querySelectorAll('.ob-dot').forEach((d) => {
      d.classList.toggle('active', Number(d.dataset.dot) <= step);
    });
  }

  function renderOnboardingContent() {
    appRuntime.$('ob-avatar-grid').innerHTML = CHARACTER_LIST.map((c) => `
      <button type="button" class="avatar-option ${c.id === appRuntime.obAvatar ? 'selected' : ''}" data-ob-avatar="${c.id}">
        <span class="avatar-check-badge">${icon('check', 13)}</span>
        <img src="${c.img}" alt="${appServices.escapeHtml(c.name)}" />
        <strong>${appServices.escapeHtml(c.name)}</strong>
        <span>${appServices.escapeHtml(c.tagline)}</span>
      </button>
    `).join('');

    const favGrid = appRuntime.$('ob-fav-game-grid');
    if (favGrid) {
      favGrid.innerHTML = GAMES_CATALOG.map((g) => `
        <button type="button" class="ob-fav-opt ${g.id === appRuntime.obFavGame ? 'selected' : ''}" data-ob-fav="${g.id}" style="--game-accent:${g.accent};">
          <span class="game-ico-badge sm">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${g.svg}</svg>
          </span>
          <div>
            <strong>${g.name}</strong>
            <span>${appServices.gameCatLabel(g)}</span>
          </div>
        </button>
      `).join('');
    }
  }

  async function finishOnboarding() {
    const chosenName = appRuntime.$('ob-name-input').value.trim() || appRuntime.state.profile.display_name || 'Tu';
    appRuntime.state.profile.display_name = chosenName;
    appRuntime.state.profile.avatar_id = appRuntime.obAvatar;
    appRuntime.state.onboarding_done = true;
    appRuntime.currentQuote = getRandomQuote(appRuntime.obAvatar);

    try { localStorage.setItem(appRuntime.FAV_GAME_KEY, appRuntime.obFavGame); } catch {}
    appServices.recordSetting(appRuntime.FAV_GAME_KEY);

    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      localStorage.setItem('meowl_live_ob_' + appRuntime.state.profile.id, '1');
      await appRuntime.supabase.from('profiles').update({
        display_name: chosenName,
        avatar_id: appRuntime.obAvatar,
        onboarding_done: true
      }).eq('id', appRuntime.state.profile.id);
    } else {
      appServices.saveDemoState();
    }

    appRuntime.$('onboarding-modal').classList.add('hidden');
    appServices.showToast(`Profilo pronto! ${appServices.getGameNameById(appRuntime.obFavGame)} fissato in cima!`);
    renderAll();
    showLauncherScreen();
  }

  function isTouchMobileDevice() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') ||
      (navigator.maxTouchPoints > 1 && window.innerWidth <= 1024);
  }

  function showLauncherScreen() {
    const screen = appRuntime.$('launcher-screen');
    screen?.classList.add('hidden');
    if (!appRuntime.state?.profile) return;
    appRuntime.launcherDismissed = true;
    setAppMode('games');
    if (appRuntime.pendingStreakLostCount > 0) {
      const lost = appRuntime.pendingStreakLostCount;
      appRuntime.pendingStreakLostCount = 0;
      appServices.openStreakLostModal(lost);
    } else if (appRuntime.pendingAvatarPromptId) {
      openAvatarPicker(true);
    } else {
      setTimeout(() => appServices.maybeShowPushPermissionModal(), 350);
    }
    clearTimeout(appRuntime.offlineAnnTimer);
    if (appRuntime.unreadAnnouncements.length > 0) {
      appRuntime.offlineAnnTimer = setTimeout(() => appServices.showNextAnnouncement(), 15000);
    }
  }

  function openAvatarPicker(isShowcase = false) {
    renderAvatarModal();
    const titleEl = appRuntime.$('avatar-modal-title');
    const bannerEl = appRuntime.$('avatar-modal-banner');
    if (isShowcase) {
      if (titleEl) titleEl.textContent = 'Nuovi avatar';
      bannerEl?.classList.remove('hidden');
      if (appRuntime.pendingAvatarPromptId && appRuntime.state?.profile?.id) {
        try {
          localStorage.setItem('meowl_seen_avatar_prompt_' + appRuntime.state.profile.id, appRuntime.pendingAvatarPromptId);
        } catch {}
      }
      appRuntime.pendingAvatarPromptId = null;
    } else {
      if (titleEl) titleEl.textContent = 'Avatar';
      bannerEl?.classList.add('hidden');
    }
    appRuntime.$('avatar-modal')?.classList.remove('hidden');
  }

  function dismissLauncherAndEnter(mode) {
    const isAdmin = Boolean(appRuntime.state?.profile?.is_admin);
    const chosen = isAdmin && mode === 'admin' ? 'admin' : 'games';
    appRuntime.launcherDismissed = true;
    setAppMode(chosen);
    const screen = appRuntime.$('launcher-screen');
    if (!screen || screen.classList.contains('hidden')) return;
    screen.classList.add('closing');
    setTimeout(() => {
      screen.classList.add('hidden');
      const showingXmas = chosen === 'games' && !appRuntime.newYearEnabled && localStorage.getItem(appRuntime.XMAS_PROMPT_SEEN_KEY) !== '1';
      if (showingXmas) {
        const char = getCharacter(appRuntime.state?.profile?.avatar_id || 'meowl');
        if (appRuntime.$('xw-avatar')) appRuntime.$('xw-avatar').src = char.img;
        appRuntime.$('xmas-welcome-modal')?.classList.remove('hidden');
      } else if (chosen === 'games' && appRuntime.pendingStreakLostCount > 0) {
        const lost = appRuntime.pendingStreakLostCount;
        appRuntime.pendingStreakLostCount = 0;
        appServices.openStreakLostModal(lost);
      } else if (chosen === 'games' && appRuntime.pendingAvatarPromptId) {
        openAvatarPicker(true);
      } else if (chosen === 'games') {
        setTimeout(() => appServices.maybeShowPushPermissionModal(), 350);
      }
      // Se il player era offline e ha annunci in coda, mostrali SOLO dopo 15s dal "clicca per iniziare"
      clearTimeout(appRuntime.offlineAnnTimer);
      if (appRuntime.unreadAnnouncements.length > 0) {
        appRuntime.offlineAnnTimer = setTimeout(() => appServices.showNextAnnouncement(), 15000);
      }
    }, 260);
  }

  function setAppMode(mode) {
    const isAdmin = Boolean(appRuntime.state?.profile?.is_admin);
    const clean = isAdmin && mode === 'admin' ? 'admin' : 'games';
    appRuntime.appMode = clean;
    document.body.classList.toggle('mode-games', clean === 'games');
    document.body.classList.toggle('mode-admin', clean === 'admin');

    const brandName = document.querySelector('.brand-name');
    if (brandName) {
      brandName.textContent = clean === 'admin' ? 'Admin' : 'Meowl';
    }

    const quickModes = appRuntime.$('admin-quick-modes');
    if (quickModes) {
      quickModes.classList.toggle('hidden', !isAdmin);
      quickModes.querySelectorAll('[data-quick-mode]').forEach((b) => {
        b.classList.toggle('btn-primary', b.dataset.quickMode === clean);
        b.classList.toggle('btn-ghost', b.dataset.quickMode !== clean);
      });
    }

    // Modalità Natalizia attiva su Giochi, Cerchia, Classifica e Impostazioni (spenta solo in Admin)
    appServices.updateModePill();
    if ((appRuntime.snowEnabled||appRuntime.newYearEnabled) && clean !== 'admin') appServices.startSnow();
    else appServices.stopSnow();

    const defaultView = clean === 'admin' ? 'admin' : 'games';
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === defaultView));
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${defaultView}`));

    if (clean === 'admin') appServices.loadAdminPanelData();
  }

  function previewAvatarInModal(avatarId, animate = true) {
    const sameAvatar = appRuntime.pendingAvatarId === avatarId;
    appRuntime.pendingAvatarId = avatarId;
    const char = getCharacter(avatarId);
    appRuntime.pendingAvatarQuote = getRandomQuote(avatarId, sameAvatar ? appRuntime.pendingAvatarQuote : '');

    document.querySelectorAll('#avatar-grid .avatar-option').forEach((el) => {
      const isThis = el.dataset.avatar === avatarId;
      el.classList.toggle('selected', isThis);
      el.classList.remove('just-picked');
      if (isThis && animate) {
        void el.offsetWidth;
        el.classList.add('just-picked');
      }
    });

    const box = appRuntime.$('avatar-modal-preview');
    if (box) {
      appRuntime.$('amp-img').src = char.img;
      appRuntime.$('amp-name').textContent = char.name;
      appRuntime.$('amp-quote').textContent = appRuntime.pendingAvatarQuote;
      if (animate) {
        box.classList.remove('preview-pop');
        void box.offsetWidth;
        box.classList.add('preview-pop');
      }
    }
    const confirmBtn = appRuntime.$('btn-confirm-avatar');
    if (confirmBtn) confirmBtn.textContent = `Conferma`;
  }

  async function confirmSelectedAvatar() {
    const avatarId = appRuntime.pendingAvatarId || appRuntime.state.profile.avatar_id;
    appRuntime.state.profile.avatar_id = avatarId;
    appRuntime.currentQuote = appRuntime.pendingAvatarQuote || getRandomQuote(avatarId);

    if (appRuntime.USE_SUPABASE) {
      await appRuntime.supabase.from('profiles').update({ avatar_id: avatarId }).eq('id', appRuntime.state.profile.id);
    } else {
      appServices.saveDemoState();
    }

    const char = getCharacter(avatarId);
    appRuntime.$('avatar-modal').classList.add('hidden');
    appServices.showToast(`Avatar cambiato in ${char.name}`);
    renderAll();
    const heroImg = appRuntime.$('games-avatar-img');
    if (heroImg) {
      heroImg.classList.remove('hero-avatar-swap');
      void heroImg.offsetWidth;
      heroImg.classList.add('hero-avatar-swap');
    }
  }

  function cycleQuote() {
    appRuntime.currentQuote = getRandomQuote(appRuntime.state.profile.avatar_id, appRuntime.currentQuote);
    const qEl = appRuntime.$('games-char-quote');
    const imgEl = appRuntime.$('games-avatar-img');
    if (!qEl || !imgEl) return;
    qEl.textContent = appRuntime.currentQuote;
    qEl.classList.remove('quote-swap');
    void qEl.offsetWidth;
    qEl.classList.add('quote-swap');

    imgEl.classList.remove('avatar-boop');
    void imgEl.offsetWidth;
    imgEl.classList.add('avatar-boop');
  }

  function renderAll() {
    if (!appRuntime.state) return;
    renderHeaderAndHero();
    appServices.renderPinnedGame();
    appServices.renderRecentGames();
    appServices.renderGamesGrid();
    appServices.renderFriends();
    appServices.renderCircleChat(true);
    appServices.renderWhitelist();
    appServices.syncPushUi();
    appServices.maybeShowPushOptinBanner();
  }

  function renderHeaderAndHero() {
    const p = appRuntime.state.profile;
    const char = getCharacter(p.avatar_id);

    if (appRuntime.$('hdr-avatar-mini')) appRuntime.$('hdr-avatar-mini').src = char.img;
    if (appRuntime.$('update-banner-avatar')) appRuntime.$('update-banner-avatar').src = char.img;
    if (appRuntime.$('greeting-text')) appRuntime.$('greeting-text').textContent = p.display_name;
    if (appRuntime.$('pp-avatar')) appRuntime.$('pp-avatar').src = char.img;
    if (appRuntime.$('pp-display-name')) appRuntime.$('pp-display-name').textContent = p.display_name;
    if (appRuntime.$('pp-username')) {
      const uname = p.username || 'demo';
      appRuntime.$('pp-username').textContent = `@${uname}`;
    }
    if (appRuntime.$('pp-admin-badge')) appRuntime.$('pp-admin-badge').classList.toggle('hidden', !p.is_admin);
    if (appRuntime.$('btn-logout-or-reset')) {
      appRuntime.$('btn-logout-or-reset').textContent = appRuntime.USE_SUPABASE ? 'Esci' : 'Reset demo';
    }
    if (appRuntime.$('quick-name-input')) appRuntime.$('quick-name-input').value = p.display_name;
    const streakVal = p.streak_days || 0;
    appRuntime.$('hdr-streak').textContent = String(streakVal);
    const streakChip = appRuntime.$('hdr-streak-chip');
    if (streakChip) {
      const lit = appServices.isStreakLitToday();
      streakChip.classList.toggle('hidden', streakVal <= 0);
      streakChip.classList.toggle('streak-lit', lit);
      streakChip.classList.toggle('streak-unlit', !lit);
    }

    if (!appRuntime.currentQuote) appRuntime.currentQuote = getRandomQuote(char.id);
    if (appRuntime.$('games-avatar-img')) appRuntime.$('games-avatar-img').src = char.img;
    if (appRuntime.$('games-player-name')) appRuntime.$('games-player-name').textContent = p.display_name;
    if (appRuntime.$('games-username-pill')) {
      const uname = p.username || 'demo';
      appRuntime.$('games-username-pill').textContent = `@${uname}`;
    }
    if (appRuntime.$('games-char-quote')) appRuntime.$('games-char-quote').textContent = appRuntime.currentQuote;
    const totalArcade = appServices.calcTotalArcadeScore();
    if (appRuntime.$('games-total-score')) appRuntime.$('games-total-score').textContent = `${totalArcade} pt`;
    if (appRuntime.$('hdr-arcade-score')) appRuntime.$('hdr-arcade-score').textContent = `${totalArcade} pt`;
    if (appRuntime.$('games-played-count')) appRuntime.$('games-played-count').textContent = `${Object.keys(appRuntime.localGameScores).length} / ${GAMES_CATALOG.length}`;
    if (appRuntime.$('games-streak-val')) appRuntime.$('games-streak-val').textContent = streakVal > 0 ? String(streakVal) : '—';
  }

  function renderAvatarModal() {
    const currentId = appRuntime.state.profile.avatar_id;
    appRuntime.pendingAvatarId = currentId;
    appRuntime.$('avatar-grid').innerHTML = CHARACTER_LIST.map((c) => `
      <button class="avatar-option ${c.id === currentId ? 'selected' : ''}" data-avatar="${c.id}">
        <span class="avatar-check-badge">${icon('check', 13)}</span>
        <img src="${c.img}" alt="${appServices.escapeHtml(c.name)}" />
        <strong>${appServices.escapeHtml(c.name)}</strong>
        <span>${appServices.escapeHtml(c.tagline)}</span>
      </button>
    `).join('');
    previewAvatarInModal(currentId, false);
  }

  return {
    openOnboarding,
    updateOnboardingAvatarPreview,
    updateOnboardingNameState,
    goOnboardingStep,
    renderOnboardingContent,
    finishOnboarding,
    isTouchMobileDevice,
    showLauncherScreen,
    openAvatarPicker,
    dismissLauncherAndEnter,
    setAppMode,
    previewAvatarInModal,
    confirmSelectedAvatar,
    cycleQuote,
    renderAll,
    renderHeaderAndHero,
    renderAvatarModal,
  };
}
