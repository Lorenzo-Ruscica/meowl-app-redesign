// Pure catalog: metadata only; no rendering, audio or DOM dependencies.
export const SPORTS_CATALOG = [
  {
    id: 'basket',
    category: 'sports',
    name: 'Basket Flick',
    tagline: 'Lancia a parabola nel canestro mobile e infila serie di swish.',
    tag: 'Abilità',
    unit: 'pt',
    lowerBetter: false,
    accent: '#f97316',
    svg: '<circle cx="12" cy="12" r="9"/><path d="M4.5 9h15"/><path d="M4.5 15h15"/><path d="M12 3v18"/>'
  },
  {
    id: 'penalty',
    category: 'sports',
    name: 'Rigori Pro',
    tagline: 'Mira in porta con effetto a giro e batti il portiere.',
    tag: 'Calcio',
    unit: 'pt',
    lowerBetter: false,
    accent: '#22c55e',
    svg: '<circle cx="12" cy="12" r="9"/><polygon points="12 7 16 10 14.5 15 9.5 15 8 10"/>'
  },
  {
    id: 'golf',
    category: 'sports',
    name: 'Mini-Golf Neon',
    tagline: 'Tira a fionda, sfrutta le sponde e centra la buca.',
    tag: 'Precisione',
    unit: 'pt',
    lowerBetter: false,
    accent: '#10b981',
    svg: '<path d="M8 21V4l9 4-9 4"/><ellipse cx="12" cy="20" rx="6" ry="2"/>'
  },
  {
    id: 'hockey',
    category: 'sports',
    name: 'Air Hockey',
    tagline: 'Scontro rapido sul tavolo contro la CPU in Facile o Hard.',
    tag: 'Sfida CPU',
    unit: 'pt',
    lowerBetter: false,
    accent: '#38bdf8',
    svg: '<rect x="3" y="4" width="18" height="16" rx="3"/><line x1="3" x2="21" y1="12" y2="12"/><circle cx="12" cy="12" r="2.5"/>'
  },
  {
    id: 'juggle',
    category: 'sports',
    name: 'Palleggi Calcio',
    tagline: 'Tieni il pallone in aria con tocchi precisi e fai combo.',
    tag: 'Tempismo',
    unit: 'pt',
    lowerBetter: false,
    accent: '#eab308',
    svg: '<circle cx="12" cy="10" r="6"/><path d="M7 20h10"/><path d="M9 17l3-2 3 2"/>'
  },
  {
    id: 'dodge',
    category: 'simulation',
    name: 'Meteor Dodge',
    tagline: 'Schiva i meteoriti, raccogli scudi e resisti più a lungo.',
    tag: 'Survival',
    unit: 'pt',
    lowerBetter: false,
    accent: '#ef4444',
    svg: '<path d="M18 3 9 12"/><path d="M21 7 13 15"/><circle cx="8" cy="16" r="5"/>'
  },
  {
    id: 'tennis',
    category: 'sports',
    name: 'Tennis Smash',
    tagline: 'Muovi la racchetta, servi e batti la CPU negli scambi.',
    tag: 'Sfida CPU',
    unit: 'pt',
    lowerBetter: false,
    accent: '#84cc16',
    svg: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6c2.8 2.8 2.8 10 0 12.8"/><path d="M18.4 5.6c-2.8 2.8-2.8 10 0 12.8"/>'
  },
  {
    id: 'archery',
    category: 'sports',
    name: 'Tiro con l’Arco',
    tagline: 'Compensa vento e distanza per centrare il bersaglio.',
    tag: 'Mira',
    unit: 'pt',
    lowerBetter: false,
    accent: '#f59e0b',
    svg: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>'
  },
  {
    id: 'skeet',
    category: 'sports',
    name: 'Tiro al Piattello',
    tagline: 'Colpisci i piattelli al volo gestendo ricarica e combo.',
    tag: 'Mira',
    unit: 'pt',
    lowerBetter: false,
    accent: '#f97316',
    svg: '<circle cx="12" cy="12" r="8"/><line x1="12" x2="12" y1="2" y2="6"/><line x1="12" x2="12" y1="18" y2="22"/><line x1="2" x2="6" y1="12" y2="12"/><line x1="18" x2="22" y1="12" y2="12"/>'
  },
  {
    id: 'hunter',
    category: 'simulation',
    name: 'Caccia Wild',
    tagline: 'Mira con vento e meteo dinamico puntando alle zone migliori.',
    tag: 'Caccia',
    unit: 'pt',
    lowerBetter: false,
    accent: '#22c55e',
    svg: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><line x1="12" x2="12" y1="1" y2="7"/><line x1="12" x2="12" y1="17" y2="23"/><line x1="1" x2="7" y1="12" y2="12"/><line x1="17" x2="23" y1="12" y2="12"/>'
  },
  {
    id: 'pong',
    category: 'arcade',
    name: 'Pong',
    tagline: 'Distruggi i blocchi, moltiplica le palline e controlla i rimbalzi.',
    tag: 'Arcade',
    unit: 'pt',
    lowerBetter: false,
    accent: '#38bdf8',
    svg: '<rect x="3" y="3" width="6" height="4" rx="1"/><rect x="15" y="3" width="6" height="4" rx="1"/><rect x="9" y="9" width="6" height="4" rx="1"/><circle cx="12" cy="19" r="2.5"/>'
  },
  {
    id: 'boxing',
    category: 'sports',
    name: 'Boxing Reflex',
    tagline: 'Schiva i colpi con uno swipe e contrattacca fino al K.O.',
    tag: 'Riflessi',
    unit: 'pt',
    lowerBetter: false,
    accent: '#f43f5e',
    svg: '<path d="M18 11V8a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v5a5 5 0 0 0 5 5h3a5 5 0 0 0 5-5v-2z"/><path d="M5 12h4"/><path d="M9 18v3h6v-3"/>'
  }
];

export const GAMES_CATALOG = [
  {
    id: 'glassbridge', name: 'Glass Bridge', tagline: 'Memorizza la via luminosa e scegli i pannelli sicuri.',
    tag: 'Memoria', category: 'arcade', unit: 'pt', lowerBetter: false, isNew: true,
    accent: '#5eead4', svg: '<path d="M4 20 9 4m11 16L15 4M7 10h10M5 16h14M12 4v16"/>'
  },
  {
    id: 'blockblast',
    name: 'Block Blast 8×8',
    tagline: 'Piazza i blocchi sulla griglia, libera righe e fai combo.',
    tag: 'Puzzle',
    unit: 'pt',
    lowerBetter: false,
    accent: '#a78bfa',
    svg: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5" opacity="0.45"/>'
  },
  {
    id: 'flappy',
    name: 'Flappy Avatar',
    tagline: 'Vola tra gli ostacoli evitando bombe e raccogliendo bonus.',
    tag: '1-Tap',
    unit: 'pt',
    lowerBetter: false,
    accent: '#4ade80',
    svg: '<path d="M16 7h.01"/><path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20"/><path d="m20 7 2 .5-2 .5"/><path d="M10 18v3"/><path d="M14 17.75V21"/>'
  },
  {
    id: '2048',
    name: '2048 Glass',
    tagline: 'Scorri le tessere uguali per fonderle e salire di valore.',
    tag: 'Logica',
    unit: 'pt',
    lowerBetter: false,
    accent: '#38bdf8',
    svg: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 12h18"/><path d="M12 3v18"/>'
  },
  {
    id: 'f1',
    name: 'Riflessi F1',
    tagline: 'Scatta appena si spengono i semafori: conta il millisecondo.',
    tag: 'Riflessi',
    unit: 'ms',
    lowerBetter: true,
    accent: '#fb7185',
    svg: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>'
  },
  {
    id: 'stack',
    name: 'Stack Tower',
    tagline: 'Impila i blocchi al momento giusto per salire più in alto.',
    tag: 'Precisione',
    unit: 'pt',
    lowerBetter: false,
    accent: '#fbbf24',
    svg: '<rect x="4" y="16" width="16" height="4" rx="1"/><rect x="6" y="10" width="12" height="4" rx="1"/><rect x="8" y="4" width="8" height="4" rx="1"/>'
  },
  {
    id: 'wordle',
    name: 'Parola del Giorno',
    tagline: 'Indovina la parola italiana da 5 lettere in 6 tentativi.',
    tag: 'Parole',
    unit: 'pt',
    lowerBetter: false,
    accent: '#34d399',
    svg: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M8 15 10.5 9 13 15"/><path d="M8.8 13.2h3.4"/><path d="M15.5 9v6"/>'
  },
  {
    id: 'simon',
    name: 'Simon Glow',
    tagline: 'Osserva e ripeti sequenze sempre più lunghe di luci e suoni.',
    tag: 'Memoria',
    unit: 'liv',
    lowerBetter: false,
    accent: '#f472b6',
    svg: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M3 12h18"/>'
  },
  ...SPORTS_CATALOG
];

export const GAME_IDS = new Set(GAMES_CATALOG.map(g=>g.id));
export const CLOUD_GAME_IDS = Object.freeze(['pong','2048','blockblast']);
