import { cleanUsername,usernameToEmail } from '../../arcade-state.js';

export function bindAuth(appRuntime, appServices) {
    const setAuthMode = (mode) => {
      appRuntime.authMode = mode;
      appRuntime.$('btn-auth-mode-login')?.classList.toggle('active', mode === 'login');
      appRuntime.$('btn-auth-mode-signup')?.classList.toggle('active', mode === 'signup');
      const submitBtn = appRuntime.$('auth-submit-btn');
      if (submitBtn) submitBtn.textContent = mode === 'login' ? 'Accedi' : 'Registrati ed entra';
      const pwd = appRuntime.$('auth-password');
      if (pwd) pwd.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
      const speech = appRuntime.$('auth-speech');
      if (speech) {
        speech.textContent = mode === 'login'
          ? '“Bentornato sul ramo! Inserisci il tuo username e la tua password per entrare.”'
          : '“Primo accesso? Inserisci il tuo username in whitelist e scegli una password per iniziare!”';
        speech.classList.remove('quote-swap');
        void speech.offsetWidth;
        speech.classList.add('quote-swap');
      }
      const av = appRuntime.$('auth-meowl-img');
      if (av) {
        av.classList.remove('avatar-boop');
        void av.offsetWidth;
        av.classList.add('avatar-boop');
      }
      appRuntime.$('auth-feedback').textContent = '';
    };
    appRuntime.$('btn-auth-mode-login')?.addEventListener('click', () => setAuthMode('login'));
    appRuntime.$('btn-auth-mode-signup')?.addEventListener('click', () => setAuthMode('signup'));

    appRuntime.$('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const u = cleanUsername(appRuntime.$('auth-username').value);
      const password = appRuntime.$('auth-password').value;
      const fb = appRuntime.$('auth-feedback');

      if (u.length < 2) {
        fb.style.color = '#fda4af';
        fb.textContent = 'Username non valido (min 2 caratteri: lettere, numeri, . _ -)';
        return;
      }
      if (password.length < 6) {
        fb.style.color = '#fda4af';
        fb.textContent = 'La password deve avere almeno 6 caratteri.';
        return;
      }

      const email = usernameToEmail(u);
      fb.style.color = '#94a3b8';
      fb.textContent = appRuntime.authMode === 'login' ? 'Accesso in corso...' : 'Verifica whitelist e creazione account...';

      if (appRuntime.authMode === 'signup') {
        // Controllo unicità username + ban prima della creazione
        const { data: uStatus } = await appRuntime.supabase.rpc('check_username_for_signup', { p_username: u });
        if (uStatus === 'banned') {
          fb.style.color = '#fda4af';
          fb.textContent = 'Questo account è stato bannato da Meowl.';
          return;
        }
        if (uStatus === 'taken') {
          fb.style.color = '#fda4af';
          fb.textContent = `Lo username "@${u}" è già in uso da un altro utente! Scegline uno diverso.`;
          return;
        }

        const { data, error } = await appRuntime.supabase.auth.signUp({ email, password });
        if (error) {
          fb.style.color = '#fda4af';
          const msg = (error.message || '').toLowerCase();
          if (msg.includes('bannat')) {
            fb.textContent = 'Questo account è stato bannato da Meowl.';
          } else if (msg.includes('già in uso') || msg.includes('already registered') || msg.includes('duplicate')) {
            fb.textContent = `Lo username "@${u}" è già in uso da un altro utente! Scegline uno diverso.`;
          } else if (msg.includes('whitelist') || msg.includes('database error')) {
            fb.textContent = `Lo username "@${u}" non è autorizzato nella whitelist.`;
          } else {
            fb.textContent = 'Errore: ' + error.message;
          }
          return;
        }
        if (data?.session?.user) {
          fb.style.color = '#4ade80';
          fb.textContent = 'Accesso riuscito!';
          await appServices.loadSupabaseData(data.session.user);
        } else {
          fb.style.color = '#fbbf24';
          fb.textContent = 'Account creato! Assicurati che "Confirm email" sia spento su Supabase, poi usa Accedi.';
        }
        return;
      }

      const { data, error } = await appRuntime.supabase.auth.signInWithPassword({ email, password });
      if (error) {
        // Controlla se l'admin ha cambiato lo username di questo utente!
        const { data: renamedTo } = await appRuntime.supabase.rpc('check_renamed_username', { p_old_username: u });
        if (renamedTo) {
          appRuntime.$('auth-username').value = renamedTo;
          fb.style.color = '#facc15';
          fb.textContent = `Nuovo username: ${renamedTo} — campo aggiornato, clicca di nuovo Accedi!`;
        } else {
          fb.style.color = '#fda4af';
          fb.textContent = 'Username o password errati. Se è il tuo primo accesso, tocca "Registrati".';
        }
      } else if (data?.user) {
        fb.style.color = '#4ade80';
        fb.textContent = 'Bentornato!';
        await appServices.loadSupabaseData(data.user);
      }
    });
}
