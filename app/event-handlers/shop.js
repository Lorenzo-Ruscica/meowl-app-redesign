import { isSoundMuted } from '../../games.js';

export function bindShop(appRuntime, appServices) {
    // Negozio Titoli (Coming Soon con animazione carina)
    const openTitleShop = () => {
      const modal = appRuntime.$('title-shop-modal');
      if (!modal) return;
      const card = modal.querySelector('.title-shop-modal-card');
      if (card) {
        card.classList.remove('shop-animate-in');
        void card.offsetWidth;
        card.classList.add('shop-animate-in');
      }
      modal.classList.remove('hidden');
      // Chime delicato stile negozio
      if (!isSoundMuted()) {
        try {
          const ac = new (window.AudioContext || window.webkitAudioContext)();
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            const osc = ac.createOscillator();
            const g = ac.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            const t0 = ac.currentTime + i * 0.065;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(0.055, t0 + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.28);
            osc.connect(g); g.connect(ac.destination);
            osc.start(t0); osc.stop(t0 + 0.3);
          });
        } catch {}
      }
    };
    appRuntime.$('btn-open-title-shop')?.addEventListener('click', openTitleShop);
    appRuntime.$('btn-close-title-shop')?.addEventListener('click', () => appRuntime.$('title-shop-modal')?.classList.add('hidden'));
    appRuntime.$('btn-open-changelog')?.addEventListener('click', async () => {
      const modal = appRuntime.$('changelog-modal');
      const list = appRuntime.$('changelog-list');
      if (!modal || !list) return;
      modal.classList.remove('hidden');
      if (!appRuntime.changelogCache) {
        list.innerHTML = `<div class="muted-small" style="text-align:center;padding:18px 0;">Caricamento changelog...</div>`;
        try {
          const res = await fetch(`./changelog.json?t=${Date.now()}`, { cache: 'no-store' });
          if (res.ok) appRuntime.changelogCache = await res.json();
        } catch {}
      }
      const entries = Array.isArray(appRuntime.changelogCache) ? appRuntime.changelogCache : [];
      if (!entries.length) {
        list.innerHTML = `<div class="muted-small" style="text-align:center;padding:18px 0;">Impossibile caricare il changelog al momento.</div>`;
        return;
      }
      if (appRuntime.$('cl-current-ver')) appRuntime.$('cl-current-ver').textContent = `v${entries[0].version}`;
      if (appRuntime.$('btn-open-changelog')) appRuntime.$('btn-open-changelog').textContent = `Meowl v${entries[0].version} · Changelog`;
      list.innerHTML = entries.map((e, i) => `
        <article class="cl-entry ${i === 0 ? 'is-latest' : ''}">
          <div class="cl-entry-head">
            <span class="cl-ver-badge">v${appServices.escapeHtml(e.version || '')}</span>
            <strong class="cl-entry-title">${appServices.escapeHtml(e.title || '')}</strong>
          </div>
          <ul class="cl-items">
            ${(e.items || []).map((it) => `<li>${appServices.escapeHtml(it)}</li>`).join('')}
          </ul>
        </article>
      `).join('');
    });
    appRuntime.$('btn-close-changelog')?.addEventListener('click', () => appRuntime.$('changelog-modal')?.classList.add('hidden'));
    appRuntime.$('changelog-modal')?.addEventListener('click', (e) => {
      if (e.target === appRuntime.$('changelog-modal')) appRuntime.$('changelog-modal')?.classList.add('hidden');
    });
    appRuntime.$('title-shop-modal')?.addEventListener('click', (e) => {
      if (e.target === appRuntime.$('title-shop-modal')) appRuntime.$('title-shop-modal')?.classList.add('hidden');
    });

}
