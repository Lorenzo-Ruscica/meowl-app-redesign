import { pickCircleMember } from '../../arcade-state.js';

export function bindFriendsAndCategories(appRuntime, appServices) {
    appRuntime.$('btn-refresh-friends').addEventListener('click', async () => {
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        const [{ data: circle }, { data: chatRows }] = await Promise.all([
          appRuntime.supabase.rpc('get_circle_leaderboard'),
          appRuntime.supabase.from('circle_messages').select('*').order('created_at', { ascending: false }).limit(40)
        ]);
        if (circle) appRuntime.state.friends = circle.filter((c) => c.id !== appRuntime.state.profile.id).map(pickCircleMember);
        if (chatRows) appRuntime.state.messages = chatRows.reverse();
      }
      appServices.renderFriends();
      appServices.renderCircleChat(true);
      appServices.showToast('Amici e chat aggiornati');
    });

    appRuntime.$('games-cat-tabs')?.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-games-cat]');
      if (!pill) return;
      appRuntime.selectedGamesCat = pill.dataset.gamesCat;
      document.querySelectorAll('#games-cat-tabs .filter-pill').forEach((p) => {
        p.classList.toggle('active', p === pill);
      });
      appServices.renderGamesGrid();
    });

}
