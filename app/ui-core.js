// Domain: ui-core. Cross-domain calls use the injected service registry.
export function createUiCore(appRuntime, appServices) {
  function showToast(msg) {
    const el = appRuntime.$('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(appRuntime.toastTimeout);
    appRuntime.toastTimeout = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function isGameModalOpen() {
    return Boolean(appRuntime.$('game-modal') && !appRuntime.$('game-modal').classList.contains('hidden'));
  }

  function formatNotifBadge(count) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (n <= 0) return '';
    return n > 9 ? '9+' : String(n);
  }

  function setNotifBadge(el, count) {
    if (!el) return;
    const txt = formatNotifBadge(count);
    el.textContent = txt;
    el.classList.toggle('hidden', !txt);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  return {
    showToast,
    isGameModalOpen,
    formatNotifBadge,
    setNotifBadge,
    escapeHtml,
  };
}
