const CACHE_NAME = 'meowl-pwa-v180';
const ASSETS = [
  './',
  './index.html',
  './app/event-handlers/account.js',
  './app/event-handlers/auth.js',
  './app/event-handlers/confirmations.js',
  './app/event-handlers/duels-and-chat.js',
  './app/event-handlers/friends-and-categories.js',
  './app/event-handlers/games-and-streak.js',
  './app/event-handlers/leaderboard.js',
  './app/event-handlers/navigation.js',
  './app/event-handlers/profile-settings.js',
  './app/event-handlers/shop.js',
  './app/seasonal-themes.js',
  './css/arcade/card-animations.css',
  './css/arcade/catalog-and-hud.css',
  './css/arcade/celebration-effects.css',
  './css/arcade/compact-hud.css',
  './css/arcade/fullscreen-session.css',
  './css/arcade/mobile-session.css',
  './css/arcade/pause-overrides.css',
  './css/arcade/score-and-featured-cards.css',
  './css/arcade/session-controls.css',
  './css/components/avatar-overrides.css',
  './css/components/dialogs-and-auth.css',
  './css/components/difficulty-and-changelog.css',
  './css/components/duels.css',
  './css/components/favorites-and-admin.css',
  './css/components/leaderboard.css',
  './css/components/selects-and-chat.css',
  './css/components/titles.css',
  './css/components/update-banner.css',
  './css/core.css',
  './css/games/arcade-feedback.css',
  './css/games/blockblast-hud.css',
  './css/games/blockblast.css',
  './css/games/glass-bridge.css',
  './css/games/pong-and-legacy-controls.css',
  './css/games/pong-field.css',
  './css/games/pong-ghost.css',
  './css/games/puzzle-and-reflex.css',
  './css/layout/desktop-and-admin.css',
  './css/layout/header-and-onboarding.css',
  './css/layout/launcher-and-admin.css',
  './css/layout/mobile-and-seasonal.css',
  './css/layout/performance-and-chat.css',
  './css/layout/views-and-controls.css',
  './css/streak/campfire.css',
  './css/streak/celebration.css',
  './css/streak/details-and-loss.css',
  './css/themes/accents.css',
  './css/themes/christmas.css',
  './css/themes/liquid-glass-overrides.css',
  './css/themes/liquid-glass.css',
  './css/themes/new-year.css',
  './css/themes/switch-and-pause-polish.css',
  './css/themes/space-glass.css',
  './game-catalog.js',
  './games/hunter/animal-renderer.js',
  './games/hunter/audio.js',
  './games/hunter/hitboxes.js',
  './games/hunter/scene-renderer.js',
  './games/hunter/species.js',
  './games/pong/aim.js',
  './games/pong/palette.js',
  './games/pong/renderer.js',
  './styles.css',
  './games.css',
  './game-scenes.css',
  './app.js',
  './arcade-state.js',
  './app/admin.js',
  './app/announcements.js',
  './app/bootstrap.js',
  './app/community.js',
  './app/duels.js',
  './app/events.js',
  './app/game-session.js',
  './app/game-lease.js',
  './app/game-card-scenes.js',
  './app/paused-cloud.js',
  './app/persistence.js',
  './app/preferences.js',
  './app/settings-sync.js',
  './app/presence.js',
  './app/profile.js',
  './app/push.js',
  './app/pwa.js',
  './app/runtime.js',
  './app/scores.js',
  './app/streak.js',
  './app/ui-core.js',
  './game-kit/audio.js',
  './game-kit/engine.js',
  './game-kit/graphics.js',
  './game-kit/pong-rules.js',
  './game-kit/pong-fx.js',
  './games/2048.js',
  './games/blockblast.js',
  './games/glass-bridge.js',
  './games/f1.js',
  './games/flappy.js',
  './games/simon.js',
  './games/stack.js',
  './games/wordle.js',
  './games.js',
  './sports-games.js',
  './games/basket.js',
  './games/penalty.js',
  './games/golf.js',
  './games/air-hockey.js',
  './games/juggle.js',
  './games/meteor-dodge.js',
  './games/tennis.js',
  './games/archery.js',
  './games/skeet.js',
  './games/skeet/el-silbon.js',
  './games/skeet/el-silbon-art.js',
  './audio/el-silbon-whistle.mp3',
  './games/hunter.js',
  './games/pong.js',
  './games/boxing.js',
  './characters.js',
  './icons.js',
  './config.js',
  './manifest.json',
  './images/avatars/meowl.jpg',
  './images/avatars/meimei.jpg',
  './images/avatars/patrick-jane.jpg',
  './images/avatars/goggins.jpg',
  './images/avatars/bianca.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/api/') || event.request.url.includes('/version.json') || event.request.url.includes('/changelog.json') || event.request.method !== 'GET') {
    return;
  }
  const url = new URL(event.request.url);
  const isCode = event.request.mode === 'navigate' || /\.(html|js|css)$/i.test(url.pathname) || url.pathname.endsWith('/');
  const fetchReq = isCode ? new Request(event.request, { cache: 'no-cache' }) : event.request;
  event.respondWith(
    fetch(fetchReq)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Meowl', body: event.data ? event.data.text() : 'Tieni accesa la tua streak!' };
  }
  const title = data.title || 'Meowl';
  const options = {
    body: data.body || 'Fai una partita veloce per salvare la streak!',
    icon: './images/avatars/meowl.jpg',
    badge: './images/avatars/meowl.jpg',
    tag: data.tag || 'meowl-streak',
    renotify: true,
    requireInteraction: Boolean(data.urgent),
    vibrate: data.urgent ? [180, 80, 180, 80, 240] : [120, 60, 120],
    data: { url: data.url || './' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
      for (const client of clientsArr) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
