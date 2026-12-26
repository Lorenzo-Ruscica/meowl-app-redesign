// Shared session state, configuration and preferences. Owned by this app instance.
export function createRuntime() {
  const CONFIG = window.MEOWL_CONFIG || {};
  const USE_SUPABASE = Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
  const BATTERY_PREF_KEY = 'meowl_battery_saver_v1';
  const GAME_CHEERS_PREF_KEY = 'meowl_game_cheers_v2';
  const QOL_PREFS = {
    reduceFx: { key: 'meowl_reduce_game_fx_v1', def: false, btn: 'btn-toggle-reduce-fx', msgOn: 'Animazioni nei giochi ridotte', msgOff: 'Animazioni nei giochi complete' },
    confirmExit: { key: 'meowl_confirm_exit_v1', def: false, btn: 'btn-toggle-confirm-exit', msgOn: 'Conferma di uscita attivata', msgOff: 'Conferma di uscita disattivata' },
    haptics: { key: 'meowl_haptics_v1', def: true, btn: 'btn-toggle-haptics', msgOn: 'Feedback aptico attivato', msgOff: 'Feedback aptico disattivato' }
  };
  const qolState = {};
  const qolOn = (id) => (id in qolState ? qolState[id] : QOL_PREFS[id].def);
  const ADMIN_ACC_KEY = 'meowl_admin_acc_v1';
  let pendingCheerTone = null;
  let avatarIdleTimer = null;
  const AVATAR_TONE_LINES = {
    start: ['Respira, trova il ritmo e parti con calma.', 'Nessuna fretta: il primo punto è il più importante.', 'Ci siamo, mani rilassate e occhi sul gioco.'],
    record: ['Record battuto! Questa me la segno.', 'Nuovo primato e sei ancora in corsa, incredibile!', 'Livello mai visto finora. Continua così!'],
    milestone: ['Ottimo ritmo, stai salendo bene.', 'Un altro traguardo: la costanza paga.', 'Bella serie, non mollare adesso!'],
    calm: ['Tranquillo, un errore non cambia la partita.', 'Prenditi un respiro e riparti.', 'Anche i migliori sbagliano: riprova con testa.'],
    push: ['Ancora un po’: sei vicino al tuo record!', 'Concentrazione: il tratto decisivo è adesso.', 'Spingi, hai tutto per farcela.']
  };
  const AVATAR_TONE_LABELS = { start: 'Si parte', record: 'Nuovo record', milestone: 'Traguardo', calm: 'Con calma', push: 'Spingi', combo: 'Bel colpo' };
  let batterySaverEnabled = false;
  let gameCheersEnabled = false;
  const STORAGE_KEY = 'meowl_demo_state_v6';
  const APP_VERSION = 'meowl-pwa-v178';
  const PAUSED_RUNS_KEY = 'meowl_paused_runs_v1';
  const pausedSessions = new Map();
  let activeHostEl = null;
  let activeSerializer = null;
  let activeRunCompleted = false;
  let activeRunCommittedScore = 0;
  let pendingPausedPromptGameId = null;
  let changelogCache = null;
  let swRegistration = null;
  let updateAvailableDetected = false;
  let updateReloadTriggered = false;
  let versionCheckInterval = null;
  let communitySyncInterval = null;
  let communitySyncInFlight = false;
  let pendingStreakLostCount = 0;
  let streakInfoTimer = null;
  let freezeTipTimer = null;
  let streakLostRevealed = false;
  let streakLostTimers = [];
  const CHRISTMAS_PREF_KEY = 'meowl_christmas_theme_v1';
  const XMAS_MINIMAL_PREF_KEY = 'meowl_xmas_minimal_lights_v1';
  const XMAS_PROMPT_SEEN_KEY = 'meowl_newyear_prompt_seen_v1';
  const NEWYEAR_PREF_KEY = 'meowl_newyear_theme_v1';
  let newYearEnabled = false;
  const ACCENT_PREF_KEY = 'meowl_accent_color_v2';
  const LIQUID_PREF_KEY = 'meowl_liquid_glass_v1';
  const STATIC_COLORS_PREF_KEY = 'meowl_static_colors_v1';
  let staticColorsEnabled = false;
  const ACCENT_THEMES = [
    { id: 'crimson', label: 'Cremisi', c1: '#d92662', c2: '#ff6b98' },
    { id: 'ocean', label: 'Ciano', c1: '#0891b2', c2: '#22e6ff' },
    { id: 'emerald', label: 'Smeraldo', c1: '#059669', c2: '#12f29d' },
    { id: 'gold', label: 'Ambra', c1: '#d97706', c2: '#ffc425' },
    { id: 'violet', label: 'Quasar', c1: '#9333ea', c2: '#df57f7' },
    { id: 'sunset', label: 'Tramonto', c1: '#ea580c', c2: '#fb923c' },
    { id: 'white', label: 'Ghiaccio', c1: '#cbd5e1', c2: '#f4f7ff' },
    { id: 'black', label: 'Ardesia', c1: '#334155', c2: '#7b8fb5' }
  ];
  const todayItalyIso = () => {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Rome',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  };
  const yesterdayItalyIso = () => {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Rome',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date(Date.now() - 86400000));
    } catch {
      return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    }
  };
  const todayIso = () => todayItalyIso();
  let supabase = null;
  let chatChannel = null;
  let duelsChannel = null;
  let announcementChannel = null;
  const CHAT_COOLDOWN_MS = 5000;
  let chatCooldownUntil = 0;
  let chatStateTimer = null;
  let chatMentionReadTimer = null;
  let duelsReadTimer = null;
  let state = null;
  let currentQuote = '';
  let toastTimeout = null;
  let meowlConfirmAction = null;
  let appMode = 'games';
  let activeGameCleanup = null;
  let selectedLbGameId = 'blockblast';
  let selectedAdminScoreGame = 'all';
  let selectedAdminCmdGame = 'wordle';
  let localGameScores = {};
  let recentGames = [];
  let gameLeaderboards = {};
  let gameConfigs = {};
  let adminUsers = [];
  let adminAllScores = [];
  let adminAnnouncements = [];
  let adminUiMounted = false;
  let adminEventsBound = false;
  let unreadAnnouncements = [];
  let whitelistBypassUntil = null;
  let presenceInterval = null;
  const GAME_SCORES_KEY = 'meowl_game_scores_v1';
  const RECENT_GAMES_KEY = 'meowl_recent_games_v1';
  const STREAK_CLAIMED_KEY = 'meowl_streak_claimed_date_v1';
  const SEEN_ANN_KEY = 'meowl_seen_ann_ids_v1';
  let pendingStreakIgnite = false;
  let streakIgnitedInModal = false;
  let runNewRecord = null;
  let lastGameCheerTs = 0;
  let launcherDismissed = false;
  let offlineAnnTimer = null;
  let obAvatar = 'meowl';
  let obFavGame = 'blockblast';
  const FAV_GAME_KEY = 'meowl_fav_game_v1';
  let pendingAvatarId = 'meowl';
  let pendingAvatarQuote = '';
  let pendingAvatarPromptId = null;
  let pendingPushPromptId = null;
  let snowEnabled = false;
  let xmasMinimalLights = false;
  let snowRafId = null;
  let snowResizeBound = false;
  let snowPausedForGame = false;
  let snowFlakes = [];
  let currentAccent = 'crimson';
  let liquidGlassEnabled = false;
  let deferredInstallPrompt = null;
  const A2HS_ADMIN_BYPASS_KEY = 'meowl_a2hs_admin_bypass_v1';
  let adminKeyBuffer = '';
  let authMode = 'login';
  const $ = (id) => document.getElementById(id);
  const IDB_NAME = 'meowl_device_db';
  const IDB_STORE = 'kv';
  let liveScoreStartTimer = null;
  let liveScoreInterval = null;
  let adminScoresDropdownOpen = false;
  let pendingScoreTimer = null;
  let pendingScorePayload = null;
  const OUT_OF_SERVICE_GAMES = new Set(['penalty']);
  let selectedGamesCat = 'all';
  let updateLbScrollButtons = null;
  let myDuels = [];
  let activeDuelContext = null;
  let duelRunScore = 0;
  let duelReqExpanded = false;
  let duelWinsExpanded = false;
  let runMilestone100 = 0;
  let runMilestone1000 = 0;
  let runRecordBrokenFxShown = false;
  let runStartBest = 0;
  let activeGameId = null;
  let activeRunScore = 0;
  let streakPreviewOnly = false;
  const PUSH_PROMPT_SEEN_KEY = 'meowl_push_prompt_seen_v1';
  const PUSH_MODAL_SEEN_KEY = 'meowl_push_modal_seen_v1';
  let pushBusy = false;
  let adminPushUserIds = new Set();

  return {
    get CONFIG() { return CONFIG; },
    get USE_SUPABASE() { return USE_SUPABASE; },
    get BATTERY_PREF_KEY() { return BATTERY_PREF_KEY; },
    get GAME_CHEERS_PREF_KEY() { return GAME_CHEERS_PREF_KEY; },
    get QOL_PREFS() { return QOL_PREFS; },
    get qolState() { return qolState; },
    get qolOn() { return qolOn; },
    get ADMIN_ACC_KEY() { return ADMIN_ACC_KEY; },
    get pendingCheerTone() { return pendingCheerTone; },
    set pendingCheerTone(value) { pendingCheerTone = value; },
    get avatarIdleTimer() { return avatarIdleTimer; },
    set avatarIdleTimer(value) { avatarIdleTimer = value; },
    get AVATAR_TONE_LINES() { return AVATAR_TONE_LINES; },
    get AVATAR_TONE_LABELS() { return AVATAR_TONE_LABELS; },
    get batterySaverEnabled() { return batterySaverEnabled; },
    set batterySaverEnabled(value) { batterySaverEnabled = value; },
    get gameCheersEnabled() { return gameCheersEnabled; },
    set gameCheersEnabled(value) { gameCheersEnabled = value; },
    get STORAGE_KEY() { return STORAGE_KEY; },
    get APP_VERSION() { return APP_VERSION; },
    get PAUSED_RUNS_KEY() { return PAUSED_RUNS_KEY; },
    get pausedSessions() { return pausedSessions; },
    get activeHostEl() { return activeHostEl; },
    set activeHostEl(value) { activeHostEl = value; },
    get activeSerializer() { return activeSerializer; },
    set activeSerializer(value) { activeSerializer = value; },
    get activeRunCompleted() { return activeRunCompleted; },
    set activeRunCompleted(value) { activeRunCompleted = value; },
    get activeRunCommittedScore() { return activeRunCommittedScore; },
    set activeRunCommittedScore(value) { activeRunCommittedScore = value; },
    get pendingPausedPromptGameId() { return pendingPausedPromptGameId; },
    set pendingPausedPromptGameId(value) { pendingPausedPromptGameId = value; },
    get changelogCache() { return changelogCache; },
    set changelogCache(value) { changelogCache = value; },
    get swRegistration() { return swRegistration; },
    set swRegistration(value) { swRegistration = value; },
    get updateAvailableDetected() { return updateAvailableDetected; },
    set updateAvailableDetected(value) { updateAvailableDetected = value; },
    get updateReloadTriggered() { return updateReloadTriggered; },
    set updateReloadTriggered(value) { updateReloadTriggered = value; },
    get versionCheckInterval() { return versionCheckInterval; },
    set versionCheckInterval(value) { versionCheckInterval = value; },
    get communitySyncInterval() { return communitySyncInterval; },
    set communitySyncInterval(value) { communitySyncInterval = value; },
    get communitySyncInFlight() { return communitySyncInFlight; },
    set communitySyncInFlight(value) { communitySyncInFlight = value; },
    get pendingStreakLostCount() { return pendingStreakLostCount; },
    set pendingStreakLostCount(value) { pendingStreakLostCount = value; },
    get streakInfoTimer() { return streakInfoTimer; },
    set streakInfoTimer(value) { streakInfoTimer = value; },
    get freezeTipTimer() { return freezeTipTimer; },
    set freezeTipTimer(value) { freezeTipTimer = value; },
    get streakLostRevealed() { return streakLostRevealed; },
    set streakLostRevealed(value) { streakLostRevealed = value; },
    get streakLostTimers() { return streakLostTimers; },
    set streakLostTimers(value) { streakLostTimers = value; },
    get NEWYEAR_PREF_KEY() { return NEWYEAR_PREF_KEY; },
    get newYearEnabled() { return newYearEnabled; },
    set newYearEnabled(value) { newYearEnabled = value; },
    get CHRISTMAS_PREF_KEY() { return CHRISTMAS_PREF_KEY; },
    get XMAS_MINIMAL_PREF_KEY() { return XMAS_MINIMAL_PREF_KEY; },
    get XMAS_PROMPT_SEEN_KEY() { return XMAS_PROMPT_SEEN_KEY; },
    get ACCENT_PREF_KEY() { return ACCENT_PREF_KEY; },
    get LIQUID_PREF_KEY() { return LIQUID_PREF_KEY; },
    get STATIC_COLORS_PREF_KEY() { return STATIC_COLORS_PREF_KEY; },
    get staticColorsEnabled() { return staticColorsEnabled; },
    set staticColorsEnabled(value) { staticColorsEnabled = value; },
    get ACCENT_THEMES() { return ACCENT_THEMES; },
    get todayItalyIso() { return todayItalyIso; },
    get yesterdayItalyIso() { return yesterdayItalyIso; },
    get todayIso() { return todayIso; },
    get supabase() { return supabase; },
    set supabase(value) { supabase = value; },
    get chatChannel() { return chatChannel; },
    set chatChannel(value) { chatChannel = value; },
    get duelsChannel() { return duelsChannel; },
    set duelsChannel(value) { duelsChannel = value; },
    get announcementChannel() { return announcementChannel; },
    set announcementChannel(value) { announcementChannel = value; },
    get CHAT_COOLDOWN_MS() { return CHAT_COOLDOWN_MS; },
    get chatCooldownUntil() { return chatCooldownUntil; },
    set chatCooldownUntil(value) { chatCooldownUntil = value; },
    get chatStateTimer() { return chatStateTimer; },
    set chatStateTimer(value) { chatStateTimer = value; },
    get chatMentionReadTimer() { return chatMentionReadTimer; },
    set chatMentionReadTimer(value) { chatMentionReadTimer = value; },
    get duelsReadTimer() { return duelsReadTimer; },
    set duelsReadTimer(value) { duelsReadTimer = value; },
    get state() { return state; },
    set state(value) { state = value; },
    get currentQuote() { return currentQuote; },
    set currentQuote(value) { currentQuote = value; },
    get toastTimeout() { return toastTimeout; },
    set toastTimeout(value) { toastTimeout = value; },
    get meowlConfirmAction() { return meowlConfirmAction; },
    set meowlConfirmAction(value) { meowlConfirmAction = value; },
    get appMode() { return appMode; },
    set appMode(value) { appMode = value; },
    get activeGameCleanup() { return activeGameCleanup; },
    set activeGameCleanup(value) { activeGameCleanup = value; },
    get selectedLbGameId() { return selectedLbGameId; },
    set selectedLbGameId(value) { selectedLbGameId = value; },
    get selectedAdminScoreGame() { return selectedAdminScoreGame; },
    set selectedAdminScoreGame(value) { selectedAdminScoreGame = value; },
    get selectedAdminCmdGame() { return selectedAdminCmdGame; },
    set selectedAdminCmdGame(value) { selectedAdminCmdGame = value; },
    get localGameScores() { return localGameScores; },
    set localGameScores(value) { localGameScores = value; },
    get recentGames() { return recentGames; },
    set recentGames(value) { recentGames = value; },
    get gameLeaderboards() { return gameLeaderboards; },
    set gameLeaderboards(value) { gameLeaderboards = value; },
    get gameConfigs() { return gameConfigs; },
    set gameConfigs(value) { gameConfigs = value; },
    get adminUsers() { return adminUsers; },
    set adminUsers(value) { adminUsers = value; },
    get adminAllScores() { return adminAllScores; },
    set adminAllScores(value) { adminAllScores = value; },
    get adminAnnouncements() { return adminAnnouncements; },
    set adminAnnouncements(value) { adminAnnouncements = value; },
    get adminUiMounted() { return adminUiMounted; },
    set adminUiMounted(value) { adminUiMounted = value; },
    get adminEventsBound() { return adminEventsBound; },
    set adminEventsBound(value) { adminEventsBound = value; },
    get unreadAnnouncements() { return unreadAnnouncements; },
    set unreadAnnouncements(value) { unreadAnnouncements = value; },
    get whitelistBypassUntil() { return whitelistBypassUntil; },
    set whitelistBypassUntil(value) { whitelistBypassUntil = value; },
    get presenceInterval() { return presenceInterval; },
    set presenceInterval(value) { presenceInterval = value; },
    get GAME_SCORES_KEY() { return GAME_SCORES_KEY; },
    get RECENT_GAMES_KEY() { return RECENT_GAMES_KEY; },
    get STREAK_CLAIMED_KEY() { return STREAK_CLAIMED_KEY; },
    get SEEN_ANN_KEY() { return SEEN_ANN_KEY; },
    get pendingStreakIgnite() { return pendingStreakIgnite; },
    set pendingStreakIgnite(value) { pendingStreakIgnite = value; },
    get streakIgnitedInModal() { return streakIgnitedInModal; },
    set streakIgnitedInModal(value) { streakIgnitedInModal = value; },
    get runNewRecord() { return runNewRecord; },
    set runNewRecord(value) { runNewRecord = value; },
    get lastGameCheerTs() { return lastGameCheerTs; },
    set lastGameCheerTs(value) { lastGameCheerTs = value; },
    get launcherDismissed() { return launcherDismissed; },
    set launcherDismissed(value) { launcherDismissed = value; },
    get offlineAnnTimer() { return offlineAnnTimer; },
    set offlineAnnTimer(value) { offlineAnnTimer = value; },
    get obAvatar() { return obAvatar; },
    set obAvatar(value) { obAvatar = value; },
    get obFavGame() { return obFavGame; },
    set obFavGame(value) { obFavGame = value; },
    get FAV_GAME_KEY() { return FAV_GAME_KEY; },
    get pendingAvatarId() { return pendingAvatarId; },
    set pendingAvatarId(value) { pendingAvatarId = value; },
    get pendingAvatarQuote() { return pendingAvatarQuote; },
    set pendingAvatarQuote(value) { pendingAvatarQuote = value; },
    get pendingAvatarPromptId() { return pendingAvatarPromptId; },
    set pendingAvatarPromptId(value) { pendingAvatarPromptId = value; },
    get pendingPushPromptId() { return pendingPushPromptId; },
    set pendingPushPromptId(value) { pendingPushPromptId = value; },
    get snowEnabled() { return snowEnabled; },
    set snowEnabled(value) { snowEnabled = value; },
    get xmasMinimalLights() { return xmasMinimalLights; },
    set xmasMinimalLights(value) { xmasMinimalLights = value; },
    get snowRafId() { return snowRafId; },
    set snowRafId(value) { snowRafId = value; },
    get snowResizeBound() { return snowResizeBound; },
    set snowResizeBound(value) { snowResizeBound = value; },
    get snowPausedForGame() { return snowPausedForGame; },
    set snowPausedForGame(value) { snowPausedForGame = value; },
    get snowFlakes() { return snowFlakes; },
    set snowFlakes(value) { snowFlakes = value; },
    get currentAccent() { return currentAccent; },
    set currentAccent(value) { currentAccent = value; },
    get liquidGlassEnabled() { return liquidGlassEnabled; },
    set liquidGlassEnabled(value) { liquidGlassEnabled = value; },
    get deferredInstallPrompt() { return deferredInstallPrompt; },
    set deferredInstallPrompt(value) { deferredInstallPrompt = value; },
    get A2HS_ADMIN_BYPASS_KEY() { return A2HS_ADMIN_BYPASS_KEY; },
    get adminKeyBuffer() { return adminKeyBuffer; },
    set adminKeyBuffer(value) { adminKeyBuffer = value; },
    get authMode() { return authMode; },
    set authMode(value) { authMode = value; },
    get $() { return $; },
    get IDB_NAME() { return IDB_NAME; },
    get IDB_STORE() { return IDB_STORE; },
    get liveScoreStartTimer() { return liveScoreStartTimer; },
    set liveScoreStartTimer(value) { liveScoreStartTimer = value; },
    get liveScoreInterval() { return liveScoreInterval; },
    set liveScoreInterval(value) { liveScoreInterval = value; },
    get adminScoresDropdownOpen() { return adminScoresDropdownOpen; },
    set adminScoresDropdownOpen(value) { adminScoresDropdownOpen = value; },
    get pendingScoreTimer() { return pendingScoreTimer; },
    set pendingScoreTimer(value) { pendingScoreTimer = value; },
    get pendingScorePayload() { return pendingScorePayload; },
    set pendingScorePayload(value) { pendingScorePayload = value; },
    get OUT_OF_SERVICE_GAMES() { return OUT_OF_SERVICE_GAMES; },
    get selectedGamesCat() { return selectedGamesCat; },
    set selectedGamesCat(value) { selectedGamesCat = value; },
    get updateLbScrollButtons() { return updateLbScrollButtons; },
    set updateLbScrollButtons(value) { updateLbScrollButtons = value; },
    get myDuels() { return myDuels; },
    set myDuels(value) { myDuels = value; },
    get activeDuelContext() { return activeDuelContext; },
    set activeDuelContext(value) { activeDuelContext = value; },
    get duelRunScore() { return duelRunScore; },
    set duelRunScore(value) { duelRunScore = value; },
    get duelReqExpanded() { return duelReqExpanded; },
    set duelReqExpanded(value) { duelReqExpanded = value; },
    get duelWinsExpanded() { return duelWinsExpanded; },
    set duelWinsExpanded(value) { duelWinsExpanded = value; },
    get runMilestone100() { return runMilestone100; },
    set runMilestone100(value) { runMilestone100 = value; },
    get runMilestone1000() { return runMilestone1000; },
    set runMilestone1000(value) { runMilestone1000 = value; },
    get runRecordBrokenFxShown() { return runRecordBrokenFxShown; },
    set runRecordBrokenFxShown(value) { runRecordBrokenFxShown = value; },
    get runStartBest() { return runStartBest; },
    set runStartBest(value) { runStartBest = value; },
    get activeGameId() { return activeGameId; },
    set activeGameId(value) { activeGameId = value; },
    get activeRunScore() { return activeRunScore; },
    set activeRunScore(value) { activeRunScore = value; },
    get streakPreviewOnly() { return streakPreviewOnly; },
    set streakPreviewOnly(value) { streakPreviewOnly = value; },
    get PUSH_PROMPT_SEEN_KEY() { return PUSH_PROMPT_SEEN_KEY; },
    get PUSH_MODAL_SEEN_KEY() { return PUSH_MODAL_SEEN_KEY; },
    get pushBusy() { return pushBusy; },
    set pushBusy(value) { pushBusy = value; },
    get adminPushUserIds() { return adminPushUserIds; },
    set adminPushUserIds(value) { adminPushUserIds = value; },
  };
}
