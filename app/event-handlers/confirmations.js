import { createDefaultDemoState } from '../../arcade-state.js';
import { getRandomQuote } from '../../characters.js';

export function createConfirmations(appRuntime, appServices) {
    function openMeowlConfirm(stage) {
      appRuntime.meowlConfirmAction = stage;
      const modal = appRuntime.$('meowl-confirm-modal');
      const title = appRuntime.$('mc-title');
      const msg = appRuntime.$('mc-message');
      const confirmBtn = appRuntime.$('btn-mc-confirm');
      const cancelBtn = appRuntime.$('btn-mc-cancel');
      const img = appRuntime.$('mc-meowl-img');

      if (stage === 'logout') {
        title.textContent = appRuntime.USE_SUPABASE ? 'Vuoi uscire dall’account?' : 'Ripristinare i dati Demo?';
        msg.textContent = appRuntime.USE_SUPABASE
          ? '“Ehi! Stai per scollegarti dal tuo account su questo dispositivo. Confermi di voler uscire?”'
          : '“Attenzione! Ripristinando il profilo Demo ricomincerai la configurazione locale. Procedo?”';
        confirmBtn.textContent = appRuntime.USE_SUPABASE ? 'Sì, esci dall’account' : 'Sì, ripristina Demo';
        cancelBtn.textContent = 'Annulla';
      } else if (stage === 'onboarding_1') {
        title.textContent = 'Rifare l’Onboarding?';
        msg.textContent = '“Aspetta un secondo! Rifacendo l’onboarding potrai riscegliere avatar, nome, aspetto e gioco preferito. Vuoi davvero farlo?”';
        confirmBtn.textContent = 'Sì, rifai Onboarding';
        cancelBtn.textContent = 'Annulla';
      } else if (stage === 'onboarding_2') {
        title.textContent = 'Sei proprio sicuro sicuro?';
        msg.textContent = '“Ti fisso dal ramo con gli occhi spalancati... sei proprio sicuro sicuro di voler ricominciare l’onboarding da capo?”';
        confirmBtn.textContent = 'Sì, sono sicurissimo!';
        cancelBtn.textContent = 'No, ci ho ripensato';
      }

      if (img) {
        img.classList.remove('avatar-boop');
        void img.offsetWidth;
        img.classList.add('avatar-boop');
      }
      msg.classList.remove('quote-swap');
      void msg.offsetWidth;
      msg.classList.add('quote-swap');
      modal.classList.remove('hidden');
    }

    async function handleMeowlConfirmClick() {
      const action = appRuntime.meowlConfirmAction;
      if (action === 'onboarding_1') {
        openMeowlConfirm('onboarding_2');
        return;
      }

      appRuntime.meowlConfirmAction = null;
      appRuntime.$('meowl-confirm-modal').classList.add('hidden');

      if (action === 'onboarding_2') {
        appServices.openOnboarding();
        return;
      }

      if (action === 'logout') {
        if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
          if (appRuntime.chatChannel) {
            appRuntime.supabase.removeChannel(appRuntime.chatChannel);
            appRuntime.chatChannel = null;
          }
          if (appRuntime.duelsChannel) {
            appRuntime.supabase.removeChannel(appRuntime.duelsChannel);
            appRuntime.duelsChannel = null;
          }
          if (appRuntime.announcementChannel) {
            appRuntime.supabase.removeChannel(appRuntime.announcementChannel);
            appRuntime.announcementChannel = null;
          }
          clearInterval(appRuntime.communitySyncInterval);
          appRuntime.communitySyncInterval = null;
          appServices.detachPausedAccount();
          appServices.detachSettingsAccount();
          await appRuntime.supabase.auth.signOut();
          appRuntime.state = null;
          appServices.showAuthScreen();
          appServices.showToast('Disconnesso dall’account');
        } else {
          localStorage.removeItem(appRuntime.STORAGE_KEY);
          appServices.idbSet(appRuntime.STORAGE_KEY, null);
          appRuntime.state = createDefaultDemoState();
          appServices.saveDemoState();
          appRuntime.currentQuote = getRandomQuote(appRuntime.state.profile.avatar_id);
          appServices.renderAll();
          appServices.openOnboarding();
          appServices.showToast('Dati Demo ripristinati');
        }
      }
    }

  return {openMeowlConfirm,handleMeowlConfirmClick};
}
