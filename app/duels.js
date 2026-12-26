import { GAMES_CATALOG } from '../game-catalog.js';
import { getCharacter } from '../characters.js';

// Domain: duels. Cross-domain calls use the injected service registry.
export function createDuels(appRuntime, appServices) {
  async function loadMyDuels() {
    if (!appRuntime.state?.profile?.id) return;
    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      const { data, error } = await appRuntime.supabase.rpc('get_my_duels');
      if (!error && Array.isArray(data)) appRuntime.myDuels = data;
    }
    renderDuelsView();
  }

  function getDuelsSeenKey() {
    return `meowl_duels_seen_at_${appRuntime.state?.profile?.id || 'demo'}`;
  }

  function getDuelsSeenAt() {
    try {
      const raw = Number(localStorage.getItem(getDuelsSeenKey()) || '0');
      return Number.isFinite(raw) ? raw : 0;
    } catch {
      return 0;
    }
  }

  function markDuelsOutcomesRead() {
    try { localStorage.setItem(getDuelsSeenKey(), String(Date.now())); } catch {}
    renderDuelsView();
  }

  function subscribeDuelsRealtime() {
    if (!appRuntime.USE_SUPABASE || !appRuntime.supabase || !appRuntime.state?.profile?.id) return;
    if (appRuntime.duelsChannel) {
      appRuntime.supabase.removeChannel(appRuntime.duelsChannel);
      appRuntime.duelsChannel = null;
    }
    const myId = appRuntime.state.profile.id;
    appRuntime.duelsChannel = appRuntime.supabase
      .channel(`meowl-duels-${myId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'duels' }, (payload) => {
        const row = payload.new || payload.old;
        if (!row || (row.challenger_id !== myId && row.opponent_id !== myId)) return;
        loadMyDuels();
      })
      .subscribe();
  }

  function updateDuelBadge(totalCount) {
    appServices.setNotifBadge(appRuntime.$('duel-nav-badge'), totalCount);
  }

  function renderDuelRequestRow(d) {
    const meta = GAMES_CATALOG.find((g) => g.id === d.game_id);
    const char = getCharacter(d.challenger_avatar);
    const when = appServices.formatLastSeen(d.created_at);
    const unit = meta?.unit || 'pt';
    return `
      <div class="duel-row">
        <div class="duel-row-left">
          <img src="${char.img}" alt="${appServices.escapeHtml(d.challenger_name)}" class="duel-mini-av" loading="lazy" decoding="async" />
          <div class="duel-row-info">
            <div class="duel-row-title">${appServices.escapeHtml(d.challenger_name)} · ${appServices.escapeHtml(meta?.name || d.game_id)}</div>
            <div class="duel-row-sub">Batti <b>${d.challenger_score} ${unit}</b> · ${appServices.escapeHtml(when)}</div>
          </div>
        </div>
        <div class="duel-row-actions">
          <button type="button" class="btn btn-primary btn-xs" data-duel-accept="${d.id}">Accetta</button>
          <button type="button" class="btn btn-surrender btn-xs" data-duel-surrender="${d.id}">Arrenditi</button>
        </div>
      </div>`;
  }

  function renderDuelHistoryRow(d, myId) {
    const meta = GAMES_CATALOG.find((g) => g.id === d.game_id);
    const iWasChallenger = d.challenger_id === myId;
    const oppName = iWasChallenger ? d.opponent_name : d.challenger_name;
    const oppAv = iWasChallenger ? d.opponent_avatar : d.challenger_avatar;
    const mySc = iWasChallenger ? d.challenger_score : d.opponent_score;
    const oppSc = iWasChallenger ? d.opponent_score : d.challenger_score;
    const char = getCharacter(oppAv);
    const unit = meta?.unit || 'pt';
    const when = appServices.formatLastSeen(d.completed_at || d.created_at);
    const isSurrender = d.status === 'surrendered';
    const isWin = d.winner_id === myId;
    const isTie = !d.winner_id && !isSurrender;
    const scoreCls = isWin ? 'duel-win-score' : isTie ? 'duel-tie-score' : 'duel-loss-score';
    const outcomeTag = isSurrender
      ? (isWin ? 'Vinta · Avversario arreso' : 'Arreso')
      : (isWin ? 'Vinta' : isTie ? 'Pareggio' : 'Persa');
    const rightBadge = isSurrender
      ? `<span class="duel-surrender-badge ${isWin ? 'is-win' : 'is-loss'}">Arreso</span>`
      : `<span class="${scoreCls}">${mySc}–${oppSc} ${unit}</span>`;
    return `
      <div class="duel-row">
        <div class="duel-row-left">
          <img src="${char.img}" alt="${appServices.escapeHtml(oppName)}" class="duel-mini-av" loading="lazy" decoding="async" />
          <div class="duel-row-info">
            <div class="duel-row-title">vs ${appServices.escapeHtml(oppName)} · ${appServices.escapeHtml(meta?.name || d.game_id)}</div>
            <div class="duel-row-sub">${outcomeTag} · ${appServices.escapeHtml(when)}</div>
          </div>
        </div>
        ${rightBadge}
      </div>`;
  }

  function renderDuelsView() {
    if (!appRuntime.state?.profile?.id) return;
    const myId = appRuntime.state.profile.id;

    // 1. Lista giocatori Cerchia per lanciare una sfida
    const oppList = appRuntime.$('duel-opponents-list');
    if (oppList) {
      const friends = appRuntime.state.friends || [];
      if (!friends.length) {
        oppList.innerHTML = `<div class="muted-small">Nessun amico disponibile.</div>`;
      } else {
        oppList.innerHTML = friends.map((f) => {
          const char = getCharacter(f.avatar_id);
          return `
            <div class="duel-row">
              <div class="duel-row-left">
                <img src="${char.img}" alt="${appServices.escapeHtml(f.display_name)}" class="duel-mini-av" loading="lazy" decoding="async" />
                <div class="duel-row-info">
                  <div class="duel-row-title">${appServices.escapeHtml(f.display_name)}</div>
                  <div class="duel-row-sub">${appServices.escapeHtml(char.name)} · ${f.streak_days || 0} streak</div>
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-xs" data-duel-send="${f.id}" data-duel-name="${appServices.escapeHtml(f.display_name)}">Sfida</button>
            </div>`;
        }).join('');
      }
    }

    // 2. Richieste di sfida in arrivo (3 visibili + dropdown per le altre)
    const incoming = appRuntime.myDuels.filter((d) => d.status === 'pending' && d.opponent_id === myId && GAMES_CATALOG.some(g=>g.id===d.game_id));
    const duelsSeenAt = getDuelsSeenAt();
    const unreadOutcomes = appRuntime.myDuels.filter((d) => {
      if (!GAMES_CATALOG.some(g=>g.id===d.game_id) || (d.status !== 'completed' && d.status !== 'surrendered')) return false;
      const ts = Date.parse(d.completed_at || d.created_at || 0);
      return ts > duelsSeenAt;
    });
    updateDuelBadge(incoming.length + unreadOutcomes.length);
    const pendPill = appRuntime.$('duel-pending-pill');
    if (pendPill) pendPill.textContent = String(incoming.length);

    const reqList = appRuntime.$('duel-requests-list');
    const reqMoreBtn = appRuntime.$('btn-duel-requests-more');
    const reqExtra = appRuntime.$('duel-requests-extra');
    if (reqList) {
      if (!incoming.length) {
        reqList.innerHTML = `<div class="muted-small">Nessuna richiesta.</div>`;
        reqMoreBtn?.classList.add('hidden');
        reqExtra?.classList.add('hidden');
      } else {
        reqList.innerHTML = incoming.slice(0, 3).map(renderDuelRequestRow).join('');
        const rest = incoming.slice(3);
        if (rest.length > 0 && reqMoreBtn && reqExtra) {
          reqMoreBtn.classList.remove('hidden');
          if (appRuntime.$('duel-requests-more-label')) {
            appRuntime.$('duel-requests-more-label').textContent = appRuntime.duelReqExpanded
              ? `Nascondi (${rest.length})`
              : `Mostra altre ${rest.length}`;
          }
          reqMoreBtn.setAttribute('aria-expanded', appRuntime.duelReqExpanded ? 'true' : 'false');
          reqExtra.classList.toggle('hidden', !appRuntime.duelReqExpanded);
          reqExtra.innerHTML = appRuntime.duelReqExpanded ? rest.map(renderDuelRequestRow).join('') : '';
        } else {
          reqMoreBtn?.classList.add('hidden');
          reqExtra?.classList.add('hidden');
        }
      }
    }

    // 3. Registro battaglie (tutte le 1v1 completate o arrese: vinte verdi, perse/arrese rosse, 3 visibili + dropdown)
    const completed = appRuntime.myDuels.filter((d) => GAMES_CATALOG.some(g=>g.id===d.game_id) && (d.status === 'completed' || d.status === 'surrendered'));
    const winsCount = completed.filter((d) => d.winner_id === myId).length;
    const lossesCount = completed.filter((d) => d.winner_id && d.winner_id !== myId).length;
    const winsPill = appRuntime.$('duel-wins-pill');
    if (winsPill) {
      winsPill.textContent = `${winsCount}V · ${lossesCount}S`;
      winsPill.className = winsCount > lossesCount
        ? 'pill pill-live'
        : lossesCount > winsCount
          ? 'pill pill-danger'
          : 'pill pill-gold';
    }

    const winsList = appRuntime.$('duel-wins-list');
    const winsMoreBtn = appRuntime.$('btn-duel-wins-more');
    const winsExtra = appRuntime.$('duel-wins-extra');
    if (winsList) {
      if (!completed.length) {
        winsList.innerHTML = `<div class="muted-small">Nessuna partita conclusa.</div>`;
        winsMoreBtn?.classList.add('hidden');
        winsExtra?.classList.add('hidden');
      } else {
        winsList.innerHTML = completed.slice(0, 3).map((d) => renderDuelHistoryRow(d, myId)).join('');
        const rest = completed.slice(3);
        if (rest.length > 0 && winsMoreBtn && winsExtra) {
          winsMoreBtn.classList.remove('hidden');
          if (appRuntime.$('duel-wins-more-label')) {
            appRuntime.$('duel-wins-more-label').textContent = appRuntime.duelWinsExpanded
              ? `Nascondi (${rest.length})`
              : `Mostra altre ${rest.length}`;
          }
          winsMoreBtn.setAttribute('aria-expanded', appRuntime.duelWinsExpanded ? 'true' : 'false');
          winsExtra.classList.toggle('hidden', !appRuntime.duelWinsExpanded);
          winsExtra.innerHTML = appRuntime.duelWinsExpanded ? rest.map((d) => renderDuelHistoryRow(d, myId)).join('') : '';
        } else {
          winsMoreBtn?.classList.add('hidden');
          winsExtra?.classList.add('hidden');
        }
      }
    }
  }

  async function surrenderDuelChallenge(duelId) {
    const duel = appRuntime.myDuels.find((d) => d.id === duelId);
    const completedAt = new Date().toISOString();
    const winnerId = duel ? duel.challenger_id : null;
    if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
      await appRuntime.supabase.from('duels').update({
        status: 'surrendered',
        winner_id: winnerId,
        opponent_score: null,
        completed_at: completedAt
      }).eq('id', duelId);
    }
    appRuntime.myDuels = appRuntime.myDuels.map((d) => (
      d.id === duelId
        ? { ...d, status: 'surrendered', winner_id: winnerId, opponent_score: null, completed_at: completedAt }
        : d
    ));
    renderDuelsView();
    appServices.showToast('Ti sei arreso alla sfida');
  }

  async function finalizeActiveDuel(finalScore) {
    const ctx = appRuntime.activeDuelContext;
    if (!ctx) return;
    appRuntime.activeDuelContext = null;
    const scoreVal = Math.round(Number(finalScore) || 0);
    const meta = GAMES_CATALOG.find((g) => g.id === ctx.gameId);
    const unit = meta?.unit || 'pt';

    if (ctx.mode === 'send') {
      if (appRuntime.USE_SUPABASE && appRuntime.supabase && appRuntime.state?.profile?.id) {
        const { error } = await appRuntime.supabase.from('duels').insert({
          challenger_id: appRuntime.state.profile.id,
          opponent_id: ctx.opponentId,
          game_id: ctx.gameId,
          challenger_score: scoreVal,
          status: 'pending'
        });
        if (error) {
          appServices.showToast('Errore invio sfida');
          return;
        }
      }
      appServices.showToast(`Sfida inviata a ${ctx.opponentName} (${scoreVal} ${unit})!`);
      setTimeout(() => {
        appServices.closeMiniGame(true);
        loadMyDuels();
      }, 550);
    } else if (ctx.mode === 'accept') {
      const target = Number(ctx.targetScore) || 0;
      const lowerBetter = Boolean(meta?.lowerBetter);
      let myWin = false;
      let tie = false;
      if (scoreVal === target) {
        tie = true;
      } else if (lowerBetter) {
        myWin = scoreVal > 0 && (target <= 0 || scoreVal < target);
      } else {
        myWin = scoreVal > target;
      }
      const winnerId = tie ? null : (myWin ? appRuntime.state.profile.id : ctx.challengerId);
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        await appRuntime.supabase.from('duels').update({
          opponent_score: scoreVal,
          winner_id: winnerId,
          status: 'completed',
          completed_at: new Date().toISOString()
        }).eq('id', ctx.duelId);
      }
      if (myWin) {
        appServices.showToast(`HAI VINTO IL DUELLO vs ${ctx.opponentName}! (${scoreVal} vs ${target} ${unit})`);
      } else if (tie) {
        appServices.showToast(`Pareggio vs ${ctx.opponentName}! (${scoreVal} ${unit})`);
      } else {
        appServices.showToast(`Duello perso vs ${ctx.opponentName} (${scoreVal} vs ${target} ${unit})`);
      }
      setTimeout(() => {
        appServices.closeMiniGame(true);
        loadMyDuels();
      }, 650);
    }
  }

  return {
    loadMyDuels,
    getDuelsSeenKey,
    getDuelsSeenAt,
    markDuelsOutcomesRead,
    subscribeDuelsRealtime,
    updateDuelBadge,
    renderDuelRequestRow,
    renderDuelHistoryRow,
    renderDuelsView,
    surrenderDuelChallenge,
    finalizeActiveDuel,
  };
}
