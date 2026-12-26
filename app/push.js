// Domain: push. Cross-domain calls use the injected service registry.
export function createPush(appRuntime, appServices) {
  function isIosNonStandalone() {
    const ua = navigator.userAgent || '';
    const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
    return isIos && !standalone;
  }

  function isPushSupported() {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = atob(base64);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return arr;
  }

  async function getPushSubscription() {
    if (!isPushSupported()) return null;
    try {
      const reg = await navigator.serviceWorker.ready;
      return await reg.pushManager.getSubscription();
    } catch {
      return null;
    }
  }

  async function getCurrentSessionToken() {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase) return null;
    try {
      const { data } = await appRuntime.supabase.auth.getSession();
      return data?.session?.access_token || null;
    } catch {
      return null;
    }
  }

  function setSwitchBtnState(btn, on) {
    if (!btn) return;
    btn.classList.toggle('on', Boolean(on));
    btn.textContent = on ? 'ON' : 'OFF';
  }

  async function syncPushUi() {
    const mainBtn = appRuntime.$('btn-toggle-push');
    const prefsBox = appRuntime.$('push-prefs-box');
    const noonBtn = appRuntime.$('btn-toggle-push-noon');
    const urgentBtn = appRuntime.$('btn-toggle-push-urgent');
    const note = appRuntime.$('push-status-note');
    if (!mainBtn || !note) return;

    if (isIosNonStandalone()) {
      setSwitchBtnState(mainBtn, false);
      prefsBox?.classList.add('hidden');
      note.textContent = 'Su iPhone: tocca Condividi → "Aggiungi alla schermata Home", poi apri Meowl dall’icona per attivare le notifiche.';
      return;
    }
    if (!isPushSupported()) {
      setSwitchBtnState(mainBtn, false);
      prefsBox?.classList.add('hidden');
      note.textContent = 'Questo browser non supporta le notifiche push in background.';
      return;
    }
    if (Notification.permission === 'denied') {
      setSwitchBtnState(mainBtn, false);
      prefsBox?.classList.add('hidden');
      note.textContent = 'Notifiche bloccate dal browser: riattivale dalle impostazioni del sito.';
      return;
    }

    const sub = await getPushSubscription();
    if (!sub) {
      setSwitchBtnState(mainBtn, false);
      prefsBox?.classList.add('hidden');
      note.textContent = 'Disattivate su questo dispositivo. Attivale per ricevere i promemoria delle 12:00 e 23:00.';
      return;
    }

    setSwitchBtnState(mainBtn, true);
    prefsBox?.classList.remove('hidden');

    let noonOn = true;
    let urgentOn = true;
    if (appRuntime.USE_SUPABASE && appRuntime.supabase && appRuntime.state?.profile?.id) {
      try {
        await syncExistingPushSubscriptionToDb(false);
        const { data } = await appRuntime.supabase
          .from('push_subscriptions')
          .select('notify_noon, notify_urgent')
          .eq('endpoint', sub.endpoint)
          .maybeSingle();
        if (data) {
          noonOn = data.notify_noon !== false;
          urgentOn = data.notify_urgent !== false;
        }
      } catch {}
    }
    const cloudNoon=appServices.getSetting('push_noon'),cloudUrgent=appServices.getSetting('push_urgent');
    if(cloudNoon===undefined)appServices.seedSetting('push_noon',noonOn?'1':'0');
    if(cloudUrgent===undefined)appServices.seedSetting('push_urgent',urgentOn?'1':'0');
    setSwitchBtnState(noonBtn,cloudNoon===undefined?noonOn:cloudNoon==='1');
    setSwitchBtnState(urgentBtn,cloudUrgent===undefined?urgentOn:cloudUrgent==='1');
    note.textContent = 'Attive su questo dispositivo. Ti avvisiamo solo se non hai ancora salvato la streak del giorno.';
  }

  async function syncExistingPushSubscriptionToDb(autoSubscribeIfGranted = false) {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase || !appRuntime.state?.profile?.id) return false;
    if (!isPushSupported() || Notification.permission !== 'granted') return false;
    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub && autoSubscribeIfGranted && window.MEOWL_CONFIG?.VAPID_PUBLIC_KEY) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(window.MEOWL_CONFIG.VAPID_PUBLIC_KEY)
        }).catch(() => null);
      }
      if (!sub) return false;
      const json = sub.toJSON();
      const { error } = await appRuntime.supabase.rpc('upsert_my_push_subscription', {
        p_endpoint: json.endpoint,
        p_p256dh: json.keys?.p256dh || '',
        p_auth: json.keys?.auth || '',
        p_user_agent: (navigator.userAgent || '').slice(0, 180)
      });
      return !error;
    } catch {
      return false;
    }
  }

  async function enableStreakPush() {
    if (appRuntime.pushBusy) return;
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase || !appRuntime.state?.profile?.id) {
      appServices.showToast('Accedi prima al tuo account per attivare le notifiche');
      return;
    }
    if (isIosNonStandalone()) {
      appServices.showToast('Su iPhone aggiungi prima Meowl alla schermata Home!');
      syncPushUi();
      return;
    }
    if (!isPushSupported()) {
      appServices.showToast('Browser non supportato per le notifiche push');
      return;
    }
    const vapidKey = window.MEOWL_CONFIG?.VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      appServices.showToast('Chiave notifiche non configurata');
      return;
    }

    appRuntime.pushBusy = true;
    try {
      const perm = Notification.permission === 'granted'
        ? 'granted'
        : await Notification.requestPermission();
      try {
        localStorage.setItem(appRuntime.PUSH_PROMPT_SEEN_KEY, '1');
        localStorage.setItem(appRuntime.PUSH_MODAL_SEEN_KEY, '1');
      } catch {}
      appRuntime.$('push-optin-banner')?.classList.add('hidden');
      appRuntime.$('push-permission-modal')?.classList.add('hidden');

      if (perm !== 'granted') {
        appServices.showToast('Permesso notifiche non concesso');
        await syncPushUi();
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey)
        });
      }
      const json = sub.toJSON();
      const { error } = await appRuntime.supabase.rpc('upsert_my_push_subscription', {
        p_endpoint: json.endpoint,
        p_p256dh: json.keys?.p256dh || '',
        p_auth: json.keys?.auth || '',
        p_user_agent: (navigator.userAgent || '').slice(0, 180)
      });

      if (error) throw error;
      appServices.showToast('🔔 Notifiche streak attivate (12:00 e 23:00)!');
      await syncPushUi();
      if (appRuntime.state?.profile?.is_admin) appServices.loadAdminPanelData();
    } catch (err) {
      const msg = String(err?.message || '');
      if (/push service error/i.test(msg)) {
        const note = appRuntime.$('push-status-note');
        if (note) {
          note.textContent = 'Su Brave devi attivare "Usa i servizi Google per i messaggi push" in brave://settings/privacy (e riavviare Brave).';
        }
        appServices.showToast('Su Brave attiva "Servizi Google per messaggi push" in brave://settings/privacy!');
      } else {
        appServices.showToast(msg || 'Errore attivazione notifiche');
      }
    } finally {
      appRuntime.pushBusy = false;
    }
  }

  async function disableStreakPush() {
    if (appRuntime.pushBusy) return;
    appRuntime.pushBusy = true;
    try {
      const sub = await getPushSubscription();
      if (sub) {
        if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
          await appRuntime.supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        }
        await sub.unsubscribe().catch(() => {});
      }
      appServices.showToast('Notifiche streak disattivate su questo dispositivo');
      await syncPushUi();
    } catch {
      appServices.showToast('Errore disattivazione notifiche');
    } finally {
      appRuntime.pushBusy = false;
    }
  }

  function applySyncedPushSlots(values) {
    if(values.push_noon!==undefined)setSwitchBtnState(appRuntime.$('btn-toggle-push-noon'),values.push_noon==='1');
    if(values.push_urgent!==undefined)setSwitchBtnState(appRuntime.$('btn-toggle-push-urgent'),values.push_urgent==='1');
  }

  async function togglePushSlotPref(slot) {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase || !appRuntime.state?.profile?.id) return;
    const sub = await getPushSubscription();
    if (!sub) return;
    const btn = slot === 'noon' ? appRuntime.$('btn-toggle-push-noon') : appRuntime.$('btn-toggle-push-urgent');
    const nextVal = !(btn?.classList.contains('on'));
    setSwitchBtnState(btn, nextVal);
    if(!appServices.setSetting('push_'+slot,nextVal?'1':'0')){
      setSwitchBtnState(btn,!nextVal);return;
    }
    const synced=await appServices.refreshSettings();
    if(!synced){appServices.showToast('Preferenza salvata sul dispositivo, sincronizzazione in attesa.');return;}
    appServices.showToast(
      slot === 'noon'
        ? (nextVal ? 'Promemoria delle 12:00 attivato' : 'Promemoria delle 12:00 spento')
        : (nextVal ? 'Avviso URGENTE delle 23:00 attivato' : 'Avviso URGENTE delle 23:00 spento')
    );
  }

  async function sendTestPush(slot) {
    const token = await getCurrentSessionToken();
    if (!token) {
      appServices.showToast('Accedi prima al tuo account');
      return;
    }
    try {
      await syncExistingPushSubscriptionToDb(true);
      const res = await fetch('/api/push-test', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ slot })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Errore invio test');
      if (data.sent > 0) {
        appServices.showToast(`Notifica di test inviata! (${data.sent}/${data.total})`);
      } else if (data.total > 0) {
        appServices.showToast(data.errorDetail ? `Errore invio push: ${data.errorDetail}` : 'Invio push non riuscito, riprova a riattivare il toggle.');
      } else {
        appServices.showToast('Nessun dispositivo attivo trovato. Prova a riattivare il toggle.');
      }
    } catch (err) {
      appServices.showToast(err?.message || 'Errore invio notifica di test');
    }
  }

  async function triggerAdminStreakPush(slot) {
    const label = slot === 'noon' ? '12:00' : 'URGENTE 23:00';
    const ok = window.confirm(`Inviare subito la notifica streak "${label}" a tutti gli utenti che non hanno ancora giocato oggi?`);
    if (!ok) return;
    const token = await getCurrentSessionToken();
    if (!token) {
      appServices.showToast('Sessione scaduta, rieffettua il login');
      return;
    }
    try {
      const res = await fetch('/api/push-send-now', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ slot })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Errore invio push');
      appServices.showToast(`Push "${label}": inviate ${data.sent || 0} su ${data.total || 0}!`);
    } catch (err) {
      appServices.showToast(err?.message || 'Errore invio notifiche');
    }
  }

  function renderAdminPushTargets() {
    const sel = appRuntime.$('admin-push-target');
    if (!sel) return;
    const prev = sel.value || 'all';
    const sorted = [...(appRuntime.adminUsers || [])].sort((a, b) => {
      const aOn = appRuntime.adminPushUserIds.has(a.id) ? 1 : 0;
      const bOn = appRuntime.adminPushUserIds.has(b.id) ? 1 : 0;
      if (aOn !== bOn) return bOn - aOn;
      return String(a.display_name || a.username || '').localeCompare(String(b.display_name || b.username || ''), 'it');
    });
    const activeCount = sorted.filter((u) => appRuntime.adminPushUserIds.has(u.id)).length;
    sel.innerHTML = [
      `<option value="all">Tutti gli utenti con notifiche attive (${activeCount})</option>`,
      ...sorted.map((u) => {
        const hasPush = appRuntime.adminPushUserIds.has(u.id);
        const name = appServices.escapeHtml(u.display_name || u.username || 'Utente');
        const uname = u.username ? ` (@${appServices.escapeHtml(u.username)})` : '';
        return `<option value="${appServices.escapeHtml(u.id)}">${hasPush ? '🔔 ' : '🔕 '}${name}${uname}${hasPush ? '' : ' — off'}</option>`;
      })
    ].join('');
    if (Array.from(sel.options).some((o) => o.value === prev)) sel.value = prev;
    if (typeof refreshModernSelect === 'function') refreshModernSelect(sel);
  }

  async function submitAdminCustomPush(e) {
    e.preventDefault();
    const targetUserId = appRuntime.$('admin-push-target')?.value || 'all';
    const title = (appRuntime.$('admin-push-title')?.value || '').trim();
    const body = (appRuntime.$('admin-push-body')?.value || '').trim();
    const urgent = Boolean(appRuntime.$('admin-push-urgent')?.checked);
    if (!title || !body) {
      appServices.showToast('Inserisci titolo e messaggio per la notifica');
      return;
    }
    const token = await getCurrentSessionToken();
    if (!token) {
      appServices.showToast('Sessione scaduta, rieffettua il login');
      return;
    }
    try {
      const res = await fetch('/api/push-send-now', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ mode: 'custom', targetUserId, title, body, urgent })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Errore invio notifica custom');
      if ((data.total || 0) === 0) {
        appServices.showToast('Nessun dispositivo attivo trovato per questo destinatario.');
        return;
      }
      appServices.showToast(`📨 Notifica inviata: ${data.sent || 0} / ${data.total}!`);
      if (appRuntime.$('admin-push-title')) appRuntime.$('admin-push-title').value = '';
      if (appRuntime.$('admin-push-body')) appRuntime.$('admin-push-body').value = '';
    } catch (err) {
      appServices.showToast(err?.message || 'Errore invio notifica custom');
    }
  }

  async function maybeShowPushPermissionModal() {
    const modal = appRuntime.$('push-permission-modal');
    if (!modal || !appRuntime.USE_SUPABASE || !appRuntime.state?.profile?.id) return;
    if (!appRuntime.launcherDismissed) return;
    const blocked = [
      'auth-screen',
      'launcher-screen',
      'onboarding-modal',
      'xmas-welcome-modal',
      'avatar-modal',
      'a2hs-gate'
    ].some((id) => {
      const el = appRuntime.$(id);
      return el && !el.classList.contains('hidden');
    });
    if (blocked) return;

    let seen = false;
    try { seen = localStorage.getItem(appRuntime.PUSH_MODAL_SEEN_KEY) === '1'; } catch {}
    if (seen && !appRuntime.pendingPushPromptId) return;

    const titleEl = appRuntime.$('push-perm-title');
    const copyEl = appRuntime.$('push-perm-copy');
    const allowBtn = appRuntime.$('btn-push-modal-allow');
    const laterBtn = appRuntime.$('btn-push-modal-later');

    if (isIosNonStandalone()) {
      if (titleEl) titleEl.textContent = 'Notifiche su iPhone';
      if (copyEl) copyEl.textContent = 'Per ricevere i promemoria della streak (12:00 e 23:00), tocca Condividi → "Aggiungi alla schermata Home" e apri Meowl dall’icona.';
      if (allowBtn) {
        allowBtn.textContent = 'Ho capito';
        allowBtn.dataset.mode = 'ios-info';
      }
      laterBtn?.classList.add('hidden');
      modal.classList.remove('hidden');
      return;
    }

    if (!isPushSupported() || Notification.permission === 'denied') return;
    const sub = await getPushSubscription();
    if (sub) {
      if (appRuntime.pendingPushPromptId && appRuntime.state?.profile?.id) {
        try { localStorage.setItem('meowl_seen_push_prompt_' + appRuntime.state.profile.id, appRuntime.pendingPushPromptId); } catch {}
        appRuntime.pendingPushPromptId = null;
      }
      return;
    }
    if (Notification.permission !== 'default' && !appRuntime.pendingPushPromptId) return;

    if (titleEl) titleEl.textContent = 'Attiva le Notifiche Streak';
    if (copyEl) copyEl.textContent = 'Ricevi un promemoria alle 12:00 e un avviso URGENTE alle 23:00 prima che la tua serie si spenga a mezzanotte!';
    if (allowBtn) {
      allowBtn.textContent = '🔔 Attiva Notifiche';
      allowBtn.dataset.mode = 'enable';
    }
    laterBtn?.classList.remove('hidden');
    modal.classList.remove('hidden');
  }

  async function maybeShowPushOptinBanner() {
    const banner = appRuntime.$('push-optin-banner');
    if (!banner || !appRuntime.USE_SUPABASE || !appRuntime.state?.profile?.id) return;
    if (isIosNonStandalone() || !isPushSupported()) {
      banner.classList.add('hidden');
      return;
    }
    let seen = false;
    try { seen = localStorage.getItem(appRuntime.PUSH_PROMPT_SEEN_KEY) === '1'; } catch {}
    if (seen || Notification.permission !== 'default') {
      banner.classList.add('hidden');
      return;
    }
    const sub = await getPushSubscription();
    if (sub) {
      banner.classList.add('hidden');
      return;
    }
    banner.classList.remove('hidden');
  }

  return {
    isIosNonStandalone,
    isPushSupported,
    urlBase64ToUint8Array,
    getPushSubscription,
    getCurrentSessionToken,
    setSwitchBtnState,
    syncPushUi,
    applySyncedPushSlots,
    syncExistingPushSubscriptionToDb,
    enableStreakPush,
    disableStreakPush,
    togglePushSlotPref,
    sendTestPush,
    triggerAdminStreakPush,
    renderAdminPushTargets,
    submitAdminCustomPush,
    maybeShowPushPermissionModal,
    maybeShowPushOptinBanner,
  };
}
