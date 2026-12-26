import { getCharacter } from '../characters.js';

// Domain: announcements. Cross-domain calls use the injected service registry.
export function createAnnouncements(appRuntime, appServices) {
  function getSeenAnnouncementIds() {
    try { return new Set(JSON.parse(localStorage.getItem(appRuntime.SEEN_ANN_KEY) || '[]')); }
    catch { return new Set(); }
  }

  function markAnnouncementSeen(id) {
    const seen = getSeenAnnouncementIds();
    seen.add(id);
    const arr = Array.from(seen).slice(-50);
    try { localStorage.setItem(appRuntime.SEEN_ANN_KEY, JSON.stringify(arr)); } catch {}
  }

  function canShowAnnouncementNow() {
    if (!appRuntime.launcherDismissed) return false;
    if (!appRuntime.$('auth-screen')?.classList.contains('hidden')) return false;
    if (!appRuntime.$('launcher-screen')?.classList.contains('hidden')) return false;
    if (!appRuntime.$('onboarding-modal')?.classList.contains('hidden')) return false;
    if (!appRuntime.$('game-modal')?.classList.contains('hidden')) return false; // Mai mentre il player è in partita!
    if (!appRuntime.$('streak-fire-modal')?.classList.contains('hidden')) return false;
    if (!appRuntime.$('announcement-modal')?.classList.contains('hidden')) return false;
    return true;
  }

  function showNextAnnouncement() {
    const modal = appRuntime.$('announcement-modal');
    if (!modal || !appRuntime.unreadAnnouncements.length) return;
    if (!canShowAnnouncementNow()) return;

    const ann = appRuntime.unreadAnnouncements.shift();
    if (!ann) return;
    markAnnouncementSeen(ann.id);

    const char = getCharacter(ann.author_avatar || 'meowl');
    if (appRuntime.$('ann-modal-avatar')) appRuntime.$('ann-modal-avatar').src = char.img;
    const dateStr = ann.created_at
      ? new Date(ann.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
      : '';
    appRuntime.$('ann-modal-meta').textContent = `Annuncio da ${ann.author_name || 'Admin'}${dateStr ? ' · ' + dateStr : ''}`;
    appRuntime.$('ann-modal-title').textContent = ann.title;
    appRuntime.$('ann-modal-body').textContent = ann.body;
    modal.classList.remove('hidden');
  }

  async function checkUnreadAnnouncements() {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase || !appRuntime.state?.profile?.id) return;
    const { data } = await appRuntime.supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);
    if (!data || !data.length) return;
    // Ignora/marca come letti tutti gli annunci vecchi: gli utenti offline vedono SOLO l'ultimo!
    for (let i = 1; i < data.length; i++) {
      markAnnouncementSeen(data[i].id);
    }
    const latest = data[0];
    const seen = getSeenAnnouncementIds();
    if (latest && !seen.has(latest.id)) {
      if (!appRuntime.unreadAnnouncements.some((u) => u.id === latest.id)) {
        appRuntime.unreadAnnouncements.push(latest);
      }
    }
  }

  function subscribeAnnouncements() {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase) return;
    if (appRuntime.announcementChannel) {
      appRuntime.supabase.removeChannel(appRuntime.announcementChannel);
      appRuntime.announcementChannel = null;
    }
    appRuntime.announcementChannel = appRuntime.supabase
      .channel('meowl-global-announcements')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'announcements' },
        (payload) => {
          const ann = payload.new;
          if (!ann || !appRuntime.state?.profile?.id) return;
          if (getSeenAnnouncementIds().has(ann.id)) return;
          appRuntime.unreadAnnouncements.push(ann);
          showNextAnnouncement();
        }
      )
      .subscribe();
  }

  return {
    getSeenAnnouncementIds,
    markAnnouncementSeen,
    canShowAnnouncementNow,
    showNextAnnouncement,
    checkUnreadAnnouncements,
    subscribeAnnouncements,
  };
}
