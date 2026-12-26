// Seasonal preferences and refined ambient canvas lifecycle (sober Christmas & New Year themes).
export function createSeasonalThemes(appRuntime, appServices) {
  function injectChristmasLights() {
    // Muted, refined holiday palette: warm champagne gold, soft ruby, pine green, pale frost
    const bulbPalette = [
      { c: '#e8c66a', deep: '#8f6c22' },
      { c: '#d66579', deep: '#7a2535' },
      { c: '#58b08a', deep: '#1e5c42' },
      { c: '#98c6f2', deep: '#2b5580' }
    ];

    const makeTopBulbs = (count, offsetSeed) =>
      Array.from({ length: count }).map((_, i) => {
        const p = bulbPalette[(i + offsetSeed) % bulbPalette.length];
        const delay = (((i + offsetSeed) * 0.42) % 3.2).toFixed(2);
        return `<span class="xmas-bulb" style="--bulb-c:${p.c};--bulb-deep:${p.deep};--delay:${delay}s;"></span>`;
      }).join('');

    // Clean, discreet top-only delicate strand (no bulky 4-side wrap)
    const garlandHtml = `<div class="xmas-edge xmas-edge-top">${makeTopBulbs(9, 0)}</div>`;

    const minimalHtml = Array.from({ length: 5 }).map((_, i) => {
      const p = i % 2 === 0 ? bulbPalette[0] : bulbPalette[3];
      const delay = ((i * 0.55) % 3.0).toFixed(2);
      return `<span class="xmas-minimal-bulb" style="--bulb-c:${p.c};--bulb-deep:${p.deep};--delay:${delay}s;"></span>`;
    }).join('');

    document.querySelectorAll('.main-content .section-card, .main-content .hero-card').forEach((card) => {
      if (!card.querySelector(':scope > .xmas-garland')) {
        const garland = document.createElement('div');
        garland.className = 'xmas-garland';
        garland.setAttribute('aria-hidden', 'true');
        garland.innerHTML = garlandHtml;
        card.prepend(garland);
      }
      if (!card.querySelector(':scope > .xmas-minimal-strand')) {
        const minStrand = document.createElement('div');
        minStrand.className = 'xmas-minimal-strand';
        minStrand.setAttribute('aria-hidden', 'true');
        minStrand.innerHTML = minimalHtml;
        card.prepend(minStrand);
      }
    });
  }

  function updateChristmasCountdown() {
    const txt = appRuntime.$('xmas-cd-text');
    if (!txt) return;
    const now = new Date();
    const year = Number(new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone: 'Europe/Rome' }).format(now));
    const target = Date.UTC(year, 11, 31, 23, 0, 0);
    const mins = Math.max(0, Math.ceil((target - now.getTime()) / 60000));
    const days = Math.floor(mins / 1440);
    const hrs = Math.floor((mins % 1440) / 60);
    txt.textContent = days ? `${days}g ${hrs}h` : `${hrs}h ${mins % 60}m`;
  }

  function updateModePill() {
    const pill = appRuntime.$('mode-pill');
    if (!pill) return;
    const xmasAllowed = appRuntime.snowEnabled && appRuntime.appMode !== 'admin';
    if (appRuntime.newYearEnabled && appRuntime.appMode !== 'admin') {
      pill.textContent = 'Capodanno';
      pill.className = 'pill pill-newyear';
    } else if (xmasAllowed) {
      pill.textContent = 'Natale';
      pill.className = 'pill pill-xmas';
    } else if (appRuntime.appMode === 'admin') {
      pill.textContent = 'ADMIN';
      pill.className = 'pill pill-violet';
    } else if (appRuntime.USE_SUPABASE) {
      pill.textContent = 'LIVE';
      pill.className = 'pill pill-live';
    } else {
      pill.textContent = 'DEMO';
      pill.className = 'pill pill-demo';
    }
    updateChristmasCountdown();
  }

  function initChristmasTheme() {
    injectChristmasLights();
    updateChristmasCountdown();
    setInterval(updateChristmasCountdown, 60000);
    const saved = localStorage.getItem(appRuntime.CHRISTMAS_PREF_KEY);
    appRuntime.newYearEnabled = localStorage.getItem(appRuntime.NEWYEAR_PREF_KEY) === '1';
    appRuntime.snowEnabled = !appRuntime.newYearEnabled && saved === '1';
    if (appRuntime.newYearEnabled && saved === '1') localStorage.setItem(appRuntime.CHRISTMAS_PREF_KEY, '0');
    appRuntime.xmasMinimalLights = localStorage.getItem(appRuntime.XMAS_MINIMAL_PREF_KEY) === '1';
    applyChristmasTheme();
  }

  function toggleChristmasTheme() {
    appRuntime.snowEnabled = !appRuntime.snowEnabled;
    if (appRuntime.snowEnabled) {
      appRuntime.newYearEnabled = false;
      localStorage.setItem(appRuntime.NEWYEAR_PREF_KEY, '0');
    }
    localStorage.setItem(appRuntime.CHRISTMAS_PREF_KEY, appRuntime.snowEnabled ? '1' : '0');
    appServices.recordSetting(appRuntime.CHRISTMAS_PREF_KEY);
    applyChristmasTheme();
    appServices.showToast(appRuntime.snowEnabled ? 'Tema Natale attivo' : 'Tema Natale spento');
  }

  function setNewYearTheme(enabled) {
    appRuntime.newYearEnabled = Boolean(enabled);
    if (enabled) {
      appRuntime.snowEnabled = false;
      localStorage.setItem(appRuntime.CHRISTMAS_PREF_KEY, '0');
    }
    localStorage.setItem(appRuntime.NEWYEAR_PREF_KEY, enabled ? '1' : '0');
    appServices.recordSetting(appRuntime.NEWYEAR_PREF_KEY);
    applyChristmasTheme();
  }

  function toggleNewYearTheme() {
    setNewYearTheme(!appRuntime.newYearEnabled);
    appServices.showToast(appRuntime.newYearEnabled ? 'Tema Capodanno attivo' : 'Tema Capodanno spento');
  }

  function toggleXmasMinimalLights() {
    appRuntime.xmasMinimalLights = !appRuntime.xmasMinimalLights;
    localStorage.setItem(appRuntime.XMAS_MINIMAL_PREF_KEY, appRuntime.xmasMinimalLights ? '1' : '0');
    appServices.recordSetting(appRuntime.XMAS_MINIMAL_PREF_KEY);
    applyChristmasTheme();
    appServices.showToast(appRuntime.xmasMinimalLights ? 'Luci minimal attive' : 'Luci standard attive');
  }

  function applyChristmasTheme() {
    document.body.classList.toggle('theme-newyear', appRuntime.newYearEnabled);
    const ny = appRuntime.$('btn-toggle-newyear');
    if (ny) {
      ny.classList.toggle('on', appRuntime.newYearEnabled);
      ny.textContent = appRuntime.newYearEnabled ? 'ON' : 'OFF';
    }
    document.body.classList.toggle('theme-christmas', appRuntime.snowEnabled);
    document.body.classList.toggle('xmas-lights-minimal', appRuntime.snowEnabled && appRuntime.xmasMinimalLights);
    updateModePill();
    const btn = appRuntime.$('btn-toggle-christmas');
    const pill = appRuntime.$('christmas-pill');
    const subRow = appRuntime.$('xmas-minimal-subrow');
    const minBtn = appRuntime.$('btn-toggle-xmas-minimal');
    if (btn) {
      btn.classList.toggle('on', appRuntime.snowEnabled);
      btn.textContent = appRuntime.snowEnabled ? 'ON' : 'OFF';
    }
    if (subRow) {
      subRow.classList.toggle('hidden', !appRuntime.snowEnabled);
    }
    if (minBtn) {
      minBtn.classList.toggle('on', appRuntime.xmasMinimalLights);
      minBtn.textContent = appRuntime.xmasMinimalLights ? 'ON' : 'OFF';
    }
    if (pill) {
      pill.textContent = appRuntime.newYearEnabled ? 'Capodanno' : appRuntime.snowEnabled ? 'Natale' : 'Standard';
    }
    if ((appRuntime.snowEnabled || appRuntime.newYearEnabled) && appRuntime.appMode !== 'admin') startSnow();
    else stopSnow();
  }

  function startSnow() {
    if ((!appRuntime.snowEnabled && !appRuntime.newYearEnabled) || appRuntime.batterySaverEnabled || appRuntime.snowPausedForGame || document.visibilityState === 'hidden') return;
    const canvas = appRuntime.$('snow-canvas');
    if (!canvas || appRuntime.snowRafId) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    if (!appRuntime.snowResizeBound) {
      appRuntime.snowResizeBound = true;
      window.addEventListener('resize', resize, { passive: true });
    }

    // Gentle, refined particle count (34 soft flakes for Christmas / 26 fine champagne glints for New Year)
    const count = Math.min(34, Math.max(18, Math.floor(window.innerWidth / 44)));
    appRuntime.snowFlakes = Array.from({ length: count }).map(() => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 0.9 + Math.random() * 1.3,
      vy: 0.28 + Math.random() * 0.42,
      vx: (Math.random() - 0.5) * 0.22,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.16 + Math.random() * 0.28
    }));

    // Refined midnight champagne/silver palette for New Year
    const nyColors = ['#f3d999', '#e5c06b', '#dce6f8', '#b8d4f5'];
    let fireworkClock = 1.4;
    let sparks = [];
    let rockets = [];

    const MAX_FPS = 120;
    const MIN_FRAME_MS = 1000 / MAX_FPS;
    let lastFrameTs = 0;

    const tick = (ts) => {
      if ((!appRuntime.snowEnabled && !appRuntime.newYearEnabled) || appRuntime.snowPausedForGame || appRuntime.batterySaverEnabled || document.visibilityState === 'hidden') {
        appRuntime.snowRafId = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      if (!lastFrameTs) lastFrameTs = ts;
      const elapsed = ts - lastFrameTs;
      if (elapsed >= MIN_FRAME_MS - 0.5) {
        const dtScale = Math.min(elapsed, 50) / (1000 / 60);
        lastFrameTs = ts;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Sober Christmas: gentle, crisp fine snow
        if (appRuntime.snowEnabled) {
          for (const f of appRuntime.snowFlakes) {
            f.phase += 0.012 * dtScale;
            f.y += f.vy * dtScale;
            f.x += (f.vx + Math.sin(f.phase) * 0.22) * dtScale;
            if (f.y > canvas.height + 6) {
              f.y = -6;
              f.x = Math.random() * canvas.width;
            }
            if (f.x > canvas.width + 6) f.x = -6;
            if (f.x < -6) f.x = canvas.width + 6;

            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(236, 244, 255, ${f.alpha})`;
            ctx.fill();
          }
        }

        // Sober New Year: distant minimal champagne/silver bursts + subtle drifting stardust
        if (appRuntime.newYearEnabled && !appRuntime.qolOn('reduceFx')) {
          fireworkClock -= elapsed / 1000;
          if (fireworkClock <= 0) {
            fireworkClock = 2.6 + Math.random() * 1.8;
            rockets.push({
              x: canvas.width * (0.14 + Math.random() * 0.72),
              y: canvas.height * 0.55,
              target: canvas.height * (0.10 + Math.random() * 0.24),
              col: nyColors[Math.floor(Math.random() * nyColors.length)]
            });
          }

          for (const r of rockets) {
            const oldY = r.y;
            r.y -= 5.2 * dtScale;
            ctx.strokeStyle = r.col;
            ctx.globalAlpha = 0.26;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(r.x, oldY + 12);
            ctx.lineTo(r.x, r.y);
            ctx.stroke();
            if (r.y <= r.target) {
              r.dead = true;
              const n = 22;
              for (let i = 0; i < n; i++) {
                const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
                const sp = 0.9 + Math.random() * 2.1;
                sparks.push({
                  x: r.x,
                  y: r.y,
                  vx: Math.cos(a) * sp,
                  vy: Math.sin(a) * sp,
                  life: 0.9 + Math.random() * 0.25,
                  col: i % 3 === 0 ? '#f8fafc' : r.col
                });
              }
            }
          }
          rockets = rockets.filter((r) => !r.dead);

          for (const p of sparks) {
            const x = p.x;
            const y = p.y;
            p.x += p.vx * dtScale;
            p.y += p.vy * dtScale;
            p.vy += 0.022 * dtScale;
            p.vx *= 0.985;
            p.life -= 0.013 * dtScale;
            ctx.globalAlpha = Math.max(0, p.life) * 0.42;
            ctx.strokeStyle = p.col;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(x - p.vx * 2.4, y - p.vy * 2.4);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }
          sparks = sparks.filter((p) => p.life > 0).slice(-140);

          // Subtle rising champagne stardust
          for (let i = 0; i < Math.min(24, appRuntime.snowFlakes.length); i++) {
            const f = appRuntime.snowFlakes[i];
            f.phase += 0.018 * dtScale;
            f.y -= f.vy * 0.55 * dtScale;
            f.x += Math.sin(f.phase) * 0.18 * dtScale;
            if (f.y < -6) {
              f.y = canvas.height + 6;
              f.x = Math.random() * canvas.width;
            }
            const twinkle = 0.55 + 0.45 * Math.sin(f.phase * 1.8);
            ctx.globalAlpha = f.alpha * 0.85 * twinkle;
            ctx.fillStyle = nyColors[i % nyColors.length];
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r * 0.85, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else {
          rockets = [];
          sparks = [];
        }
      }
      appRuntime.snowRafId = requestAnimationFrame(tick);
    };
    appRuntime.snowRafId = requestAnimationFrame(tick);
  }

  function stopSnow() {
    if (appRuntime.snowRafId) {
      cancelAnimationFrame(appRuntime.snowRafId);
      appRuntime.snowRafId = null;
    }
    const canvas = appRuntime.$('snow-canvas');
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  return {
    injectChristmasLights,
    updateChristmasCountdown,
    updateModePill,
    initChristmasTheme,
    toggleChristmasTheme,
    toggleNewYearTheme,
    setNewYearTheme,
    toggleXmasMinimalLights,
    applyChristmasTheme,
    startSnow,
    stopSnow,
  };
}
