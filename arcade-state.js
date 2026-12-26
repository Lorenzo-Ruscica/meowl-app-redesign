// Modello dati client: identità username, profilo arcade e modalità Demo.
export const cleanUsername = (raw) => String(raw || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
// Supabase Auth usa un identificatore email sintetico; l’accesso è sempre via username.
export const usernameToEmail = (u) => `${cleanUsername(u)}@meowl.local`;

// Demo locale: solo profilo del giocatore, Amici, whitelist username e chat.
export function pickCircleMember(member) {
  const { id, username, display_name, avatar_id, streak_days, last_seen_at,
    current_game, current_game_score } = member;
  return { id, username, display_name, avatar_id, streak_days, last_seen_at,
    current_game, current_game_score };
}

export function createDefaultDemoState() {
  const now = Date.now();
  return {
    onboarding_done: false,
    profile: {
      id: 'demo-me',
      username: 'demo',
      display_name: 'Tu',
      avatar_id: 'meowl',
      streak_days: 0,
      streak_last_date: null,
      last_seen_at: null,
      current_game: null,
      current_game_score: null,
      chat_hidden: false,
      chat_muted_until: null,
      is_admin: false
    },
    friends: [
      { id: 'f1', username: 'giulia', display_name: 'Giulia', avatar_id: 'meimei', streak_days: 7 },
      { id: 'f2', username: 'marco', display_name: 'Marco', avatar_id: 'goggins', streak_days: 5 },
      { id: 'f3', username: 'elena', display_name: 'Elena', avatar_id: 'bianca', streak_days: 3 },
      { id: 'f4', username: 'luca', display_name: 'Luca', avatar_id: 'patrick', streak_days: 1 }
    ],
    whitelist: [
      { username: 'giulia', is_admin: false },
      { username: 'marco', is_admin: false },
      { username: 'elena', is_admin: false }
    ],
    messages: [
      { id: 'm1', user_id: 'f1', display_name: 'Giulia', avatar_id: 'meimei', body: 'Chi vuole fare un duello oggi?', created_at: new Date(now - 24 * 60000).toISOString() },
      { id: 'm2', user_id: 'f2', display_name: 'Marco', avatar_id: 'goggins', body: 'Nuovo record! Provate a battermi.', created_at: new Date(now - 9 * 60000).toISOString() }
    ]
  };
}

export function normalizeLoadedDemoState(parsed) {
  const defaults = createDefaultDemoState();
  if (!parsed || !parsed.profile) return defaults;
  // Mantiene i dati arcade locali compatibili con le versioni precedenti.
  // Non incrementare la streak al cambio giorno: si accende soltanto giocando.
  const profile = { ...defaults.profile };
  for (const key of Object.keys(profile)) {
    if (Object.prototype.hasOwnProperty.call(parsed.profile, key)) profile[key] = parsed.profile[key];
  }
  profile.username = cleanUsername(profile.username) || 'demo';
  profile.is_admin = false;
  const whitelist = Array.isArray(parsed.whitelist)
    ? parsed.whitelist.filter((w) => w?.username).map(({ username, is_admin }) => ({ username, is_admin }))
    : defaults.whitelist;
  return {
    onboarding_done: Boolean(parsed.onboarding_done),
    profile,
    friends: Array.isArray(parsed.friends) ? parsed.friends.filter(Boolean).map(pickCircleMember) : defaults.friends,
    whitelist,
    messages: Array.isArray(parsed.messages) ? parsed.messages : defaults.messages
  };
}
