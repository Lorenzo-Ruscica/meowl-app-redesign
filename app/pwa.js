import { getCharacter } from '../characters.js';

// Domain: pwa. Cross-domain calls use the injected service registry.
export function createPwa(appRuntime, appServices) {
  function showAppUpdateBanner() {
    appRuntime.updateAvailableDetected = true;
    if (appServices.isGameModalOpen()) return;
    const av = appRuntime.$('update-banner-avatar');
    if (av) av.src = getCharacter(appRuntime.state?.profile?.avatar_id || 'meowl').img;
    appRuntime.$('app-update-banner')?.classList.remove('hidden');
  }

  async function checkAppVersionUpdate() {
    if (appRuntime.updateAvailableDetected) {
      showAppUpdateBanner();
      return;
    }
    try {
      appRuntime.swRegistration?.update?.().catch(() => {});
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.version && data.version !== appRuntime.APP_VERSION) {
        showAppUpdateBanner();
      }
    } catch {}
  }

  async function reloadForAppUpdate() {
    if (appRuntime.updateReloadTriggered) return;
    appRuntime.updateReloadTriggered = true;
    const cta = document.querySelector('#btn-app-update-reload .update-banner-cta');
    if (cta) cta.textContent = 'Aggiorno...';
    try {
      if ('caches' in window) {
        const clearPromise = caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => {});
        await Promise.race([clearPromise, new Promise((r) => setTimeout(r, 800))]);
      }
    } catch {}
    try {
      await appRuntime.swRegistration?.update?.();
    } catch {}
    window.location.reload();
  }

  function isStandaloneMode() {
    return (
      window.navigator.standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    );
  }

  function initStandalonePrompt() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      appRuntime.deferredInstallPrompt = e;
      const installBtn = appRuntime.$('btn-a2hs-install');
      const iosSteps = appRuntime.$('a2hs-ios-steps');
      const pointer = appRuntime.$('a2hs-pointer');
      if (installBtn) installBtn.classList.remove('hidden');
      if (iosSteps) iosSteps.classList.add('hidden');
      if (pointer) pointer.classList.add('hidden');
    });

    window.addEventListener('appinstalled', () => {
      appRuntime.deferredInstallPrompt = null;
      hideA2hsGate(true);
      appServices.showToast('App aggiunta alla schermata Home!');
    });

    // Bypass segreto da tastiera PC: digitando "admin" ignora l'avviso per questa sessione
    window.addEventListener('keydown', (e) => {
      const gate = appRuntime.$('a2hs-gate');
      if (!gate || gate.classList.contains('hidden')) return;
      if (e.key && e.key.length === 1 && /[a-z]/i.test(e.key)) {
        appRuntime.adminKeyBuffer = (appRuntime.adminKeyBuffer + e.key.toLowerCase()).slice(-5);
        if (appRuntime.adminKeyBuffer === 'admin') {
          appRuntime.adminKeyBuffer = '';
          hideA2hsGate(true);
          appServices.showToast('Bypass PC Admin attivo per questa sessione');
        }
      }
    });

    enforceStandaloneGate();
  }

  function enforceStandaloneGate() {
    if (!appServices.isTouchMobileDevice()) return;
    if (isStandaloneMode()) return;
    if (sessionStorage.getItem(appRuntime.A2HS_ADMIN_BYPASS_KEY) === '1') return;
    const gate = appRuntime.$('a2hs-gate');
    if (gate) gate.classList.remove('hidden', 'closing');
  }

  function hideA2hsGate(persistSession = true) {
    if (persistSession) sessionStorage.setItem(appRuntime.A2HS_ADMIN_BYPASS_KEY, '1');
    const gate = appRuntime.$('a2hs-gate');
    if (!gate || gate.classList.contains('hidden')) return;
    gate.classList.add('closing');
    setTimeout(() => gate.classList.add('hidden'), 260);
  }

  function disableMobileZoom() {
    const prevent = (e) => e.preventDefault();
    document.addEventListener('gesturestart', prevent, { passive: false });
    document.addEventListener('gesturechange', prevent, { passive: false });
    document.addEventListener('gestureend', prevent, { passive: false });

    document.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });

    let lastTouchEnd = 0;
    document.addEventListener('touchend', (e) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        const tag = e.target?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
        }
      }
      lastTouchEnd = now;
    }, { passive: false });
  }

  return {
    showAppUpdateBanner,
    checkAppVersionUpdate,
    reloadForAppUpdate,
    isStandaloneMode,
    initStandalonePrompt,
    enforceStandaloneGate,
    hideA2hsGate,
    disableMobileZoom,
  };
}
