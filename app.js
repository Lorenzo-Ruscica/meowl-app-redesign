import { createSettingsSync } from './app/settings-sync.js';
import { createRuntime } from './app/runtime.js';
import { createPreferences } from './app/preferences.js';
import { createGameSession } from './app/game-session.js';
import { createStreak } from './app/streak.js';
import { createUiCore } from './app/ui-core.js';
import { createPersistence } from './app/persistence.js';
import { createPwa } from './app/pwa.js';
import { createCommunity } from './app/community.js';
import { createBootstrap } from './app/bootstrap.js';
import { createAdmin } from './app/admin.js';
import { createProfile } from './app/profile.js';
import { createPresence } from './app/presence.js';
import { createScores } from './app/scores.js';
import { createAnnouncements } from './app/announcements.js';
import { createDuels } from './app/duels.js';
import { createPush } from './app/push.js';
import { createEvents } from './app/events.js';

// Silenzia la console in produzione per evitare leak di log
if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
  const noop = () => {};
  console.log = noop;
  console.info = noop;
  console.debug = noop;
  console.warn = noop;
}

// Blocca lo zoom testo / Smart Zoom / pinch-zoom di iOS su doppio tap
(() => {
  const isEditable = (el) => Boolean(el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]'));
  const isInteractive = (el) => Boolean(el && el.closest && el.closest('button, a, input, textarea, select, label, canvas, [role="button"], .bb-cell, .wd-key, .sm-pad'));
  const preventZoom = (e) => { if (!isEditable(e.target)) e.preventDefault(); };
  document.addEventListener('gesturestart', preventZoom, { passive: false });
  document.addEventListener('gesturechange', preventZoom, { passive: false });
  document.addEventListener('gestureend', preventZoom, { passive: false });
  document.addEventListener('dblclick', preventZoom, { passive: false });
  let lastTapTs = 0;
  let lastTapX = 0;
  let lastTapY = 0;
  document.addEventListener('touchend', (e) => {
    if (e.changedTouches.length !== 1) return;
    const t = e.changedTouches[0];
    const now = Date.now();
    const near = Math.abs(t.clientX - lastTapX) < 42 && Math.abs(t.clientY - lastTapY) < 42;
    if (now - lastTapTs < 340 && near && !isInteractive(e.target)) {
      e.preventDefault();
    }
    lastTapTs = now;
    lastTapX = t.clientX;
    lastTapY = t.clientY;
  }, { passive: false });
})();

// Wire every service before startup so no domain needs a circular import.
const appRuntime = createRuntime();
const appServices = {};
Object.assign(appServices,
  createPreferences(appRuntime, appServices),
  createSettingsSync(appRuntime, appServices),
  createGameSession(appRuntime, appServices),
  createStreak(appRuntime, appServices),
  createUiCore(appRuntime, appServices),
  createPersistence(appRuntime, appServices),
  createPwa(appRuntime, appServices),
  createCommunity(appRuntime, appServices),
  createBootstrap(appRuntime, appServices),
  createAdmin(appRuntime, appServices),
  createProfile(appRuntime, appServices),
  createPresence(appRuntime, appServices),
  createScores(appRuntime, appServices),
  createAnnouncements(appRuntime, appServices),
  createDuels(appRuntime, appServices),
  createPush(appRuntime, appServices),
  createEvents(appRuntime, appServices)
);
appServices.initApp();
