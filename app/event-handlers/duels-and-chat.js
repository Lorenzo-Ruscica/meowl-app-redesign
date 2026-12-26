
export function bindDuelsAndChat(appRuntime, appServices) {
    // Duelli 1v1 events
    appRuntime.$('btn-refresh-duels')?.addEventListener('click', async () => {
      await appServices.loadMyDuels();
      appServices.showToast('Duelli aggiornati');
    });
    appRuntime.$('duel-opponents-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-duel-send]');
      if (!btn) return;
      const gameId = appRuntime.$('duel-game-select')?.value || 'blockblast';
      appServices.openMiniGame(gameId, {
        mode: 'send',
        opponentId: btn.dataset.duelSend,
        opponentName: btn.dataset.duelName || 'Amico'
      });
    });
    const handleDuelRequestClick = (e) => {
      const acc = e.target.closest('[data-duel-accept]');
      if (acc) {
        const duel = appRuntime.myDuels.find((d) => d.id === acc.dataset.duelAccept);
        if (!duel) return;
        appServices.openMiniGame(duel.game_id, {
          mode: 'accept',
          duelId: duel.id,
          challengerId: duel.challenger_id,
          opponentName: duel.challenger_name,
          targetScore: duel.challenger_score
        });
        return;
      }
      const sur = e.target.closest('[data-duel-surrender]');
      if (sur) appServices.surrenderDuelChallenge(sur.dataset.duelSurrender);
    };
    appRuntime.$('duel-requests-list')?.addEventListener('click', handleDuelRequestClick);
    appRuntime.$('duel-requests-extra')?.addEventListener('click', handleDuelRequestClick);
    appRuntime.$('btn-duel-requests-more')?.addEventListener('click', () => {
      appRuntime.duelReqExpanded = !appRuntime.duelReqExpanded;
      appServices.renderDuelsView();
    });
    appRuntime.$('btn-duel-wins-more')?.addEventListener('click', () => {
      appRuntime.duelWinsExpanded = !appRuntime.duelWinsExpanded;
      appServices.renderDuelsView();
    });

    appRuntime.$('chat-messages')?.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-admin-del-chat]');
      if (delBtn) {
        const mid = delBtn.dataset.adminDelChat;
        if (!window.confirm('Eliminare definitivamente questo messaggio dalla chat?')) return;
        if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
          const { error } = await appRuntime.supabase.rpc('admin_delete_chat_message', { p_message_id: mid });
          if (error) {
            appServices.showToast(error.message || 'Errore eliminazione messaggio');
            return;
          }
        }
        if (Array.isArray(appRuntime.state?.messages)) {
          appRuntime.state.messages = appRuntime.state.messages.filter((m) => m.id !== mid);
        }
        appServices.renderCircleChat(false);
        appServices.updateChatMentionBadges();
        appServices.showToast('Messaggio eliminato');
        return;
      }
      const muteBtn = e.target.closest('[data-admin-mute-chat]');
      if (muteBtn) {
        await appServices.promptAdminMuteUser(muteBtn.dataset.adminMuteChat, muteBtn.dataset.muteLabel || 'questo utente', false);
        return;
      }
      const btn = e.target.closest('[data-chat-open-game]');
      if (btn) appServices.openMiniGame(btn.dataset.chatOpenGame);
      if (appServices.getUnreadMentionCount() > 0) appServices.markChatMentionsRead();
    });

    appRuntime.$('chat-input')?.addEventListener('input', appServices.updateChatMentionMenu);
    appRuntime.$('chat-mention-menu')?.addEventListener('click', (e) => {
      const opt = e.target.closest('[data-mention-insert]');
      if (!opt) return;
      const input = appRuntime.$('chat-input');
      if (!input) return;
      const handle = opt.dataset.mentionInsert;
      const val = input.value || '';
      const caret = typeof input.selectionStart === 'number' ? input.selectionStart : val.length;
      const before = val.slice(0, caret).replace(/@([a-zA-Z0-9._-]{0,24})$/, `@${handle} `);
      const after = val.slice(caret);
      input.value = before + after;
      input.focus();
      input.setSelectionRange(before.length, before.length);
      appServices.hideChatMentionMenu();
    });

    appRuntime.$('chat-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = appRuntime.$('chat-input');
      const text = input.value.trim();
      if (!text) return;
      const ok = await appServices.sendCircleMessage(text);
      if (ok) input.value = '';
    });

}
