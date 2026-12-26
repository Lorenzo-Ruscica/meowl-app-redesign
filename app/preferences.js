import { setSoundMuted } from '../game-kit/audio.js';
import { isSoundMuted } from '../games.js';
import { GAMES_CATALOG } from '../game-catalog.js';
import { icon } from '../icons.js';
import { createSeasonalThemes } from './seasonal-themes.js';

// Domain: preferences. Cross-domain calls use the injected service registry.
export function createPreferences(appRuntime, appServices) {
  const seasonal=createSeasonalThemes(appRuntime,appServices);
  const {applyChristmasTheme,stopSnow}=seasonal;
  function loadQolPrefs() {
    Object.entries(appRuntime.QOL_PREFS).forEach(([id, c]) => {
      let v = null;
      try { v = localStorage.getItem(c.key); } catch {}
      appRuntime.qolState[id] = v === null ? c.def : v === '1';
    });
  }

  function toggleQol(id) {
    const c = appRuntime.QOL_PREFS[id];
    appRuntime.qolState[id] = !appRuntime.qolOn(id);
    try { localStorage.setItem(c.key, appRuntime.qolState[id] ? '1' : '0'); } catch {}
    appServices.recordSetting(c.key);
    applyAppearance();
    appServices.showToast(appRuntime.qolState[id] ? c.msgOn : c.msgOff);
  }

  function syncQolUi() {
    document.body.classList.toggle('pref-reduce-game-fx', appRuntime.qolOn('reduceFx'));
    Object.entries(appRuntime.QOL_PREFS).forEach(([id, c]) => {
      const b = appRuntime.$(c.btn);
      if (!b) return;
      b.classList.toggle('on', appRuntime.qolOn(id));
      b.textContent = appRuntime.qolOn(id) ? 'ON' : 'OFF';
    });
  }

  function hapticTap(pattern) {
    if (!appRuntime.qolOn('haptics') || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch {}
  }

  function initAppearance() {
    appRuntime.currentAccent = localStorage.getItem(appRuntime.ACCENT_PREF_KEY) || 'crimson';
    appRuntime.liquidGlassEnabled = localStorage.getItem(appRuntime.LIQUID_PREF_KEY) === '1';
    appRuntime.staticColorsEnabled = false;
    appRuntime.batterySaverEnabled = false;
    const savedCheers = localStorage.getItem(appRuntime.GAME_CHEERS_PREF_KEY);
    appRuntime.gameCheersEnabled = savedCheers === '1';
    loadQolPrefs();
    applyAppearance();
  }

  function applySyncedSettings() {
    setSoundMuted(localStorage.getItem('meowl_sfx_muted_v1')==='1');
    appRuntime.newYearEnabled=localStorage.getItem(appRuntime.NEWYEAR_PREF_KEY)==='1';
    appRuntime.snowEnabled=!appRuntime.newYearEnabled&&localStorage.getItem(appRuntime.CHRISTMAS_PREF_KEY)==='1';
    appRuntime.xmasMinimalLights=localStorage.getItem(appRuntime.XMAS_MINIMAL_PREF_KEY)==='1';
    appRuntime.obFavGame=(localStorage.getItem(appRuntime.FAV_GAME_KEY)==='bowling'?'blockblast':localStorage.getItem(appRuntime.FAV_GAME_KEY))||'blockblast';
    initAppearance();applyChristmasTheme();
    appServices.renderPinnedGame?.();
  }

  function setAccentColor(accentId) {
    appRuntime.currentAccent = appRuntime.ACCENT_THEMES.some((a) => a.id === accentId) ? accentId : 'crimson';
    localStorage.setItem(appRuntime.ACCENT_PREF_KEY, appRuntime.currentAccent);
    appServices.recordSetting(appRuntime.ACCENT_PREF_KEY);
    applyAppearance();
  }

  function toggleLiquidGlass() {
    appRuntime.liquidGlassEnabled = !appRuntime.liquidGlassEnabled;
    localStorage.setItem(appRuntime.LIQUID_PREF_KEY, appRuntime.liquidGlassEnabled ? '1' : '0');
    appServices.recordSetting(appRuntime.LIQUID_PREF_KEY);
    applyAppearance();
    appServices.showToast(appRuntime.liquidGlassEnabled ? 'Tema Liquid Glass attivato' : 'Tema Liquid Glass disattivato');
  }

  function toggleStaticColors() {
    appRuntime.staticColorsEnabled = !appRuntime.staticColorsEnabled;
    localStorage.setItem(appRuntime.STATIC_COLORS_PREF_KEY, appRuntime.staticColorsEnabled ? '1' : '0');
    appServices.recordSetting(appRuntime.STATIC_COLORS_PREF_KEY);
    applyAppearance();
    appServices.showToast(appRuntime.staticColorsEnabled ? 'Colori statici attivati (neon spento)' : 'Effetti neon riattivati');
  }

  function applyAppearance() {
    document.body.dataset.accent = appRuntime.currentAccent;
    document.body.classList.toggle('theme-liquid-glass', appRuntime.liquidGlassEnabled && !appRuntime.batterySaverEnabled);
    document.body.classList.toggle('theme-static-colors', appRuntime.staticColorsEnabled);
    document.body.classList.toggle('perf-battery-saver', appRuntime.batterySaverEnabled);

    const batBtn = appRuntime.$('btn-toggle-battery');
    if (batBtn) {
      batBtn.classList.toggle('on', appRuntime.batterySaverEnabled);
      batBtn.textContent = appRuntime.batterySaverEnabled ? 'ON' : 'OFF';
    }
    const sfxBtn = appRuntime.$('btn-toggle-sfx');
    if (sfxBtn) {
      const sfxOn = !isSoundMuted();
      sfxBtn.classList.toggle('on', sfxOn);
      sfxBtn.textContent = sfxOn ? 'ON' : 'OFF';
    }
    const chBtn = appRuntime.$('btn-toggle-cheers');
    if (chBtn) {
      chBtn.classList.toggle('on', appRuntime.gameCheersEnabled);
      chBtn.textContent = appRuntime.gameCheersEnabled ? 'ON' : 'OFF';
    }
    if (appRuntime.batterySaverEnabled) stopSnow();

    const liquidBtn = appRuntime.$('btn-toggle-liquid');
    if (liquidBtn) {
      liquidBtn.classList.toggle('on', appRuntime.liquidGlassEnabled);
      liquidBtn.textContent = appRuntime.liquidGlassEnabled ? 'ON' : 'OFF';
    }
    const obLiquidBtn = appRuntime.$('btn-ob-liquid-toggle');
    const obLiquidBadge = appRuntime.$('ob-liquid-badge');
    if (obLiquidBtn) obLiquidBtn.classList.toggle('active', appRuntime.liquidGlassEnabled);
    if (obLiquidBadge) {
      obLiquidBadge.classList.toggle('on', appRuntime.liquidGlassEnabled);
      obLiquidBadge.textContent = appRuntime.liquidGlassEnabled ? 'ON' : 'OFF';
    }

    const staticBtn = appRuntime.$('btn-toggle-static-colors');
    if (staticBtn) {
      staticBtn.classList.toggle('on', appRuntime.staticColorsEnabled);
      staticBtn.textContent = appRuntime.staticColorsEnabled ? 'ON' : 'OFF';
    }
    const obStaticBtn = appRuntime.$('btn-ob-static-toggle');
    const obStaticBadge = appRuntime.$('ob-static-badge');
    if (obStaticBtn) obStaticBtn.classList.toggle('active', appRuntime.staticColorsEnabled);
    if (obStaticBadge) {
      obStaticBadge.classList.toggle('on', appRuntime.staticColorsEnabled);
      obStaticBadge.textContent = appRuntime.staticColorsEnabled ? 'ON' : 'OFF';
    }

    syncQolUi();
    renderColorPickers();
  }

  function renderColorPickers() {
    const obGrid = appRuntime.$('ob-colors-grid');
    if (obGrid) {
      obGrid.innerHTML = appRuntime.ACCENT_THEMES.map((a) => `
        <button type="button" class="color-option ${a.id === appRuntime.currentAccent ? 'selected' : ''}" data-accent-pick="${a.id}" style="--swatch-color:${a.c1};--swatch-2:${a.c2};">
          <span class="color-dot"></span>
          <span>${a.label}</span>
        </button>
      `).join('');
    }
    const setGrid = appRuntime.$('settings-color-grid');
    if (setGrid) {
      setGrid.innerHTML = appRuntime.ACCENT_THEMES.map((a) => `
        <button type="button" class="color-swatch-btn ${a.id === appRuntime.currentAccent ? 'selected' : ''}" data-accent-pick="${a.id}" style="--swatch-color:${a.c1};--swatch-2:${a.c2};" title="${a.label}" aria-label="${a.label}"></button>
      `).join('');
    }
  }

  function enhanceModernSelects() {
    document.querySelectorAll('select.modern-select').forEach((sel) => {
      if (sel.dataset.enhanced === '1') { sel._meowlSelectSync?.(); return; }
      sel.dataset.enhanced = '1';
      sel.classList.add('mselect-native');

      const wrap = document.createElement('div');
      wrap.className = 'mselect-wrap';
      sel.parentNode.insertBefore(wrap, sel);
      wrap.appendChild(sel);

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'mselect-trigger';
      trigger.innerHTML = `<span class="mselect-label"></span><svg class="mselect-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;

      const menu = document.createElement('div');
      menu.className = 'mselect-menu';
      menu.setAttribute('role', 'listbox');

      wrap.appendChild(trigger);
      wrap.appendChild(menu);

      const gameIcon = o => {
        if (sel.dataset.gameIcons !== '1') return '';
        const game = o?.value === 'all' ? {accent:'#a5b4fc',svg:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'} : GAMES_CATALOG.find(g=>g.id===o?.value);
        return game ? `<svg class="mselect-game-icon" viewBox="0 0 24 24" fill="none" stroke="${game.accent}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${game.svg}</svg>` : '';
      };
      const sync = () => {
        const opts = Array.from(sel.options);
        const activeOpt = opts.find((o) => o.value === sel.value) || opts[0];
        trigger.querySelector('.mselect-label').innerHTML = activeOpt ? gameIcon(activeOpt)+appServices.escapeHtml(activeOpt.textContent) : '';
        menu.innerHTML = opts.map((o) => `
          <button type="button" class="mselect-option ${o.value === sel.value ? 'selected' : ''}" data-val="${appServices.escapeHtml(o.value)}">
            <span class="mselect-label">${gameIcon(o)}${appServices.escapeHtml(o.textContent)}</span>
            <span class="mselect-check">${icon('check', 14)}</span>
          </button>
        `).join('');
      };

      sel._meowlSelectSync = sync;
      sync();

      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const wasOpen = wrap.classList.contains('open');
        document.querySelectorAll('.mselect-wrap.open').forEach((w) => w.classList.remove('open'));
        if (!wasOpen) { sync(); wrap.classList.add('open'); }
      });

      menu.addEventListener('click', (e) => {
        const opt = e.target.closest('.mselect-option');
        if (!opt) return;
        sel.value = opt.dataset.val;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        sync();
        wrap.classList.remove('open');
      });

      sel.addEventListener('change', sync);
    });

    document.addEventListener('click', () => {
      document.querySelectorAll('.mselect-wrap.open').forEach((w) => w.classList.remove('open'));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.mselect-wrap.open').forEach((w) => w.classList.remove('open'));
      }
    });
  }

  return {
    loadQolPrefs,
    toggleQol,
    syncQolUi,
    hapticTap,
    initAppearance,
    applySyncedSettings,
    setAccentColor,
    toggleLiquidGlass,
    toggleStaticColors,
    applyAppearance,
    renderColorPickers,
    enhanceModernSelects,
    ...seasonal,
  };
}
