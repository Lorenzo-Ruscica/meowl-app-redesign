import { getCharacter } from '../characters.js';
import { GAMES_CATALOG } from '../game-catalog.js';
import { icon } from '../icons.js';

// Domain: community. Cross-domain calls use the injected service registry.
export function createCommunity(appRuntime, appServices) {
  async function syncChatAndDuelsBackground() {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase || !appRuntime.state?.profile?.id) return;
    if (appRuntime.communitySyncInFlight || document.visibilityState !== 'visible' || appServices.isGameModalOpen()) return;
    appRuntime.communitySyncInFlight = true;
    try {
      const { data: chatRows } = await appRuntime.supabase
        .from('circle_messages')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);
      if (Array.isArray(chatRows) && appRuntime.state) {
        const prevIds = new Set((appRuntime.state.messages || []).map((m) => m.id));
        const ordered = chatRows.slice().reverse();
        const newMsgs = ordered.filter((m) => !prevIds.has(m.id));
        appRuntime.state.messages = ordered;
        updateChatMentionBadges();
        if (appRuntime.$('view-friends')?.classList.contains('active')) {
          if (newMsgs.length > 0 || prevIds.size !== ordered.length) {
            renderCircleChat(newMsgs.length > 0);
          }
        } else if (newMsgs.length > 0) {
          const mention = [...newMsgs].reverse().find((m) => messageMentionsMe(m));
          if (mention) {
            appServices.showToast(`${mention.display_name || 'Un amico'} ti ha menzionato in chat`);
          }
        }
      }
      await appServices.loadMyDuels();
    } catch {
    } finally {
      appRuntime.communitySyncInFlight = false;
    }
  }

  function startCommunitySyncLoop() {
    clearInterval(appRuntime.communitySyncInterval);
    appRuntime.communitySyncInterval = setInterval(syncChatAndDuelsBackground, 20000);
  }

  function applyChatVisibility() {
    const hidden = Boolean(appRuntime.state?.profile?.chat_hidden);
    document.querySelectorAll('#view-friends .chat-card').forEach((el) => el.classList.toggle('hidden', hidden));
  }

  function renderFriends() {
    applyChatVisibility();
    const list = appRuntime.$('friends-list');
    const p = appRuntime.state.profile;
    const allMembers = [
      {
        id: p.id,
        display_name: p.display_name === 'Tu' ? 'Tu' : `${p.display_name} (Tu)`,
        avatar_id: p.avatar_id,
        streak_days: p.streak_days,
        last_seen_at: p.last_seen_at || new Date().toISOString(),
        current_game: p.current_game || null,
        current_game_score: p.current_game_score ?? null
      },
      ...appRuntime.state.friends
    ].sort((a, b) => (Date.parse(b.last_seen_at || 0) - Date.parse(a.last_seen_at || 0)) || b.streak_days - a.streak_days);

    const now = Date.now();
    list.innerHTML = allMembers.map((m, idx) => {
      const char = getCharacter(m.avatar_id);
      const isPlayingNow = Boolean(m.current_game && m.last_seen_at && (now - Date.parse(m.last_seen_at)) < 10 * 60000);
      const seenLabel = appServices.formatLastSeen(m.last_seen_at);
      const isOffline = !isPlayingNow && seenLabel !== 'Online ora';

      const badgeClass = isPlayingNow ? 'live-playing' : isOffline ? 'live-offline' : 'live-off';
      const playingMeta = isPlayingNow ? GAMES_CATALOG.find((g) => g.id === m.current_game) : null;
      const playingScoreTxt = (isPlayingNow && m.current_game_score != null)
        ? ` · ${m.current_game_score} ${appServices.escapeHtml(playingMeta?.unit || 'pt')}`
        : '';
      const badgeText = isPlayingNow
        ? `Gioca: ${appServices.escapeHtml(appServices.getGameNameById(m.current_game))}${playingScoreTxt}`
        : appServices.escapeHtml(seenLabel);

      return `
        <div class="friend-card">
          <div class="friend-left">
            <span class="friend-rank">#${idx + 1}</span>
            <img src="${char.img}" alt="${appServices.escapeHtml(char.name)}" class="friend-avatar" />
            <div>
              <div class="friend-name">${appServices.escapeHtml(m.display_name)}</div>
              <div class="friend-sub">
                <span>${appServices.escapeHtml(char.name)}</span>
                <span>·</span>
                <span>${icon('flame', 11, 'ico-amber')} ${m.streak_days}g</span>
              </div>
            </div>
          </div>
          <span class="friend-live-badge ${badgeClass}">
            <span class="mini-dot"></span>
            ${badgeText}
          </span>
        </div>`;
    }).join('');
  }

  function getChatSeenKey() {
    return `meowl_chat_seen_at_${appRuntime.state?.profile?.id || 'demo'}`;
  }

  function getChatSeenAt() {
    try {
      const raw = Number(localStorage.getItem(getChatSeenKey()) || '0');
      return Number.isFinite(raw) ? raw : 0;
    } catch {
      return 0;
    }
  }

  function normalizeMentionHandle(str) {
    return String(str || '').trim().toLowerCase().replace(/^@+/, '').replace(/\s+/g, '');
  }

  function isMyMentionToken(token) {
    const clean = normalizeMentionHandle(token);
    if (!clean || !appRuntime.state?.profile) return false;
    const u = normalizeMentionHandle(appRuntime.state.profile.username);
    const d = normalizeMentionHandle(appRuntime.state.profile.display_name);
    const dFirst = String(appRuntime.state.profile.display_name || '').trim().toLowerCase().split(/\s+/)[0] || '';
    return (u && clean === u) || (d && clean === d) || (dFirst.length >= 2 && clean === dFirst);
  }

  function messageMentionsMe(msg) {
    if (!msg || !appRuntime.state?.profile || msg.user_id === appRuntime.state.profile.id) return false;
    const body = String(msg.body || '');
    if (!body.includes('@') || body.startsWith('[[SCORE|')) return false;
    const matches = body.match(/@([a-zA-Z0-9._-]{2,24})/g);
    if (!matches) return false;
    return matches.some((tok) => isMyMentionToken(tok));
  }

  function getUnreadMentionCount() {
    if (!appRuntime.state?.profile) return 0;
    const seenAt = getChatSeenAt();
    const msgs = Array.isArray(appRuntime.state.messages) ? appRuntime.state.messages : [];
    let count = 0;
    for (const m of msgs) {
      const ts = m.created_at ? Date.parse(m.created_at) : 0;
      if (ts > seenAt && messageMentionsMe(m)) count += 1;
    }
    return count;
  }

  function updateChatMentionBadges() {
    const cnt = appRuntime.state?.profile?.chat_hidden ? 0 : getUnreadMentionCount();
    appServices.setNotifBadge(appRuntime.$('friends-nav-badge'), cnt);
    appServices.setNotifBadge(appRuntime.$('chat-mention-badge'), cnt);
  }

  function markChatMentionsRead() {
    clearTimeout(appRuntime.chatMentionReadTimer);
    appRuntime.chatMentionReadTimer = null;
    try { localStorage.setItem(getChatSeenKey(), String(Date.now())); } catch {}
    updateChatMentionBadges();
  }

  function getMentionableUsers() {
    const myId = appRuntime.state?.profile?.id;
    const src = [...(appRuntime.state?.friends || [])];
    const seen = new Set();
    const out = [];
    for (const u of src) {
      if (!u || u.id === myId || seen.has(u.id)) continue;
      seen.add(u.id);
      const handle = String(u.username || u.display_name || '').trim().replace(/\s+/g, '') || 'utente';
      out.push({
        id: u.id,
        handle,
        display_name: u.display_name || handle,
        avatar_id: u.avatar_id || 'meowl'
      });
    }
    return out;
  }

  function hideChatMentionMenu() {
    appRuntime.$('chat-mention-menu')?.classList.add('hidden');
  }

  function updateChatMentionMenu() {
    const input = appRuntime.$('chat-input');
    const menu = appRuntime.$('chat-mention-menu');
    if (!input || !menu) return;
    const val = input.value || '';
    const caret = typeof input.selectionStart === 'number' ? input.selectionStart : val.length;
    const before = val.slice(0, caret);
    const m = before.match(/(?:^|\s)@([a-zA-Z0-9._-]{0,24})$/);
    if (!m) {
      hideChatMentionMenu();
      return;
    }
    const q = m[1].toLowerCase();
    const matches = getMentionableUsers()
      .filter((u) => !q || u.handle.toLowerCase().includes(q) || u.display_name.toLowerCase().includes(q))
      .slice(0, 6);
    if (!matches.length) {
      hideChatMentionMenu();
      return;
    }
    menu.innerHTML = matches.map((u) => {
      const char = getCharacter(u.avatar_id);
      return `
        <button type="button" class="chat-mention-opt" data-mention-insert="${appServices.escapeHtml(u.handle)}">
          <img src="${char.img}" alt="${appServices.escapeHtml(u.display_name)}" class="chat-mention-av" />
          <span><strong>${appServices.escapeHtml(u.display_name)}</strong> <span class="muted-tiny">@${appServices.escapeHtml(u.handle)}</span></span>
        </button>`;
    }).join('');
    menu.classList.remove('hidden');
  }

  function formatChatMuteRemaining(ms) {
    const totalSec = Math.max(1, Math.ceil(ms / 1000));
    if (totalSec < 60) return `${totalSec}s`;
    const mins = Math.ceil(totalSec / 60);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    return remM > 0 ? `${hrs}h ${remM}m` : `${hrs}h`;
  }

  function updateChatInputState() {
    const input = appRuntime.$('chat-input');
    const btn = appRuntime.$('chat-send-btn');
    const banner = appRuntime.$('chat-mute-banner');
    clearTimeout(appRuntime.chatStateTimer);
    appRuntime.chatStateTimer = null;
    if (!input || !btn) return;

    const now = Date.now();
    const muteUntilMs = appRuntime.state?.profile?.chat_muted_until ? Date.parse(appRuntime.state.profile.chat_muted_until) : 0;
    if (muteUntilMs > now) {
      const remMs = muteUntilMs - now;
      const untilStr = new Date(muteUntilMs).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      input.disabled = true;
      btn.disabled = true;
      btn.textContent = 'Mutato';
      if (banner) {
        banner.textContent = `Chat mutata (${formatChatMuteRemaining(remMs)} rimasti, fino alle ${untilStr}).`;
        banner.classList.remove('hidden');
      }
      appRuntime.chatStateTimer = setTimeout(updateChatInputState, Math.min(remMs + 50, 15000));
      return;
    }

    banner?.classList.add('hidden');
    input.disabled = false;

    const coolRem = appRuntime.chatCooldownUntil - now;
    if (coolRem > 0) {
      const secs = Math.ceil(coolRem / 1000);
      btn.disabled = true;
      btn.textContent = `${secs}s`;
      appRuntime.chatStateTimer = setTimeout(updateChatInputState, 250);
      return;
    }

    btn.disabled = false;
    btn.textContent = 'Invia';
  }

  async function promptAdminMuteUser(uid, label, isCurrentlyMuted = false) {
    const promptMsg = isCurrentlyMuted
      ? `${label} è attualmente mutato.\nInserisci nuovi minuti di mute oppure 0 per smutare:`
      : `Per quanti minuti vuoi togliere il permesso di scrivere in chat a ${label}?\n(es. 5, 30, 60, 1440 · inserisci 0 per smutare)`;
    const raw = window.prompt(promptMsg, isCurrentlyMuted ? '0' : '30');
    if (raw === null) return;
    const mins = Math.floor(Number(raw));
    if (!Number.isFinite(mins) || mins < 0) {
      appServices.showToast('Inserisci un numero valido di minuti (0 per smutare)');
      return;
    }
    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      const { error } = await appRuntime.supabase.rpc('admin_set_chat_mute', {
        p_user_id: uid,
        p_minutes: mins
      });
      if (error) {
        appServices.showToast(error.message || 'Errore aggiornamento mute');
        return;
      }
    }
    appServices.showToast(mins <= 0 ? `🔊 ${label} può tornare a scrivere in chat!` : `🔇 ${label} mutato per ${mins} minuti.`);
    if (appRuntime.$('view-admin')?.classList.contains('active')) {
      await appServices.loadAdminPanelData();
    }
  }

  function subscribeCircleChat() {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase) return;
    if (appRuntime.chatChannel) {
      appRuntime.supabase.removeChannel(appRuntime.chatChannel);
      appRuntime.chatChannel = null;
    }
    const myId = appRuntime.state?.profile?.id;
    appRuntime.chatChannel = appRuntime.supabase
      .channel('meowl-circle-chat')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'circle_messages' },
        (payload) => {
          const msg = payload.new;
          if (!msg || !appRuntime.state) return;
          if (!Array.isArray(appRuntime.state.messages)) appRuntime.state.messages = [];
          if (appRuntime.state.messages.some((m) => m.id === msg.id)) return;
          appRuntime.state.messages.push(msg);
          if (appRuntime.state.messages.length > 60) appRuntime.state.messages.shift();
          renderCircleChat(true);
          if (messageMentionsMe(msg)) {
            updateChatMentionBadges();
            if (appRuntime.$('view-friends')?.classList.contains('active')) {
              clearTimeout(appRuntime.chatMentionReadTimer);
              appRuntime.chatMentionReadTimer = setTimeout(markChatMentionsRead, 2200);
            } else {
              appServices.showToast(`🔔 ${msg.display_name || 'Un amico'} ti ha menzionato in chat!`);
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'circle_messages' },
        (payload) => {
          const delId = payload.old?.id;
          if (!delId || !Array.isArray(appRuntime.state?.messages)) return;
          appRuntime.state.messages = appRuntime.state.messages.filter((m) => m.id !== delId);
          renderCircleChat(false);
          updateChatMentionBadges();
        }
      );

    if (myId) {
      appRuntime.chatChannel = appRuntime.chatChannel.on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${myId}` },
        (payload) => {
          if (!appRuntime.state?.profile || !payload.new) return;
          if ('chat_hidden' in payload.new) {
            appRuntime.state.profile.chat_hidden = Boolean(payload.new.chat_hidden);
            applyChatVisibility();
            updateChatMentionBadges();
          }
          if ('chat_muted_until' in payload.new) {
            appRuntime.state.profile.chat_muted_until = payload.new.chat_muted_until;
            updateChatInputState();
          }
        }
      );
    }

    appRuntime.chatChannel.subscribe();
  }

  async function sendCircleMessage(rawText) {
    const body = String(rawText || '').trim();
    if (!body || !appRuntime.state?.profile || appRuntime.state.profile.chat_hidden) return false;
    const p = appRuntime.state.profile;

    const now = Date.now();
    const muteUntilMs = p.chat_muted_until ? Date.parse(p.chat_muted_until) : 0;
    if (muteUntilMs > now) {
      updateChatInputState();
      appServices.showToast(`🔇 Non puoi scrivere: mutato ancora per ${formatChatMuteRemaining(muteUntilMs - now)}`);
      return false;
    }
    if (now < appRuntime.chatCooldownUntil) {
      const secs = Math.ceil((appRuntime.chatCooldownUntil - now) / 1000);
      updateChatInputState();
      appServices.showToast(`Aspetta ${secs}s prima del prossimo messaggio`);
      return false;
    }

    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      const { data, error } = await appRuntime.supabase
        .from('circle_messages')
        .insert({
          user_id: p.id,
          display_name: p.display_name,
          avatar_id: p.avatar_id || 'meowl',
          body
        })
        .select()
        .single();
      if (error) {
        // Refresh mute status in case admin just muted this user
        const { data: profChk } = await appRuntime.supabase
          .from('profiles')
          .select('chat_muted_until')
          .eq('id', p.id)
          .maybeSingle();
        if (profChk && profChk.chat_muted_until) {
          p.chat_muted_until = profChk.chat_muted_until;
          updateChatInputState();
          appServices.showToast('🔇 Sei stato temporaneamente mutato in chat');
        } else {
          appServices.showToast('Errore invio messaggio');
        }
        return false;
      }
      if (data) {
        if (!Array.isArray(appRuntime.state.messages)) appRuntime.state.messages = [];
        if (!appRuntime.state.messages.some((m) => m.id === data.id)) {
          appRuntime.state.messages.push(data);
        }
      }
    } else {
      if (!Array.isArray(appRuntime.state.messages)) appRuntime.state.messages = [];
      appRuntime.state.messages.push({
        id: 'm_' + Date.now(),
        user_id: p.id,
        display_name: p.display_name,
        avatar_id: p.avatar_id || 'meowl',
        body,
        created_at: new Date().toISOString()
      });
      appServices.saveDemoState();
    }
    appRuntime.chatCooldownUntil = Date.now() + appRuntime.CHAT_COOLDOWN_MS;
    updateChatInputState();
    hideChatMentionMenu();
    markChatMentionsRead();
    renderCircleChat(true);
    return true;
  }

  function formatChatBody(rawBody) {
    const txt = String(rawBody || '').trim();

    // Formato strutturato: [[SCORE|gameId|headline|sub|extraRows]]
    const m = txt.match(/^\[\[SCORE\|([^|\]]+)\|([^|\]]+)\|([^|\]]*)(?:\|([^\]]*))?\]\]$/);
    if (m) {
      const [, gameId, headline, sub, extra] = m;
      const meta = GAMES_CATALOG.find((g) => g.id === gameId);
      const title = meta?.name || 'Mini-Gioco';
      const accent = meta?.accent || '#8b5cf6';
      const isLoss = headline.startsWith('X/');
      let gridHtml = '';
      if (gameId === 'wordle' && extra) {
        const rows = extra.split(',').filter(Boolean).slice(0, 6);
        gridHtml = `<div class="chat-wd-board">${rows.map((row) =>
          `<div class="chat-wd-row">${row.split('').map((ch) => {
            const cls = ch === 'G' ? 'c-g' : ch === 'Y' ? 'c-y' : 'c-b';
            return `<span class="chat-wd-tile ${cls}"></span>`;
          }).join('')}</div>`
        ).join('')}</div>`;
      }
      return `
        <div class="chat-score-card" style="--sc-accent:${accent};">
          <div class="csc-head">
            <span class="csc-ico">${meta?.svg ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${meta.svg}</svg>` : ''}</span>
            <strong class="csc-title">${appServices.escapeHtml(title)}</strong>
            <span class="csc-badge ${isLoss ? 'csc-loss' : ''}">${appServices.escapeHtml(headline)}</span>
          </div>
          ${gridHtml}
          <div class="csc-foot">
            ${sub ? `<span class="csc-sub">${appServices.escapeHtml(sub)}</span>` : '<span></span>'}
            <button type="button" class="csc-play-btn" data-chat-open-game="${appServices.escapeHtml(gameId)}">Sfida</button>
          </div>
        </div>`;
    }

    // Retrocompatibilità per vecchi messaggi "Parola del Giorno 3/6 · 🟩🟨⬛..."
    const legacy = txt.match(/^Parola del Giorno\s+([1-6X]\/6)\s*·\s*(.+)$/);
    if (legacy) {
      const [, scoreTag, rawEmoji] = legacy;
      const rows = rawEmoji.trim().split(/\s+/).filter(Boolean).slice(0, 6);
      const isLoss = scoreTag.startsWith('X/');
      const gridHtml = `<div class="chat-wd-board">${rows.map((row) =>
        `<div class="chat-wd-row">${Array.from(row).map((ch) => {
          const cls = ch === '🟩' ? 'c-g' : ch === '🟨' ? 'c-y' : 'c-b';
          return `<span class="chat-wd-tile ${cls}"></span>`;
        }).join('')}</div>`
      ).join('')}</div>`;
      return `
        <div class="chat-score-card" style="--sc-accent:#34d399;">
          <div class="csc-head">
            <strong class="csc-title">Parola del Giorno</strong>
            <span class="csc-badge ${isLoss ? 'csc-loss' : ''}">${appServices.escapeHtml(scoreTag)}</span>
          </div>
          ${gridHtml}
          <div class="csc-foot">
            <span class="csc-sub">Sfida Daily</span>
            <button type="button" class="csc-play-btn" data-chat-open-game="wordle">Sfida</button>
          </div>
        </div>`;
    }

    const escapedTxt = appServices.escapeHtml(txt).replace(/@([a-zA-Z0-9._-]{2,24})/g, (full, handle) => {
      const meCls = isMyMentionToken(handle) ? ' me' : '';
      return `<span class="chat-mention${meCls}">${full}</span>`;
    });
    return `<p class="chat-text">${escapedTxt}</p>`;
  }

  function scrollChatToBottom() {
    const box = appRuntime.$('chat-messages');
    if (!box) return;
    const snap = () => { box.scrollTop = box.scrollHeight; };
    snap();
    requestAnimationFrame(() => {
      snap();
      requestAnimationFrame(snap);
    });
    setTimeout(snap, 60);
  }

  function renderCircleChat(scrollToBottom = false) {
    const box = appRuntime.$('chat-messages');
    if (!box || !appRuntime.state) return;
    const msgs = Array.isArray(appRuntime.state.messages) ? appRuntime.state.messages : [];
    if (msgs.length === 0) {
      box.innerHTML = `<div class="chat-empty">Nessun messaggio ancora. Rompi il ghiaccio con gli Amici!</div>`;
      return;
    }

    // Calcola posizione scroll PRIMA di riscrivere innerHTML (che altrimenti la resetta a 0!)
    const prevScrollTop = box.scrollTop;
    const wasHiddenOrEmpty = box.clientHeight === 0 || box.scrollHeight <= box.clientHeight;
    const wasNearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;

    const myId = appRuntime.state.profile.id;
    const isAdmin = Boolean(appRuntime.state.profile.is_admin);
    box.innerHTML = msgs.map((m) => {
      const isMine = m.user_id === myId;
      const char = getCharacter(m.avatar_id);
      const timeStr = m.created_at
        ? new Date(m.created_at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
        : '';
      const modBtns = isAdmin
        ? `<span class="chat-admin-actions">${!isMine ? `<button type="button" class="chat-mod-btn" data-admin-mute-chat="${appServices.escapeHtml(m.user_id)}" data-mute-label="${appServices.escapeHtml(m.display_name || 'Utente')}" title="Muta temporaneamente">🔇</button>` : ''}<button type="button" class="chat-mod-btn" data-admin-del-chat="${appServices.escapeHtml(m.id)}" title="Elimina messaggio">🗑</button></span>`
        : '';
      return `
        <div class="chat-msg ${isMine ? 'mine' : ''}">
          <img src="${char.img}" alt="${appServices.escapeHtml(m.display_name)}" class="chat-avatar" loading="lazy" decoding="async" />
          <div class="chat-bubble">
            <div class="chat-meta">
              <span class="chat-author">${appServices.escapeHtml(isMine ? 'Tu' : m.display_name)}</span>
              <span class="chat-time">${timeStr}</span>
              ${modBtns}
            </div>
            ${formatChatBody(m.body)}
          </div>
        </div>`;
    }).join('');

    updateChatMentionBadges();

    if (scrollToBottom || wasNearBottom || wasHiddenOrEmpty) {
      scrollChatToBottom();
    } else {
      box.scrollTop = prevScrollTop;
    }
  }

  return {
    syncChatAndDuelsBackground,
    startCommunitySyncLoop,
    applyChatVisibility,
    renderFriends,
    getChatSeenKey,
    getChatSeenAt,
    normalizeMentionHandle,
    isMyMentionToken,
    messageMentionsMe,
    getUnreadMentionCount,
    updateChatMentionBadges,
    markChatMentionsRead,
    getMentionableUsers,
    hideChatMentionMenu,
    updateChatMentionMenu,
    formatChatMuteRemaining,
    updateChatInputState,
    promptAdminMuteUser,
    subscribeCircleChat,
    sendCircleMessage,
    formatChatBody,
    scrollChatToBottom,
    renderCircleChat,
  };
}
