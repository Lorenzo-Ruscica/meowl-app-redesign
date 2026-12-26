import { GAMES_CATALOG } from '../../game-catalog.js';

export function bindLeaderboard(appRuntime, appServices) {
  // Populate native fallback and refresh the enhanced menu.
  const select=appRuntime.$('lb-game-tabs');
  if(select){
    select.innerHTML=GAMES_CATALOG.map(g=>`<option value="${g.id}">${g.name}</option>`).join('');
    select.value=appRuntime.selectedLbGameId||'blockblast';
    select._meowlSelectSync?.();
    select.addEventListener('change',()=>appServices.loadGameLeaderboard(select.value));
  }
  appRuntime.$('btn-refresh-leaderboard')?.addEventListener('click', async () => {
    await appServices.loadGameLeaderboard(appRuntime.selectedLbGameId);
    appServices.showToast('Classifica aggiornata');
  });
}
