import { cleanUsername } from '../arcade-state.js';
import { icon } from '../icons.js';
import { GAMES_CATALOG } from '../game-catalog.js';
import { getCharacter } from '../characters.js';

// Domain: admin. Cross-domain calls use the injected service registry.
export function createAdmin(appRuntime, appServices) {
  function enforceAdminDomIsolation() {
    if (appRuntime.state?.profile?.is_admin) return;
    ['view-admin', 'admin-quick-modes', 'whitelist-card', 'pp-admin-badge'].forEach((id) => {
      appRuntime.$(id)?.remove();
    });
    document.querySelectorAll('.admin-only-nav').forEach((el) => el.remove());
    appRuntime.adminUiMounted = false;
    appRuntime.adminEventsBound = false;
  }

  async function mountServerGatedAdminUi() {
    if (!appRuntime.state?.profile?.is_admin || !appRuntime.USE_SUPABASE || !appRuntime.supabase || appRuntime.adminUiMounted) return;
    try {
      const { data: { session } } = await appRuntime.supabase.auth.getSession();
      if (!session?.access_token) return;
      const res = await fetch('/api/admin-ui', {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: 'no-store'
      });
      if (!res.ok) return;
      const payload = await res.json();
      if (!payload?.sectionHtml) return;

      const ppHead = document.querySelector('#profile-popover .pp-head');
      if (ppHead && !appRuntime.$('pp-admin-badge') && payload.badgeHtml) {
        ppHead.insertAdjacentHTML('beforeend', payload.badgeHtml);
      }

      const logoutBtn = appRuntime.$('btn-logout-or-reset');
      if (logoutBtn && !appRuntime.$('admin-quick-modes') && payload.quickModesHtml) {
        logoutBtn.insertAdjacentHTML('beforebegin', payload.quickModesHtml);
      }

      const gamesView = appRuntime.$('view-games');
      if (gamesView && !appRuntime.$('view-admin') && payload.sectionHtml) {
        gamesView.insertAdjacentHTML('afterend', payload.sectionHtml);
      }

      const bottomNav = appRuntime.$('bottom-nav');
      if (bottomNav && !bottomNav.querySelector('.admin-only-nav') && payload.navBtnHtml) {
        bottomNav.insertAdjacentHTML('afterbegin', payload.navBtnHtml);
      }

      appServices.enhanceModernSelects();
      bindAdminPanelEvents();
      setupAdminAccordions();
      appRuntime.adminUiMounted = true;
      renderWhitelist();
      appServices.renderHeaderAndHero();
      appServices.setAppMode(appRuntime.appMode);
    } catch {}
  }

  function setupAdminAccordions() {
    const view = appRuntime.$('view-admin');
    if (!view) return;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(appRuntime.ADMIN_ACC_KEY) || '{}') || {}; } catch {}
    const chev = '<svg class="ico adm-acc-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    view.querySelectorAll(':scope > .section-card').forEach((card) => {
      if (card.dataset.accInit === '1' || card.querySelector(':scope > .admin-scores-toggle')) return;
      const head = card.querySelector(':scope > .section-header');
      if (!head) return;
      card.dataset.accInit = '1';
      card.dataset.accKey = (head.querySelector('h2')?.textContent || '').trim().slice(0, 40);
      const body = document.createElement('div');
      body.className = 'adm-acc-body';
      while (head.nextSibling) body.appendChild(head.nextSibling);
      card.appendChild(body);
      head.classList.add('adm-acc-head');
      head.setAttribute('role', 'button');
      head.tabIndex = 0;
      head.insertAdjacentHTML('beforeend', chev);
      card.classList.add('adm-acc-card');
      const open = saved[card.dataset.accKey] === true;
      card.classList.toggle('is-collapsed', !open);
      head.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if (view.dataset.accBound === '1') return;
    view.dataset.accBound = '1';
    const toggle = (head) => {
      const card = head.closest('.adm-acc-card');
      if (!card) return;
      const collapsed = card.classList.toggle('is-collapsed');
      head.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      try {
        const map = JSON.parse(localStorage.getItem(appRuntime.ADMIN_ACC_KEY) || '{}') || {};
        map[card.dataset.accKey] = !collapsed;
        localStorage.setItem(appRuntime.ADMIN_ACC_KEY, JSON.stringify(map));
      } catch {}
    };
    view.addEventListener('click', (e) => {
      const head = e.target.closest('.adm-acc-head');
      if (head && view.contains(head)) toggle(head);
    });
    view.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const head = e.target.closest?.('.adm-acc-head');
      if (head && e.target === head) { e.preventDefault(); toggle(head); }
    });
  }

  function bindAdminPanelEvents() {
    if (appRuntime.adminEventsBound) return;
    appRuntime.adminEventsBound = true;

    appRuntime.$('admin-quick-modes')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-mode]');
      if (!btn) return;
      appRuntime.$('profile-popover')?.classList.add('hidden');
      appServices.setAppMode(btn.dataset.quickMode);
    });
    appRuntime.$('admin-announcement-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const tEl = appRuntime.$('ann-title-input');
      const bEl = appRuntime.$('ann-body-input');
      await sendGlobalAnnouncement(tEl.value, bEl.value);
      tEl.value = '';
      bEl.value = '';
    });
    appRuntime.$('admin-announcements-list')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-del-ann]');
      if (!btn) return;
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        await appRuntime.supabase.from('announcements').delete().eq('id', btn.dataset.delAnn);
      }
      appServices.showToast('Annuncio eliminato');
      await loadAdminPanelData();
    });
    appRuntime.$('btn-admin-avatar-prompt')?.addEventListener('click', async () => {
      const ok = window.confirm('Mostrare "DAI UN OCCHIATA AI NUOVI AVATAR" a tutti gli utenti al prossimo login?');
      if (!ok) return;
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        const { error } = await appRuntime.supabase.rpc('admin_trigger_avatar_prompt');
        if (error) {
          appServices.showToast(error.message || 'Errore invio scelta avatar');
          return;
        }
      }
      appServices.showToast('Comando inviato! Al primo login tutti vedranno "DAI UN OCCHIATA AI NUOVI AVATAR"!');
    });
    appRuntime.$('btn-admin-push-noon')?.addEventListener('click', () => appServices.triggerAdminStreakPush('noon'));
    appRuntime.$('btn-admin-push-urgent')?.addEventListener('click', () => appServices.triggerAdminStreakPush('urgent'));
    appRuntime.$('btn-admin-prompt-push')?.addEventListener('click', async () => {
      const ok = window.confirm('Mostrare la richiesta di permesso notifiche al prossimo accesso a tutti gli utenti che non le hanno ancora attive?');
      if (!ok) return;
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        const { error } = await appRuntime.supabase.rpc('admin_trigger_push_prompt');
        if (error) {
          appServices.showToast(error.message || 'Errore invio richiesta notifiche');
          return;
        }
      }
      appServices.showToast('🔔 Richiesta permesso notifiche inviata a chi non le ha ancora attive!');
    });
    appRuntime.$('admin-custom-push-form')?.addEventListener('submit', appServices.submitAdminCustomPush);
    appRuntime.$('btn-wl-bypass-confirm')?.addEventListener('click', async () => {
      const mins = Number(appRuntime.$('wl-bypass-duration')?.value || 30);
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        const { data, error } = await appRuntime.supabase.rpc('admin_set_whitelist_bypass', { p_minutes: mins });
        if (error) {
          appServices.showToast('Errore disattivazione whitelist');
          return;
        }
        appRuntime.whitelistBypassUntil = data;
      } else {
        appRuntime.whitelistBypassUntil = new Date(Date.now() + mins * 60000).toISOString();
      }
      renderWhitelistBypassStatus();
      const lbl = mins >= 60 ? `${mins / 60} ore` : `${mins} minuti`;
      appServices.showToast(`Whitelist disattivata per ${lbl}!`);
    });
    appRuntime.$('btn-wl-bypass-rearm')?.addEventListener('click', async () => {
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        await appRuntime.supabase.rpc('admin_set_whitelist_bypass', { p_minutes: 0 });
      }
      appRuntime.whitelistBypassUntil = null;
      renderWhitelistBypassStatus();
      appServices.showToast('Whitelist riattivata subito!');
    });
    appRuntime.$('btn-refresh-admin')?.addEventListener('click', async () => {
      await loadAdminPanelData();
      appServices.showToast('Admin Panel aggiornato');
    });
    appRuntime.$('admin-cmd-tabs')?.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-admin-cmd-tab]');
      if (!pill) return;
      appRuntime.selectedAdminCmdGame = pill.dataset.adminCmdTab;
      renderAdminCommands();
    });
    appRuntime.$('admin-cmd-panel')?.addEventListener('click', async (e) => {
      const gId = appRuntime.selectedAdminCmdGame;
      const cur = { ...(appRuntime.gameConfigs[gId] || {}) };

      const bbBtn = e.target.closest('[data-adm-bb-moves]');
      if (bbBtn) {
        cur.comboMoves = Number(bbBtn.dataset.admBbMoves);
        await saveAdminGameConfig('blockblast', cur);
        return;
      }
      const flBtn = e.target.closest('[data-adm-flappy-speed]');
      if (flBtn) {
        cur.speedMode = flBtn.dataset.admFlappySpeed;
        await saveAdminGameConfig('flappy', cur);
        return;
      }
      const f1Btn = e.target.closest('[data-adm-f1-delay]');
      if (f1Btn) {
        cur.delayMode = f1Btn.dataset.admF1Delay;
        await saveAdminGameConfig('f1', cur);
        return;
      }

      const actBtn = e.target.closest('[data-adm-action]');
      if (!actBtn) return;
      const act = actBtn.dataset.admAction;

      if (act === 'set-wordle') {
        const word = (appRuntime.$('adm-wordle-word')?.value || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
        if (word.length !== 5) {
          appServices.showToast('Inserisci esattamente 5 lettere (A–Z)');
          return;
        }
        await saveAdminGameConfig('wordle', { customWord: word, customDate: appRuntime.todayIso() });
      } else if (act === 'clear-wordle') {
        await saveAdminGameConfig('wordle', {});
      } else if (act === 'toggle-flappy-pu') {
        cur.powerups = cur.powerups === false;
        await saveAdminGameConfig('flappy', cur);
      } else if (act === 'reset-lb') {
        if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
          await appRuntime.supabase.rpc('admin_reset_game_leaderboard', { p_game_id: gId });
        }
        delete appRuntime.localGameScores[gId];
        appServices.saveLocalGameScores();
        appServices.showToast(`Classifica ${appServices.getGameNameById(gId)} azzerata!`);
        await loadAdminPanelData();
        appServices.loadGameLeaderboard(appRuntime.selectedLbGameId);
      } else if (act === 'test-fire') {
        appServices.openStreakFireModal(true);
      } else if (act === 'test-lost') {
        appServices.openStreakLostModal(Math.max(3, appRuntime.state?.profile?.streak_days || 5));
      }
    });
    appRuntime.$('btn-toggle-admin-scores')?.addEventListener('click', () => {
      appRuntime.adminScoresDropdownOpen = !appRuntime.adminScoresDropdownOpen;
      appRuntime.$('btn-toggle-admin-scores')?.setAttribute('aria-expanded', appRuntime.adminScoresDropdownOpen ? 'true' : 'false');
      appRuntime.$('admin-scores-dropdown-body')?.classList.toggle('hidden', !appRuntime.adminScoresDropdownOpen);
      renderAdminScores();
    });
    appRuntime.$('admin-score-game-select')?.addEventListener('change', () => {
      renderAdminScores();
    });
    appRuntime.$('admin-users-list')?.addEventListener('click', async (e) => {
      const pwBtn = e.target.closest('[data-admin-reset-pw]');
      if (pwBtn) {
        const uid = pwBtn.dataset.adminResetPw;
        const label = pwBtn.dataset.pwLabel || 'questo utente';
        const rawPw = window.prompt(`Inserisci la nuova password per ${label} (minimo 6 caratteri):`);
        if (rawPw === null) return;
        const newPw = rawPw.trim();
        if (newPw.length < 6) {
          appServices.showToast('La password deve avere almeno 6 caratteri');
          return;
        }
        pwBtn.disabled = true;
        const origTxt = pwBtn.textContent;
        pwBtn.textContent = 'Salvo...';
        try {
          if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
            const { error } = await appRuntime.supabase.rpc('admin_reset_user_password', {
              p_user_id: uid,
              p_new_password: newPw
            });
            if (error) {
              appServices.showToast(error.message || 'Errore cambio password');
              return;
            }
          }
          appServices.showToast(`🔑 Password aggiornata per ${label}!`);
        } finally {
          pwBtn.disabled = false;
          pwBtn.textContent = origTxt;
        }
        return;
      }

      const muteBtn = e.target.closest('[data-admin-mute-user]');
      if (muteBtn) {
        await appServices.promptAdminMuteUser(muteBtn.dataset.adminMuteUser, muteBtn.dataset.muteLabel || 'questo utente', muteBtn.dataset.isMuted === '1');
        return;
      }

      const hideBtn = e.target.closest('[data-admin-hide-chat]');
      if (hideBtn) {
        if (!(appRuntime.USE_SUPABASE && appRuntime.supabase)) return;
        const uid = hideBtn.dataset.adminHideChat;
        const hide = hideBtn.dataset.hidden !== '1';
        hideBtn.disabled = true;
        const { error } = await appRuntime.supabase.rpc('admin_set_chat_hidden', { p_user_id: uid, p_hidden: hide });
        hideBtn.disabled = false;
        if (error) {
          appServices.showToast(error.message || 'Errore aggiornamento chat');
          return;
        }
        const row = appRuntime.adminUsers.find((x) => x.id === uid);
        if (row) row.chat_hidden = hide;
        renderAdminUsers();
        appServices.showToast(hide ? 'Chat nascosta per questo utente' : 'Chat ripristinata per questo utente');
        return;
      }

      const banBtn = e.target.closest('[data-admin-ban-user]');
      if (banBtn) {
        const uid = banBtn.dataset.adminBanUser;
        const label = banBtn.dataset.banLabel || 'questo utente';
        const ok = window.confirm(
          `ELIMINARE E BANNARE DEFINITIVAMENTE ${label}?\n\nVerranno cancellati per sempre:\n• Credenziali di accesso e Whitelist (Bannato)\n• Profilo dagli Amici\n• Tutti i punteggi da ogni Classifica\n• Duelli e messaggi in Chat\n\nQuesta azione è irreversibile.`
        );
        if (!ok) return;
        banBtn.disabled = true;
        banBtn.textContent = 'Elimino...';
        if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
          const { error } = await appRuntime.supabase.rpc('admin_ban_and_delete_user', { p_user_id: uid });
          if (error) {
            banBtn.disabled = false;
            banBtn.textContent = 'Elimina & Banna';
            appServices.showToast(error.message || 'Errore durante il ban');
            return;
          }
        }
        if (appRuntime.state?.friends) appRuntime.state.friends = appRuntime.state.friends.filter((f) => f.id !== uid);
        if (appRuntime.state?.messages) appRuntime.state.messages = appRuntime.state.messages.filter((m) => m.user_id !== uid);
        appServices.showToast(`${label} eliminato definitivamente e bannato.`);
        await loadAdminPanelData();
        appServices.loadGameLeaderboard(appRuntime.selectedLbGameId);
        appServices.renderAll();
        return;
      }

      const renBtn = e.target.closest('[data-admin-rename]');
      if (!renBtn) return;
      const uid = renBtn.dataset.adminRename;
      const input = document.querySelector(`[data-rename-input="${uid}"]`);
      const newU = cleanUsername(input?.value || '');
      if (newU.length < 2) {
        appServices.showToast('Username troppo corto (min 2 caratteri)');
        return;
      }
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        const { error } = await appRuntime.supabase.rpc('admin_rename_username', { p_user_id: uid, p_new_username: newU });
        if (error) {
          appServices.showToast(error.message || 'Errore cambio username');
          return;
        }
      }
      appServices.showToast(`Username aggiornato in @${newU}! L'utente verrà avvisato al login.`);
      await loadAdminPanelData();
    });
    appRuntime.$('admin-scores-list')?.addEventListener('click', async (e) => {
      const resBtn = e.target.closest('[data-admin-restore-score]');
      if (resBtn) {
        const [uid, gid] = resBtn.dataset.adminRestoreScore.split('|');
        if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
          await appRuntime.supabase.rpc('admin_restore_second_score', { p_user_id: uid, p_game_id: gid });
        }
        appServices.showToast('2° punteggio ripristinato!');
        await loadAdminPanelData();
        if (uid === appRuntime.state?.profile?.id) {
          const updatedRow = appRuntime.adminAllScores.find((r) => r.user_id === uid && r.game_id === gid);
          if (updatedRow) appRuntime.localGameScores[gid] = updatedRow.best_score;
          else delete appRuntime.localGameScores[gid];
          appServices.saveLocalGameScores();
          appServices.renderGamesGrid();
          appServices.renderPinnedGame();
        }
        appServices.loadGameLeaderboard(appRuntime.selectedLbGameId);
        return;
      }
      const saveBtn = e.target.closest('[data-admin-save-score]');
      if (saveBtn) {
        const [uid, gid] = saveBtn.dataset.adminSaveScore.split('|');
        const input = document.querySelector(`[data-score-input="${uid}|${gid}"]`);
        const val = Number(input?.value || 0);
        if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
          const { error } = await appRuntime.supabase.rpc('admin_set_game_score', { p_user_id: uid, p_game_id: gid, p_score: val });
          if (error) { appServices.showToast('Errore salvataggio punteggio'); return; }
        }
        if (uid === appRuntime.state?.profile?.id) {
          appRuntime.localGameScores[gid] = val;
          appServices.saveLocalGameScores();
          appServices.renderGamesGrid();
          appServices.renderPinnedGame();
        }
        appServices.showToast('Punteggio aggiornato!');
        await loadAdminPanelData();
        appServices.loadGameLeaderboard(appRuntime.selectedLbGameId);
        return;
      }
      const delBtn = e.target.closest('[data-admin-del-score]');
      if (delBtn) {
        const [uid, gid] = delBtn.dataset.adminDelScore.split('|');
        if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
          await appRuntime.supabase.rpc('admin_delete_game_score', { p_user_id: uid, p_game_id: gid });
        }
        if (uid === appRuntime.state?.profile?.id) {
          delete appRuntime.localGameScores[gid];
          appServices.saveLocalGameScores();
          appServices.renderGamesGrid();
          appServices.renderPinnedGame();
        }
        appServices.showToast('Punteggio eliminato');
        await loadAdminPanelData();
        appServices.loadGameLeaderboard(appRuntime.selectedLbGameId);
      }
    });
    appRuntime.$('whitelist-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      await addWhitelistUsername(appRuntime.$('whitelist-username').value);
      appRuntime.$('whitelist-username').value = '';
    });
    appRuntime.$('whitelist-list')?.addEventListener('click', (e) => {
      const adm = e.target.closest('[data-toggle-admin]');
      if (adm) {
        toggleWhitelistAdmin(adm.dataset.toggleAdmin, adm.dataset.nextAdmin === '1');
        return;
      }
      const btn = e.target.closest('[data-rm-wl]');
      if (btn) removeWhitelistUsername(btn.dataset.rmWl);
    });
  }

  async function loadAdminPanelData() {
    if (!appRuntime.state?.profile?.is_admin) return;
    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      const [{ data: users }, { data: scores }, { data: wl }, { data: cfgs }, { data: anns }, { data: appSet }, { data: pushRows }] = await Promise.all([
        appRuntime.supabase.rpc('admin_get_users'),
        appRuntime.supabase.rpc('admin_list_all_scores'),
        appRuntime.supabase.from('whitelist').select('username,is_admin,created_at').order('created_at', { ascending: true }),
        appRuntime.supabase.from('game_config').select('game_id,settings'),
        appRuntime.supabase.from('announcements').select('*').order('created_at', { ascending: false }).limit(5),
        appRuntime.supabase.from('app_settings').select('whitelist_disabled_until').eq('id', 1).maybeSingle(),
        appRuntime.supabase.rpc('admin_list_push_user_ids')
      ]);
      if (users) appRuntime.adminUsers = users;
      if (scores) appRuntime.adminAllScores = scores;
      if (wl) appRuntime.state.whitelist = wl;
      if (anns) appRuntime.adminAnnouncements = anns;
      appRuntime.whitelistBypassUntil = appSet?.whitelist_disabled_until || null;
      appRuntime.adminPushUserIds = new Set(Array.isArray(pushRows) ? pushRows.map((r) => r.user_id) : []);
      if (cfgs) {
        appRuntime.gameConfigs = {};
        cfgs.forEach((r) => { appRuntime.gameConfigs[r.game_id] = r.settings || {}; });
      }
    }
    renderAdminAnnouncements();
    renderWhitelist();
    renderWhitelistBypassStatus();
    renderAdminUsers();
    appServices.renderAdminPushTargets();
    renderAdminCommands();
    renderAdminScores();
  }

  function renderWhitelistBypassStatus() {
    const pill = appRuntime.$('wl-bypass-status');
    const rearmBtn = appRuntime.$('btn-wl-bypass-rearm');
    if (!pill) return;
    const untilMs = appRuntime.whitelistBypassUntil ? Date.parse(appRuntime.whitelistBypassUntil) : 0;
    const diffMin = Math.ceil((untilMs - Date.now()) / 60000);
    if (diffMin > 0) {
      const txt = diffMin >= 60 ? `${Math.floor(diffMin / 60)}h ${diffMin % 60}m` : `${diffMin}m`;
      pill.textContent = `Aperta (${txt})`;
      pill.className = 'pill pill-demo';
      rearmBtn?.classList.remove('hidden');
    } else {
      pill.textContent = 'Attiva';
      pill.className = 'pill pill-live';
      rearmBtn?.classList.add('hidden');
    }
  }

  async function sendGlobalAnnouncement(title, body) {
    const cleanTitle = String(title || '').trim();
    const cleanBody = String(body || '').trim();
    if (!cleanTitle || !cleanBody) {
      appServices.showToast('Inserisci sia titolo che messaggio');
      return;
    }
    const p = appRuntime.state.profile;
    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      const { data, error } = await appRuntime.supabase
        .from('announcements')
        .insert({
          title: cleanTitle,
          body: cleanBody,
          author_name: p.display_name || 'Admin',
          author_avatar: p.avatar_id || 'meowl'
        })
        .select()
        .single();
      if (error) {
        appServices.showToast('Errore invio annuncio globale');
        return;
      }
      if (data) appServices.markAnnouncementSeen(data.id);
    }
    appServices.showToast('Annuncio globale inviato a tutti gli Amici!');
    await loadAdminPanelData();
  }

  function renderAdminAnnouncements() {
    const list = appRuntime.$('admin-announcements-list');
    if (!list) return;
    if (!appRuntime.adminAnnouncements.length) {
      list.innerHTML = `<div class="muted-tiny">Nessun annuncio inviato di recente.</div>`;
      return;
    }
    list.innerHTML = appRuntime.adminAnnouncements.map((a) => `
      <div class="admin-score-row">
        <div style="min-width:0;">
          <div class="friend-name">${appServices.escapeHtml(a.title)}</div>
          <div class="muted-tiny">${appServices.escapeHtml(a.body)}</div>
        </div>
        <button type="button" class="btn-delete-small" data-del-ann="${a.id}" aria-label="Elimina">${icon('x', 14)}</button>
      </div>
    `).join('');
  }

  async function saveAdminGameConfig(gameId, newSettings) {
    appRuntime.gameConfigs[gameId] = newSettings || {};
    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      const { error } = await appRuntime.supabase.rpc('admin_set_game_config', {
        p_game_id: gameId,
        p_settings: appRuntime.gameConfigs[gameId]
      });
      if (error) {
        appServices.showToast('Errore salvataggio comando admin');
        return;
      }
    }
    appServices.showToast('Impostazione gioco aggiornata per tutti!');
    renderAdminCommands();
  }

  function renderAdminCommands() {
    const tabs = appRuntime.$('admin-cmd-tabs');
    const panel = appRuntime.$('admin-cmd-panel');
    if (!tabs || !panel) return;

    tabs.innerHTML = GAMES_CATALOG.map((g) => `
      <button type="button" class="filter-pill ${g.id === appRuntime.selectedAdminCmdGame ? 'active' : ''}" data-admin-cmd-tab="${g.id}">
        ${g.name}
      </button>
    `).join('');

    const g = GAMES_CATALOG.find((x) => x.id === appRuntime.selectedAdminCmdGame) || GAMES_CATALOG[0];
    const cfg = appRuntime.gameConfigs[g.id] || {};
    let controlsHtml = '';

    if (g.id === 'wordle') {
      const curWord = cfg.customWord || '';
      controlsHtml = `
        <div>
          <div class="muted-small" style="margin-bottom:6px;">Parola segreta di oggi (5 lettere A–Z, uguale per tutti gli Amici):</div>
          <div class="admin-cmd-row">
            <input id="adm-wordle-word" type="text" maxlength="5" class="admin-cmd-input" placeholder="Es. MEOWL" value="${appServices.escapeHtml(curWord)}" />
            <button type="button" class="btn btn-primary btn-sm" data-adm-action="set-wordle">Imposta</button>
            <button type="button" class="btn btn-ghost btn-sm" data-adm-action="clear-wordle">Auto</button>
          </div>
        </div>`;
    } else if (g.id === 'blockblast') {
      const curMoves = Number(cfg.comboMoves) || 3;
      controlsHtml = `
        <div>
          <div class="muted-small" style="margin-bottom:6px;">Mosse disponibili per mantenere la combo (default 3):</div>
          <div class="admin-cmd-pills">
            ${[2, 3, 4, 5].map((m) => `
              <button type="button" class="filter-pill ${curMoves === m ? 'active' : ''}" data-adm-bb-moves="${m}">${m} mosse</button>
            `).join('')}
          </div>
        </div>`;
    } else if (g.id === 'flappy') {
      const sp = cfg.speedMode || 'normal';
      const pu = cfg.powerups !== false;
      controlsHtml = `
        <div>
          <div class="muted-small" style="margin-bottom:6px;">Velocità Flappy Avatar:</div>
          <div class="admin-cmd-pills" style="margin-bottom:10px;">
            ${[['zen', 'Zen'], ['normal', 'Normale'], ['turbo', 'Turbo']].map(([k, lbl]) => `
              <button type="button" class="filter-pill ${sp === k ? 'active' : ''}" data-adm-flappy-speed="${k}">${lbl}</button>
            `).join('')}
          </div>
          <div class="admin-cmd-row">
            <span class="muted-small">Power-Up (Scudo, Slow-Mo, Stelle)</span>
            <button type="button" class="switch-btn ${pu ? 'on' : ''}" data-adm-action="toggle-flappy-pu">${pu ? 'ATTIVI' : 'SPENTI'}</button>
          </div>
        </div>`;
    } else if (g.id === 'f1') {
      const dm = cfg.delayMode || 'normal';
      controlsHtml = `
        <div>
          <div class="muted-small" style="margin-bottom:6px;">Finestra random spegnimento luci F1:</div>
          <div class="admin-cmd-pills">
            ${[['fast', 'Veloce (0.8–2.6s)'], ['normal', 'Standard (1.3–4.8s)'], ['long', 'Lunga (2.0–6.0s)']].map(([k, lbl]) => `
              <button type="button" class="filter-pill ${dm === k ? 'active' : ''}" data-adm-f1-delay="${k}">${lbl}</button>
            `).join('')}
          </div>
        </div>`;
    } else {
      controlsHtml = `<div class="muted-small">Comandi rapidi di gestione per <strong>${g.name}</strong>:</div>`;
    }

    panel.innerHTML = `
      ${controlsHtml}
      <div class="admin-cmd-row" style="padding-top:8px;border-top:1px solid var(--border);">
        <button type="button" class="btn btn-danger btn-xs" data-adm-action="reset-lb">Azzera classifica ${g.name}</button>
        <button type="button" class="btn btn-ghost btn-xs" data-adm-action="test-fire">Testa fuocherello Streak</button>
        <button type="button" class="btn btn-ghost btn-xs" data-adm-action="test-lost">Testa morte Streak</button>
      </div>
    `;
  }

  function renderAdminUsers() {
    const list = appRuntime.$('admin-users-list');
    const countEl = appRuntime.$('admin-users-count');
    if (!list) return;
    if (countEl) countEl.textContent = `${appRuntime.adminUsers.length} utenti`;
    if (!appRuntime.adminUsers.length) {
      list.innerHTML = `<div class="muted-small">Nessun utente registrato ancora.</div>`;
      return;
    }
    list.innerHTML = appRuntime.adminUsers.map((u) => {
      const char = getCharacter(u.avatar_id);
      const joined = u.created_at
        ? new Date(u.created_at).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : '—';
      const isPlaying = Boolean(u.current_game && u.last_seen_at && (Date.now() - Date.parse(u.last_seen_at)) < 10 * 60000);
      const seenLabel = appServices.formatLastSeen(u.last_seen_at);
      const isOffline = !isPlaying && seenLabel !== 'Online ora';
      const muteUntilMs = u.chat_muted_until ? Date.parse(u.chat_muted_until) : 0;
      const isMuted = muteUntilMs > Date.now();
      const isChatHidden = Boolean(u.chat_hidden);
      const muteRemMin = isMuted ? Math.max(1, Math.ceil((muteUntilMs - Date.now()) / 60000)) : 0;
      const statusTxt = isPlaying
        ? `Gioca a ${appServices.getGameNameById(u.current_game)}`
        : `Ultimo accesso: ${seenLabel}`;
      return `
        <div class="admin-user-row" style="flex-direction:column;align-items:stretch;">
          <div class="friend-left">
            <img src="${char.img}" alt="${appServices.escapeHtml(u.display_name)}" class="friend-avatar" />
            <div>
              <div class="friend-name">${appServices.escapeHtml(u.display_name)} <span class="muted-tiny">@${appServices.escapeHtml(u.username)}</span>${isChatHidden ? ' <span class="pill pill-demo" style="font-size:10px;padding:1px 6px;">Chat nascosta</span>' : ''}${isMuted ? ` <span class="pill pill-demo" style="font-size:10px;padding:1px 6px;">🔇 Mutato ${muteRemMin}m</span>` : ''}</div>
              <div class="friend-sub">
                <span>Ingresso: ${joined}</span>
                <span>·</span>
                <span>${u.streak_days || 0} streak</span>
              </div>
              <div class="muted-tiny ${isOffline ? 'seen-offline' : ''}" style="margin-top:2px;">${appServices.escapeHtml(statusTxt)}</div>
            </div>
          </div>
          <div class="admin-rename-row">
            <input type="text" class="admin-rename-input" value="${appServices.escapeHtml(u.username)}" maxlength="24" data-rename-input="${u.id}" placeholder="Nuovo username" autocapitalize="none" spellcheck="false" />
            <button type="button" class="btn btn-primary btn-xs" data-admin-rename="${u.id}">Rinomina</button>
            <button type="button" class="btn btn-ghost btn-xs" data-admin-reset-pw="${u.id}" data-pw-label="${appServices.escapeHtml(u.display_name)} (@${appServices.escapeHtml(u.username)})">🔑 Password</button>
            ${u.id !== appRuntime.state?.profile?.id ? `<button type="button" class="btn btn-ghost btn-xs" data-admin-mute-user="${u.id}" data-is-muted="${isMuted ? '1' : '0'}" data-mute-label="${appServices.escapeHtml(u.display_name)} (@${appServices.escapeHtml(u.username)})">${isMuted ? '🔊 Smuta' : '🔇 Muta'}</button>` : ''}
            ${u.id !== appRuntime.state?.profile?.id ? `<button type="button" class="btn btn-ghost btn-xs" data-admin-hide-chat="${u.id}" data-hidden="${isChatHidden ? '1' : '0'}">${isChatHidden ? 'Mostra chat' : 'Nascondi chat'}</button>` : ''}
            ${u.id !== appRuntime.state?.profile?.id ? `<button type="button" class="btn btn-danger btn-xs" data-admin-ban-user="${u.id}" data-ban-label="${appServices.escapeHtml(u.display_name)} (@${appServices.escapeHtml(u.username)})">Elimina &amp; Banna</button>` : ''}
          </div>
        </div>`;
    }).join('');
  }

  function renderAdminScores() {
    const countEl = appRuntime.$('admin-scores-count');
    const body = appRuntime.$('admin-scores-dropdown-body');
    const list = appRuntime.$('admin-scores-list');
    if (countEl) countEl.textContent = `${appRuntime.adminAllScores.length} record`;
    if (!list || !body) return;

    // Non renderizzare nessun nodo DOM finché il dropdown è chiuso (zero lag!)
    if (!appRuntime.adminScoresDropdownOpen) {
      list.innerHTML = '';
      return;
    }

    const sel = appRuntime.$('admin-score-game-select');
    const filterGame = sel ? sel.value : 'all';
    const filtered = appRuntime.adminAllScores.filter((s) => filterGame === 'all' || s.game_id === filterGame);
    if (!filtered.length) {
      list.innerHTML = `<div class="muted-small">Nessun punteggio salvato per questo gioco.</div>`;
      return;
    }

    list.innerHTML = filtered.map((s) => {
      const meta = GAMES_CATALOG.find((g) => g.id === s.game_id);
      const hasBackup = s.second_best_score != null;
      return `
        <div class="admin-score-row">
          <div style="min-width:0;">
            <div class="friend-name">${appServices.escapeHtml(s.display_name)} <span class="muted-tiny">@${appServices.escapeHtml(s.username)}</span></div>
            <div class="muted-tiny">${appServices.escapeHtml(meta?.name || s.game_id)} (${meta?.unit || 'pt'})${hasBackup ? ` · #2: ${s.second_best_score}` : ''}</div>
          </div>
          <div class="admin-score-controls">
            ${hasBackup ? `<button type="button" class="btn btn-ghost btn-xs" data-admin-restore-score="${s.user_id}|${s.game_id}" title="Ripristina 2° punteggio migliore">↺ #2</button>` : ''}
            <input type="number" class="admin-score-input" value="${s.best_score}" data-score-input="${s.user_id}|${s.game_id}" />
            <button type="button" class="btn btn-primary btn-xs" data-admin-save-score="${s.user_id}|${s.game_id}">Salva</button>
            <button type="button" class="btn-delete-small" data-admin-del-score="${s.user_id}|${s.game_id}" aria-label="Elimina">${icon('x', 14)}</button>
          </div>
        </div>`;
    }).join('');
  }

  async function addWhitelistUsername(rawUsername) {
    const clean = cleanUsername(rawUsername);
    if (clean.length < 2) {
      appServices.showToast('Username troppo corto (min 2 caratteri, solo lettere/numeri)');
      return;
    }
    if (appRuntime.state.whitelist.some((w) => (w.username || '').toLowerCase() === clean)) {
      appServices.showToast('Username già in whitelist');
      return;
    }

    if (appRuntime.USE_SUPABASE) {
      const { error } = await appRuntime.supabase.from('whitelist').insert({ username: clean, is_admin: false });
      if (error) {
        appServices.showToast('Solo gli admin possono modificare la whitelist');
        return;
      }
    }
    appRuntime.state.whitelist.push({ username: clean, is_admin: false });
    appServices.saveDemoState();
    appServices.showToast(`Autorizzato @${clean}`);
    renderWhitelist();
  }

  async function toggleWhitelistAdmin(username, makeAdmin) {
    const clean = cleanUsername(username);
    const myUser = cleanUsername(appRuntime.state.profile.username);
    if (clean === myUser && !makeAdmin) {
      appServices.showToast('Non puoi togliere il ruolo Admin a te stesso');
      return;
    }
    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      const { error } = await appRuntime.supabase
        .from('whitelist')
        .update({ is_admin: Boolean(makeAdmin) })
        .eq('username', clean);
      if (error) {
        appServices.showToast('Errore aggiornamento ruolo Admin');
        return;
      }
    }
    const row = appRuntime.state.whitelist.find((w) => cleanUsername(w.username) === clean);
    if (row) row.is_admin = Boolean(makeAdmin);
    appServices.saveDemoState();
    appServices.showToast(makeAdmin ? `@${clean} ora è Admin!` : `@${clean} non è più Admin`);
    renderWhitelist();
  }

  async function removeWhitelistUsername(username) {
    if (appRuntime.USE_SUPABASE) {
      await appRuntime.supabase.from('whitelist').delete().eq('username', username);
    }
    appRuntime.state.whitelist = appRuntime.state.whitelist.filter((w) => w.username !== username);
    appServices.saveDemoState();
    renderWhitelist();
  }

  function renderWhitelist() {
    const card = appRuntime.$('whitelist-card');
    if (!card) return;
    if (!appRuntime.state.profile.is_admin) {
      card.classList.add('hidden');
      return;
    }
    card.classList.remove('hidden');
    const myUser = cleanUsername(appRuntime.state.profile.username);
    appRuntime.$('whitelist-list').innerHTML = appRuntime.state.whitelist.map((w) => {
      const u = w.username;
      const isMe = cleanUsername(u) === myUser;
      return `
      <li class="whitelist-item">
        <span>@${appServices.escapeHtml(u)} ${w.is_admin ? '<span class="pill pill-violet">Admin</span>' : ''}</span>
        <div style="display:flex;align-items:center;gap:6px;">
          ${isMe ? '' : `<button type="button" class="btn btn-ghost btn-xs" data-toggle-admin="${appServices.escapeHtml(u)}" data-next-admin="${w.is_admin ? '0' : '1'}">${w.is_admin ? 'Togli Admin' : 'Rendi Admin'}</button>`}
          ${isMe ? '' : `<button type="button" class="btn-delete-small" data-rm-wl="${appServices.escapeHtml(u)}" aria-label="Rimuovi">${icon('x', 14)}</button>`}
        </div>
      </li>`;
    }).join('');
  }

  return {
    enforceAdminDomIsolation,
    mountServerGatedAdminUi,
    setupAdminAccordions,
    bindAdminPanelEvents,
    loadAdminPanelData,
    renderWhitelistBypassStatus,
    sendGlobalAnnouncement,
    renderAdminAnnouncements,
    saveAdminGameConfig,
    renderAdminCommands,
    renderAdminUsers,
    renderAdminScores,
    addWhitelistUsername,
    toggleWhitelistAdmin,
    removeWhitelistUsername,
    renderWhitelist,
  };
}
