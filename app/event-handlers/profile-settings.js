import { toggleSoundMuted } from '../../games.js';

export function bindProfileSettings(appRuntime, appServices, {openMeowlConfirm,handleMeowlConfirmClick}) {
    appRuntime.$('btn-games-avatar-modal')?.addEventListener('click', () => {
      appServices.openAvatarPicker(false);
    });

    appRuntime.$('btn-close-avatar-modal').addEventListener('click', () => appRuntime.$('avatar-modal').classList.add('hidden'));
    appRuntime.$('avatar-grid').addEventListener('click', (e) => {
      const opt = e.target.closest('[data-avatar]');
      if (opt) appServices.previewAvatarInModal(opt.dataset.avatar, true);
    });
    appRuntime.$('btn-confirm-avatar').addEventListener('click', appServices.confirmSelectedAvatar);

    // Onboarding events
    appRuntime.$('ob-avatar-grid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ob-avatar]');
      if (!btn) return;
      appRuntime.obAvatar = btn.dataset.obAvatar;
      document.querySelectorAll('#ob-avatar-grid .avatar-option').forEach((el) => {
        const isThis = el === btn;
        el.classList.toggle('selected', isThis);
        el.classList.remove('just-picked');
        if (isThis) {
          void el.offsetWidth;
          el.classList.add('just-picked');
        }
      });
      appServices.updateOnboardingAvatarPreview(appRuntime.obAvatar, true);
    });
    appRuntime.$('pinned-game-slot')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-game]');
      if (btn) appServices.openMiniGame(btn.dataset.openGame);
    });
    appRuntime.$('ob-fav-game-grid')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ob-fav]');
      if (!btn) return;
      appRuntime.obFavGame = btn.dataset.obFav;
      document.querySelectorAll('#ob-fav-game-grid .ob-fav-opt').forEach((el) => {
        el.classList.toggle('selected', el === btn);
      });
    });
    appRuntime.$('ob-name-input')?.addEventListener('input', appServices.updateOnboardingNameState);
    appRuntime.$('btn-ob-next-1')?.addEventListener('click', () => {
      const val = appRuntime.$('ob-name-input').value.trim();
      if (val.length < 2) {
        appServices.showToast('Inserisci il tuo nome (almeno 2 caratteri)');
        appRuntime.$('ob-name-input').focus();
        return;
      }
      appServices.goOnboardingStep(2);
    });
    appRuntime.$('btn-ob-back-2')?.addEventListener('click', () => appServices.goOnboardingStep(1));
    appRuntime.$('btn-ob-next-2')?.addEventListener('click', () => appServices.goOnboardingStep(3));
    appRuntime.$('btn-ob-back-3')?.addEventListener('click', () => appServices.goOnboardingStep(2));
    appRuntime.$('btn-ob-finish')?.addEventListener('click', appServices.finishOnboarding);
    appRuntime.$('btn-rerun-onboarding').addEventListener('click', () => openMeowlConfirm('onboarding_1'));
    appRuntime.$('btn-mc-cancel')?.addEventListener('click', () => {
      appRuntime.meowlConfirmAction = null;
      appRuntime.$('meowl-confirm-modal').classList.add('hidden');
    });
    appRuntime.$('btn-mc-confirm')?.addEventListener('click', handleMeowlConfirmClick);
    appRuntime.$('btn-xw-yes')?.addEventListener('click', () => {
      try { localStorage.setItem(appRuntime.XMAS_PROMPT_SEEN_KEY, '1'); } catch {}
      appServices.setNewYearTheme(true);
      appRuntime.$('xmas-welcome-modal')?.classList.add('hidden');
      appServices.showToast('Tema Capodanno attivato!');
      if (appRuntime.pendingAvatarPromptId) setTimeout(() => appServices.openAvatarPicker(true), 220);
      else setTimeout(() => appServices.maybeShowPushPermissionModal(), 320);
    });
    appRuntime.$('btn-xw-no')?.addEventListener('click', () => {
      try { localStorage.setItem(appRuntime.XMAS_PROMPT_SEEN_KEY, '1'); } catch {}
      appServices.setNewYearTheme(false);
      appRuntime.$('xmas-welcome-modal')?.classList.add('hidden');
      appServices.showToast('Puoi attivare il tema Capodanno in Impostazioni');
      if (appRuntime.pendingAvatarPromptId) setTimeout(() => appServices.openAvatarPicker(true), 220);
      else setTimeout(() => appServices.maybeShowPushPermissionModal(), 320);
    });

    appRuntime.$('btn-toggle-battery')?.addEventListener('click', () => {
      appRuntime.batterySaverEnabled = !appRuntime.batterySaverEnabled;
      try { localStorage.setItem(appRuntime.BATTERY_PREF_KEY, appRuntime.batterySaverEnabled ? '1' : '0'); } catch {}
      appServices.recordSetting(appRuntime.BATTERY_PREF_KEY);
      appServices.applyAppearance();
      if (!appRuntime.batterySaverEnabled && (appRuntime.snowEnabled||appRuntime.newYearEnabled) && appRuntime.appMode !== 'admin') appServices.startSnow();
      appServices.showToast(appRuntime.batterySaverEnabled ? 'Risparmio Batteria attivato' : 'Modalità Fluida 120fps attiva');
    });
    appRuntime.$('btn-toggle-sfx')?.addEventListener('click', () => {
      const muted = toggleSoundMuted();
      appServices.recordSetting('meowl_sfx_muted_v1');
      appServices.applyAppearance();
      appServices.showToast(muted ? 'Effetti sonori disattivati' : 'Effetti sonori attivati');
    });
    Object.keys(appRuntime.QOL_PREFS).forEach((id) => appRuntime.$(appRuntime.QOL_PREFS[id].btn)?.addEventListener('click', () => appServices.toggleQol(id)));
    appRuntime.$('btn-toggle-cheers')?.addEventListener('click', () => {
      appRuntime.gameCheersEnabled = !appRuntime.gameCheersEnabled;
      try { localStorage.setItem(appRuntime.GAME_CHEERS_PREF_KEY, appRuntime.gameCheersEnabled ? '1' : '0'); } catch {}
      appServices.recordSetting(appRuntime.GAME_CHEERS_PREF_KEY);
      appServices.applyAppearance();
      appServices.showToast(appRuntime.gameCheersEnabled ? 'Dialoghi Avatar nei giochi attivi' : 'Dialoghi Avatar nei giochi spenti');
    });
    appRuntime.$('btn-toggle-push')?.addEventListener('click', async () => {
      const isOn = appRuntime.$('btn-toggle-push')?.classList.contains('on');
      if (isOn) await appServices.disableStreakPush();
      else await appServices.enableStreakPush();
    });
    appRuntime.$('btn-toggle-push-noon')?.addEventListener('click', () => appServices.togglePushSlotPref('noon'));
    appRuntime.$('btn-toggle-push-urgent')?.addEventListener('click', () => appServices.togglePushSlotPref('urgent'));
    appRuntime.$('btn-test-push-noon')?.addEventListener('click', () => appServices.sendTestPush('noon'));
    appRuntime.$('btn-test-push-urgent')?.addEventListener('click', () => appServices.sendTestPush('urgent'));
    appRuntime.$('btn-push-optin-yes')?.addEventListener('click', () => appServices.enableStreakPush());
    appRuntime.$('btn-push-optin-no')?.addEventListener('click', () => {
      try { localStorage.setItem(appRuntime.PUSH_PROMPT_SEEN_KEY, '1'); } catch {}
      appRuntime.$('push-optin-banner')?.classList.add('hidden');
    });
    appRuntime.$('btn-push-modal-allow')?.addEventListener('click', async () => {
      const mode = appRuntime.$('btn-push-modal-allow')?.dataset?.mode || 'enable';
      try {
        localStorage.setItem(appRuntime.PUSH_MODAL_SEEN_KEY, '1');
        if (appRuntime.pendingPushPromptId && appRuntime.state?.profile?.id) {
          localStorage.setItem('meowl_seen_push_prompt_' + appRuntime.state.profile.id, appRuntime.pendingPushPromptId);
        }
      } catch {}
      appRuntime.pendingPushPromptId = null;
      appRuntime.$('push-permission-modal')?.classList.add('hidden');
      if (mode !== 'ios-info') {
        await appServices.enableStreakPush();
      }
    });
    appRuntime.$('btn-push-modal-later')?.addEventListener('click', () => {
      try {
        localStorage.setItem(appRuntime.PUSH_MODAL_SEEN_KEY, '1');
        if (appRuntime.pendingPushPromptId && appRuntime.state?.profile?.id) {
          localStorage.setItem('meowl_seen_push_prompt_' + appRuntime.state.profile.id, appRuntime.pendingPushPromptId);
        }
      } catch {}
      appRuntime.pendingPushPromptId = null;
      appRuntime.$('push-permission-modal')?.classList.add('hidden');
    });
    appRuntime.$('btn-settings-change-avatar')?.addEventListener('click', () => {
      appServices.openAvatarPicker(false);
    });
    appRuntime.$('quick-profile-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newName = (appRuntime.$('quick-name-input')?.value || '').trim();
      if (newName.length < 2) {
        appServices.showToast('Inserisci almeno 2 caratteri');
        return;
      }
      appRuntime.state.profile.display_name = newName;
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        await appRuntime.supabase.from('profiles').update({ display_name: newName }).eq('id', appRuntime.state.profile.id);
      } else {
        appServices.saveDemoState();
      }
      appServices.showToast('Nome aggiornato!');
      appServices.renderAll();
    });

    appRuntime.$('btn-toggle-newyear')?.addEventListener('click',appServices.toggleNewYearTheme);
    appRuntime.$('btn-toggle-christmas').addEventListener('click', appServices.toggleChristmasTheme);
    appRuntime.$('btn-toggle-xmas-minimal')?.addEventListener('click', appServices.toggleXmasMinimalLights);
    appRuntime.$('btn-toggle-liquid')?.addEventListener('click', appServices.toggleLiquidGlass);
    appRuntime.$('btn-ob-liquid-toggle')?.addEventListener('click', appServices.toggleLiquidGlass);
    appRuntime.$('btn-toggle-static-colors')?.addEventListener('click', appServices.toggleStaticColors);
    appRuntime.$('btn-ob-static-toggle')?.addEventListener('click', appServices.toggleStaticColors);
    document.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-accent-pick]');
      if (sw) appServices.setAccentColor(sw.dataset.accentPick);
    });
    appRuntime.$('btn-a2hs-install')?.addEventListener('click', async () => {
      if (!appRuntime.deferredInstallPrompt) return;
      appRuntime.deferredInstallPrompt.prompt();
      const { outcome } = await appRuntime.deferredInstallPrompt.userChoice;
      appRuntime.deferredInstallPrompt = null;
      if (outcome === 'accepted') appServices.hideA2hsGate(true);
    });

}
