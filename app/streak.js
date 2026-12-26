import { isSoundMuted } from '../games.js';
import { getCharacter } from '../characters.js';

// Domain: streak. Cross-domain calls use the injected service registry.
export function createStreak(appRuntime, appServices) {
  function daysBetweenIso(fromIso, toIso) {
    if (!fromIso || !toIso) return Infinity;
    const a = Date.parse(`${fromIso}T12:00:00Z`);
    const b = Date.parse(`${toIso}T12:00:00Z`);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return Infinity;
    return Math.round((b - a) / 86400000);
  }

  function getTimeUntilItalyMidnight() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Rome',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
      const curSec = (get('hour') % 24) * 3600 + get('minute') * 60 + get('second');
      const left = Math.max(0, 86400 - curSec);
      const h = Math.floor(left / 3600);
      const m = Math.floor((left % 3600) / 60);
      const s = left % 60;
      const pad = (n) => String(n).padStart(2, '0');
      return { h, m, s, text: `${pad(h)}h ${pad(m)}m ${pad(s)}s` };
    } catch {
      return { h: 0, m: 0, s: 0, text: '--h --m --s' };
    }
  }

  function isStreakLitToday() {
    const today = appRuntime.todayItalyIso();
    const profDate = appRuntime.state?.profile?.streak_last_date;
    const localDate = localStorage.getItem(appRuntime.STREAK_CLAIMED_KEY);
    return profDate === today || localDate === today;
  }

  function playFireIgniteSound() {
    if (isSoundMuted()) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      const now = ac.currentTime;

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now);
      lp.Q.setValueAtTime(0.7, now);
      lp.connect(ac.destination);

      // Warm relaxing acoustic kalimba/harp chord (Cmaj9/G gentle bloom)
      const notes = [261.63, 392.00, 493.88, 587.33, 783.99];
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const harm = ac.createOscillator();
        const g = ac.createGain();
        const t0 = now + i * 0.095;
        osc.type = 'sine';
        harm.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t0);
        harm.frequency.setValueAtTime(freq * 2, t0);
        const hGain = ac.createGain();
        hGain.gain.setValueAtTime(0.14, t0);

        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(i === notes.length - 1 ? 0.075 : 0.06, t0 + 0.045);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + 1.45);

        osc.connect(g);
        harm.connect(hGain);
        hGain.connect(g);
        g.connect(lp);
        osc.start(t0); harm.start(t0);
        osc.stop(t0 + 1.5); harm.stop(t0 + 1.5);
      });
    } catch {}
  }

  function getItalyWeekdayIndex() {
    // 0=Lun .. 6=Dom in ora italiana (Europe/Rome)
    const short = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Rome',
      weekday: 'short'
    }).format(new Date());
    const map = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
    return map[short] ?? ((new Date().getDay() + 6) % 7);
  }

  function renderStreakWeekStrip(streakCount, isLitNow, targetId = 'sf-week-strip') {
    const strip = appRuntime.$(targetId);
    if (!strip) return;
    const labels = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
    const todayIdx = getItalyWeekdayIndex();
    strip.innerHTML = labels.map((lbl, idx) => {
      const dist = todayIdx - idx;
      const isToday = idx === todayIdx;
      const done = isToday
        ? isLitNow
        : (dist > 0 && dist < streakCount);
      return `
        <div class="sf-day-col ${isToday ? 'is-today' : ''} ${done ? 'is-done' : ''}">
          <span class="sf-day-lbl">${lbl}</span>
          <span class="sf-day-dot">${done ? '✓' : ''}</span>
        </div>`;
    }).join('');
  }

  function playFireExtinguishSound() {
    if (isSoundMuted()) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      const now = ac.currentTime;

      const bufLen = Math.floor(ac.sampleRate * 0.9);
      const buf = ac.createBuffer(1, bufLen, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.5);
      }
      const noise = ac.createBufferSource();
      noise.buffer = buf;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(260, now + 0.85);
      bp.Q.value = 1.6;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.18, now + 0.05);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      noise.connect(bp); bp.connect(ng); ng.connect(ac.destination);
      noise.start(now);

      [329.63, 261.63, 220.0].forEach((freq, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = 'sine';
        const t0 = now + 0.14 + i * 0.16;
        osc.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.075, t0 + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
        osc.connect(g); g.connect(ac.destination);
        osc.start(t0); osc.stop(t0 + 0.48);
      });
    } catch {}
  }

  function openStreakLostModal(lostCount) {
    const modal = appRuntime.$('streak-lost-modal');
    if (!modal || !appRuntime.state?.profile) return;
    appRuntime.streakLostTimers.forEach((id) => clearTimeout(id));
    appRuntime.streakLostTimers = [];
    appRuntime.streakLostRevealed = false;
    const char = getCharacter(appRuntime.state.profile.avatar_id);
    if (appRuntime.$('sl-avatar-img')) appRuntime.$('sl-avatar-img').src = char.img;
    if (appRuntime.$('sl-count-old')) appRuntime.$('sl-count-old').textContent = String(Math.max(1, lostCount || 1));
    if (appRuntime.$('sl-count-new')) appRuntime.$('sl-count-new').textContent = '0';
    modal.classList.add('sl-mystery');
    modal.classList.remove('extinguished');
    appRuntime.$('sl-counter-reel')?.classList.remove('roll-down');
    appRuntime.$('btn-close-streak-lost')?.classList.add('hidden');
    modal.classList.remove('hidden');
  }

  function revealStreakLostAnimation() {
    const modal = appRuntime.$('streak-lost-modal');
    if (!modal || appRuntime.streakLostRevealed) return;
    appRuntime.streakLostRevealed = true;
    modal.classList.remove('sl-mystery');
    appRuntime.streakLostTimers.push(setTimeout(() => {
      modal.classList.add('extinguished');
      appRuntime.$('sl-counter-reel')?.classList.add('roll-down');
      playFireExtinguishSound();
    }, 220));
    appRuntime.streakLostTimers.push(setTimeout(() => {
      appRuntime.$('btn-close-streak-lost')?.classList.remove('hidden');
    }, 1150));
  }

  function updateStreakInfoCountdown() {
    const el = appRuntime.$('si-reset-cd');
    if (!el) return;
    el.textContent = getTimeUntilItalyMidnight().text;
  }

  function openStreakInfoModal() {
    const modal = appRuntime.$('streak-info-modal');
    if (!modal || !appRuntime.state?.profile) return;
    const count = appRuntime.state.profile.streak_days || 0;
    const lit = isStreakLitToday();
    if (appRuntime.$('si-count-title')) {
      appRuntime.$('si-count-title').textContent = count === 1 ? '1 giorno di serie' : `${count} giorni di serie`;
    }
    const pill = appRuntime.$('si-status-pill');
    if (pill) {
      pill.textContent = lit ? 'Accesa oggi' : 'Da ravvivare oggi';
      pill.classList.toggle('is-lit', lit);
      pill.classList.toggle('is-unlit', !lit);
    }
    renderStreakWeekStrip(count, lit, 'si-week-strip');
    appRuntime.$('si-freeze-tip')?.classList.add('hidden');
    appRuntime.$('btn-si-freeze-help')?.setAttribute('aria-expanded', 'false');
    updateStreakInfoCountdown();
    clearInterval(appRuntime.streakInfoTimer);
    appRuntime.streakInfoTimer = setInterval(updateStreakInfoCountdown, 1000);
    modal.classList.remove('hidden');
  }

  function closeStreakInfoModal() {
    clearInterval(appRuntime.streakInfoTimer);
    appRuntime.streakInfoTimer = null;
    clearTimeout(appRuntime.freezeTipTimer);
    appRuntime.freezeTipTimer = null;
    appRuntime.$('si-freeze-tip')?.classList.add('hidden');
    appRuntime.$('btn-si-freeze-help')?.setAttribute('aria-expanded', 'false');
    appRuntime.$('streak-info-modal')?.classList.add('hidden');
  }

  function triggerDailyStreakCheck() {
    if (isStreakLitToday()) return;
    if (!appRuntime.$('streak-fire-modal')?.classList.contains('hidden')) return;
    appRuntime.pendingStreakIgnite = false;
    setTimeout(() => {
      if (!isStreakLitToday()) {
        openStreakFireModal();
      }
    }, 550);
  }

  function openStreakFireModal(previewOnly = false) {
    if (!appRuntime.state?.profile) return;
    appRuntime.streakIgnitedInModal = false;
    appRuntime.streakPreviewOnly = Boolean(previewOnly);
    const char = getCharacter(appRuntime.state.profile.avatar_id);
    const modal = appRuntime.$('streak-fire-modal');
    const card = modal.querySelector('.streak-fire-card');
    const fireBtn = appRuntime.$('btn-ignite-fire');

    modal.classList.remove('lit');
    card.classList.remove('lit');
    fireBtn.classList.remove('lit');
    fireBtn.classList.add('unlit');
    fireBtn.disabled = false;

    appRuntime.$('sf-avatar-img').src = char.img;
    const cur = appRuntime.state.profile.streak_days || 0;
    const displayFrom = appRuntime.streakPreviewOnly ? Math.max(0, cur - 1) : cur;
    const displayTo = appRuntime.streakPreviewOnly ? cur : cur + 1;
    if (appRuntime.$('sf-count-old')) appRuntime.$('sf-count-old').textContent = String(displayFrom);
    if (appRuntime.$('sf-count-new')) appRuntime.$('sf-count-new').textContent = String(displayTo);
    appRuntime.$('sf-counter-reel')?.classList.remove('roll');
    if (appRuntime.$('sf-count-label')) appRuntime.$('sf-count-label').textContent = cur === 1 ? 'GIORNO DI SLANCIO' : 'GIORNI DI SLANCIO';
    if (appRuntime.$('sf-pill')) appRuntime.$('sf-pill').textContent = appRuntime.streakPreviewOnly ? 'Anteprima Test (non modifica la streak)' : 'Prima partita di oggi!';
    renderStreakWeekStrip(cur, false);
    appRuntime.$('sf-title').textContent = 'Ravviva la tua serie';
    appRuntime.$('sf-speech')?.classList.add('hidden');
    appRuntime.$('sf-sub').textContent = 'Tocca un punto qualsiasi dello schermo per accendere la streak di oggi!';
    appRuntime.$('btn-close-streak-fire').classList.add('hidden');
    appRuntime.$('sf-sparks').innerHTML = '';
    modal.classList.remove('hidden');
  }

  async function igniteDailyStreakFire() {
    if (appRuntime.streakIgnitedInModal || !appRuntime.state?.profile) return;
    appRuntime.streakIgnitedInModal = true;

    const modal = appRuntime.$('streak-fire-modal');
    const card = modal.querySelector('.streak-fire-card');
    const fireBtn = appRuntime.$('btn-ignite-fire');
    const char = getCharacter(appRuntime.state.profile.avatar_id);

    playFireIgniteSound();
    if (navigator.vibrate) navigator.vibrate([18, 30, 26]);

    // Calcola nuova streak reale (ora italiana): in modalità test-preview NON modifica nulla!
    const today = appRuntime.todayItalyIso();
    const yesterday = appRuntime.yesterdayItalyIso();
    const prevDate = appRuntime.state.profile.streak_last_date || localStorage.getItem(appRuntime.STREAK_CLAIMED_KEY);
    const currentStreak = appRuntime.state.profile.streak_days || 0;
    const newStreak = appRuntime.streakPreviewOnly
      ? currentStreak
      : (prevDate && daysBetweenIso(prevDate, today) <= 2 && currentStreak > 0 ? currentStreak + 1 : 1);

    if (!appRuntime.streakPreviewOnly) {
      appRuntime.state.profile.streak_days = newStreak;
      appRuntime.state.profile.streak_last_date = today;
      try { localStorage.setItem(appRuntime.STREAK_CLAIMED_KEY, today); } catch {}
    }

    // Alterna i 3 dialoghi specifici del personaggio!
    const quotes = char.streakQuotes?.length ? char.streakQuotes : ['“Serie ravvivata! Ci vediamo domani!”'];
    const idxKey = 'meowl_streak_qidx_' + char.id;
    const qIdx = Number(localStorage.getItem(idxKey) || 0) % quotes.length;
    try { localStorage.setItem(idxKey, String((qIdx + 1) % quotes.length)); } catch {}
    const speech = appRuntime.$('sf-speech');
    if (speech) {
      speech.textContent = quotes[qIdx];
      speech.classList.remove('hidden', 'quote-swap');
      void speech.offsetWidth;
      speech.classList.add('quote-swap');
    }

    // Layer 4: Sparks_Group orientate lungo il tracciato radiale!
    const sparkColors = ['#FFF275', '#FFC800', '#FF9600', '#FF4B4B'];
    appRuntime.$('sf-sparks').innerHTML = Array.from({ length: 22 }).map((_, i) => {
      const deg = Math.round((i / 22) * 360 + (Math.random() - 0.5) * 14);
      const dist = `${-Math.round(95 + Math.random() * 85)}px`;
      const col = sparkColors[i % sparkColors.length];
      return `<span class="sf-spark-oriented" style="--ang:${deg}deg;--dist:${dist};--spark-c:${col};animation-delay:${(0.24 + i * 0.014).toFixed(3)}s;"></span>`;
    }).join('');

    if (appRuntime.$('sf-count-new')) appRuntime.$('sf-count-new').textContent = String(newStreak);
    fireBtn.classList.remove('unlit');
    fireBtn.classList.add('lit');
    card.classList.add('lit');
    modal.classList.add('lit');
    appRuntime.$('sf-counter-reel')?.classList.add('roll');

    if (appRuntime.$('sf-count-label')) appRuntime.$('sf-count-label').textContent = newStreak === 1 ? 'GIORNO DI SLANCIO!' : 'GIORNI DI SLANCIO!';
    renderStreakWeekStrip(newStreak, true);
    appRuntime.$('sf-title').textContent = 'Serie ravvivata';
    appRuntime.$('sf-sub').textContent = 'Il fuoco è acceso fino a mezzanotte! Torna domani per non farlo spegnere.';
    appRuntime.$('btn-close-streak-fire').classList.remove('hidden');

    if (!appRuntime.streakPreviewOnly) {
      if (appRuntime.USE_SUPABASE && appRuntime.supabase) {
        await appRuntime.supabase.from('profiles').update({
          streak_days: newStreak,
          streak_last_date: today
        }).eq('id', appRuntime.state.profile.id);
      } else {
        appServices.saveDemoState();
      }
      appServices.renderAll();
    }
  }

  return {
    daysBetweenIso,
    getTimeUntilItalyMidnight,
    isStreakLitToday,
    playFireIgniteSound,
    getItalyWeekdayIndex,
    renderStreakWeekStrip,
    playFireExtinguishSound,
    openStreakLostModal,
    revealStreakLostAnimation,
    updateStreakInfoCountdown,
    openStreakInfoModal,
    closeStreakInfoModal,
    triggerDailyStreakCheck,
    openStreakFireModal,
    igniteDailyStreakFire,
  };
}
