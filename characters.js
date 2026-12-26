// Catalogo personaggi e dialoghi personalizzati — Tema Giochi Anti-Doomscrolling (10 frasi ciascuno)
export const CHARACTERS = {
  meowl: {
    id: 'meowl',
    name: 'Meowl',
    tagline: 'Metà gatto metà gufo.',
    img: './images/avatars/meowl.jpg',
    welcome: '“Non ti pregherò di scegliermi, i veri GOAT sanno già la loro scelta.”',
    bbCombo: [
      '“Miao-hu! Vai a fuoco”',
      '“Ancora, ancora, ancora.”',
      '“Io il GATUFO, tu il GOAT”'
    ],
    bbUrgent: [
      '“Porcodio! 1 mossa e sei morto.”',
      '“Sei con un piede nel fosso, 1 mossa e ci butto il tuo cadavere.”'
    ],
    // Dialoghi specifici per ogni singolo gioco (se lasci vuoto [], usa bbCombo)
    gameQuotes: {
      flappy: ['Vola ancora, non fermarti', 'Se smetti ora ti spacco la testa'],
      g2048: ['Minchia sto gioco fa cagare', 'Dai continua, ho quasi finito.'],
      f1: ['Veloce? Nah, io posso fare meglio', 'Beh, non male questa dai'],
      stack: ['Se devo ricostruire il mio nido non chiamo te', 'Architettura? forse meglio sei vai all artistico'],
      wordle: ['Wow...Quanto fai schifo a sto gioco', 'Continui ancora? Fai pena'],
      simon: ['Incredibile, dei colori della minchia, doomscrolla dai', 'Come ti senti? Pushin 20 btw.']
    },
    streakQuotes: [
      '“Miao-hu! E anche oggi sei qua, a rompermi il cazzo”',
      '“Dai fuoco ogni cazzo di giorno a sto fuoco, piromane infame”',
      '“Ma perchè non fai altro? Tipo, trovare una persona che ti sta a fianco?”'
    ],
    quotes: [
      '“Io il GATUFO, tu quello che perde a Block Blast. Bel team.”',
      '“Stavi per aprire i Reel, ammettilo. Almeno qui fai schifo senza pubblicità.”',
      '“Se fai un altro record penoso mi sposto su un altro ramo.”',
      '“Pushin 20 btw e stai comunque perdendo contro un gufo.”',
      '“Apri Flappy Avatar dai, fammi ridere vedendoti schiantare al primo tubo.”',
      '“Architettura su Stack Tower? Chiamiamo la demolizione direttamente.”',
      '“Parola del Giorno: scommetto che finisci i tentativi anche oggi.”',
      '“Miao-hu. Niente frasi motivazionali, gioca e basta.”'
    ]
  },
  meimei: {
    id: 'meimei',
    name: 'SnowLeopard Mei Mei',
    tagline: 'Zampetta ferma, mente fredda',
    img: './images/avatars/meimei.jpg',
    welcome: '“Ciao! Dammi la zampetta: invece di doomscrollare, come al solito, coglione”',
    bbCombo: [
      '“Zampetta chirurgica! Fai un cagare però”',
      '“Fluido come neve fresca! O era sborra?”',
      '“Che ritmo! Sembri Jenni Serpi”'
    ],
    bbUrgent: [
      '“1 Mossa, solo 1, come la mia zampa.”',
      '“Ci sei quasi! Ha perdere la combo..”'
    ],
    gameQuotes: {
      flappy: ['Io non volo, ma farei meglio di te', 'Mei Mei Mei Mei, volevi sapere altro?'],
      g2048: ['2048? Ah ok', 'Sono uno leopardo delle nevi, ok'],
      f1: ['Mi sento veloce, la mia zampa ti tocca.', 'Tocca lo schermo, con la tua mano smerdata..'],
      stack: ['Wow, fai cagare', 'Mei Mei Mei Mei'],
      wordle: ['La parole del giorno è *****', 'Sicuro di saper parlare italiano?'],
      simon: ['La mia zampa sta ai colori come la tua mano sta alle bambine.', 'Simon says: Sucamelo']
    },
    streakQuotes: [
      '“Sto fuoco ha distrutto il mio habitat, grande fra”',
      '“Il fuoco splende sulla neve: Domani ritorna però”',
      '“Anche oggi qui, speriamo che domani torni, con 2 mani”'
    ],
    quotes: [
      '“Mei Mei Mei Mei. Volevi una frase profonda?”',
      '“Sono un leopardo delle nevi, ok. Tu invece sei ultimo in classifica.”',
      '“Ti do la zampetta solo se batti qualcuno nei Duelli, altrimenti no.”',
      '“Guarda questi occhioni. Ti stanno giudicando mentre sbagli a 2048.”',
      '“Io non volo, ma a Flappy Avatar farei comunque più punti di te.”',
      '“Sicuro di sapere l’italiano? Prova la Parola del Giorno e vediamo.”',
      '“Mei Mei. Apri un gioco invece di fissare lo schermo a vuoto.”',
      '“La mia zampa è più veloce dei tuoi riflessi su F1, garantito.”'
    ]
  },
  patrick: {
    id: 'patrick',
    name: 'Patrick Jane',
    tagline: 'Sa chi sei, cosa fai, cosa pensi, cosa farai.',
    img: './images/avatars/patrick-jane.jpg',
    welcome: '“Piacere mio. Sapevo che saresti entrato qua: Anche che tua madre è puttana”',
    bbCombo: [
      '“Elegante. Sapevo che avresti fatto quella mossa però”',
      '“Lisbon? sei tu? Ah no, vabbè”',
      '“NO BUSINESS LIKE CHO BUSINESS”'
    ],
    bbUrgent: [
      '“1 mossa rimasta. E so che sarà una merda”',
      '“Predicto che stai per fallire”'
    ],
    gameQuotes: {
      flappy: ['Inutile volare, so che ti schianterai', 'Incredibile, un fottuto ventenne che vola'],
      g2048: ['2048 sono i criminali che ho arrestato', 'Predict: Fai cagare'],
      f1: ['So leggere il tuo futuro risultato: Coglione', 'Jane Jane Jane Jane, cazzo vuoi?'],
      stack: ['Questa costruzione farà cagare, 100%'],
      wordle: ['La parola di oggi sarà:', 'Predict, 4 tentativi'],
      simon: ['Chi cazzo è simon? io sono zitto.']
    },
    streakQuotes: [
      '“Prevedibile... sapevo che non avresti lasciato spegnere la tua serie.”',
      '“Una fiamma viva e una tazza di tè caldo. Molto più elegante di te direi”',
      '“Wow, oggi torni, 100% domani sparisci”'
    ],
    quotes: [
      '“Predict del giorno: apri un gioco, perdi al secondo tentativo e dai la colpa al lag.”',
      '“NO BUSINESS LIKE CHO BUSINESS. Ora clicca un gioco.”',
      '“Lisbon direbbe di fare qualcosa di produttivo. Io dico di perdere a Block Blast.”',
      '“So già che stai guardando la classifica sperando di non essere ultimo.”',
      '“Scommetto una tazza di tè che sbagli la Parola del Giorno.”',
      '“Interessante... il tuo linguaggio del corpo dice che stai per fare un punteggio ridicolo.”',
      '“Chi è Simon? Non lo so, ma so già che sbagli sequenza al livello 4.”',
      '“Elegante, prevedibile, e comunque sotto il record della Cerchia.”'
    ]
  },
  goggins: {
    id: 'goggins',
    name: 'David Goggins',
    tagline: 'STAY HARD · Zero scuse',
    img: './images/avatars/goggins.jpg',
    welcome: '“STAY HARD STAY HARD STAY HARD STAY HARD STAY HARD STAY HARD”',
    bbCombo: [
      '“STAY HARD! Combo in fiamme, non mollare!”',
      '“DISTRUGGI QUEI FUCKING BLOCCHI! AVANTI!”',
      '“CHI PORTA I BLOCCHI?! TU! CONTINUA!”'
    ],
    bbUrgent: [
      '“ULTIMA MOSSA! NON PERDERE LA COMBO ADESSO!”',
      '“1 MOSSA RIMASTA! CHIUDI QUELLA CAZZO DI RIGA ORA!”'
    ],
    gameQuotes: {
      flappy: ['VOLA CAZZO, CONTINUA A VOLARE', 'UNA VOLTA ERI CICCIONE, ORA VOLA.'],
      g2048: ['2048 SONO I CAZZO DI KM CHE FACCIO GIORNALMENTE', '2048 SONO I MIEI PASSI APPENA SVEGLIO'],
      f1: ['VELOCE? QUESTO ERA VELOCE? LOCK THE FUCK IN', 'PUOI FARE DI MEGLIO DAI CAZZO'],
      stack: ['COSTRUISCI, ANCORA, ANCORA CAZZO!', 'DAI, DAI, DAi, DAI'],
      wordle: ['PAROLE? POCHE PAROLE!, CORRI CAZZO', 'DAVIDE? DAVIDE GAY! ORA INDOVINA LA PAROLA!'],
      simon: ['COLORI DEL CAZZO, OGNI ERRORE 10k PASSI', 'OU, DATTI UNA SVEGLIATA CAZZO']
    },
    streakQuotes: [
      '“FUOCO ACCESO! UN ALTRO GIORNO DI DISCIPLINA! STAY HARD!”',
      '“CHI MANTIENE ACCESA LA FIAMMA?! TU! ZERO SCUSE, CI VEDIAMO DOMANI!”',
      '“LA COSTANZA BATTE TUTTO! QUESTA SERIE NON SI SPEGNE MAI!”'
    ],
    quotes: [
      '“STAY HARD! STAI ANCORA FERMO NELLA HOME?! APRI UN GIOCO ADESSO!”',
      '“WHO’S GONNA CARRY THE BOATS?! DI CERTO NON UNO CON QUEL RECORD SU FLAPPY!”',
      '“2048 SONO I KM CHE FACCIO PRIMA DI COLAZIONE! LOCK IN!”',
      '“OGNI SCONFITTA NEI DUELLI SONO 10K PASSI! ZERO SCUSE!”',
      '“PENSI DI AVERE RIFLESSI VELOCI? FAMMI VEDERE SOTTO I 200MS SU F1!”',
      '“SMETTI DI GUARDARE LA CLASSIFICA DA SOTTO E PRENDITI IL #1!”',
      '“COSTRUISCI QUELLA TORRE FINCHÉ NON CROLLA IL TELEFONO! STAY HARD!”',
      '“POCHE PAROLE, PIÙ RECORD! SVECCHIATI E GIOCA!”'
    ]
  },
  bianca: {
    id: 'bianca',
    name: 'Bianca',
    tagline: 'Meow, meow, meow.',
    img: './images/avatars/bianca.jpg',
    welcome: '“Meow, Meow, Meow, Meow”',
    bbCombo: [
      '“Prr... Meow, Meow!”',
      '“Prr....”',
      '“:3”'
    ],
    bbUrgent: [
      '“MEOW! MEOW MEOW!”',
      '“:c”'
    ],
    gameQuotes: {
      flappy: ['meow'],
      g2048: ['meow'],
      f1: ['meow'],
      stack: ['meow'],
      wordle: ['meow'],
      simon: ['meow']
    },
    streakQuotes: [
      '“MEOOOOWWW, MEOOWWW”',
      '“MEOW MEOW MEOW MEOW MEOW MEOOW”',
      '“Torna domani. Provaci a non farlo. Meow.”'
    ],
    quotes: [
      '“Meow.”',
      '“Prr... meow meow.”',
      '“:3”',
      '“Meow meow. Gioca. Adesso.”',
      '“:c”',
      '“Prr... :3”',
      '“MEOW.”',
      '“Meow... (ti sto giudicando).”'
    ]
  },
  dexter: {
    id: 'dexter',
    name: 'Dexter',
    tagline: 'Tonight’s the night.',
    img: './images/avatars/dexter.png',
    welcome: '“Tonight’s the night. E non per fare un buon punteggio, a giudicare da come giochi.”',
    bbCombo: [
      '“Pulito. Neanche una traccia sulla griglia.”',
      '“Il mio Passeggero Oscuro approva questa combo.”',
      '“Chirurgico. Metto questo record sul vetrino.”'
    ],
    bbUrgent: [
      '“1 mossa rimasta. Il Codice di Harry dice di non fare cazzate adesso.”',
      '“Ultima mossa. Se sbagli finisci nel sacco nero.”'
    ],
    gameQuotes: {
      flappy: [
        '“Vola dritto o finisci sul tavolo, scegli tu.”',
        '“Surprise! Un altro tubo in faccia.”'
      ],
      g2048: [
        '“Metodico, freddo, e comunque bloccato a 256.”',
        '“Analisi forense: questa partita è morta.”'
      ],
      f1: [
        '“Riflessi da cadavere, letteralmente.”',
        '“Troppo lento. Doakes ti avrebbe già beccato.”'
      ],
      stack: [
        '“Almeno la mia pila di vetrini sta dritta.”',
        '“Taglio pulito. Peccato il resto della torre.”'
      ],
      wordle: [
        '“Indovini le parole come Miami Metro risolve i casi.”',
        '“Ci vogliono 6 tentativi per capire che non sai l’italiano.”'
      ],
      simon: [
        '“Segui i colori. Non è difficile quanto nascondere prove.”',
        '“Memoria corta. Il Codice di Harry piange.”'
      ]
    },
    streakQuotes: [
      '“Tonight’s the night... e anche domani, se non vuoi sparire dalla classifica.”',
      '“Fiamma accesa, zero prove lasciate in giro. Ottimo lavoro.”',
      '“Il Passeggero Oscuro è soddisfatto. Torna domani.”'
    ],
    quotes: [
      '“Tonight’s the night. Apri un gioco prima che mi annoi.”',
      '“Il mio Passeggero Oscuro ha visto la tua classifica e vuole cambiare account.”',
      '“Miami Metro ha più probabilità di risolvere un caso che tu di battere il #1.”',
      '“Regola numero 1 del Codice di Harry: non perdere i Duelli 1v1.”',
      '“Colleziono vetrini... e i tuoi punteggi imbarazzanti su Flappy Avatar.”',
      '“Sorridi, fingi di essere normale e clicca Block Blast.”',
      '“Surprise! Sei ancora sotto in classifica.”',
      '“Tutto calcolato, tutto pulito. Tranne la tua mira su Stack Tower.”'
    ]
  },
  fogiscoming: {
    id: 'fogiscoming',
    name: 'FOGISCOMING',
    tagline: 'THE FOGISCOMING',
    img: './images/avatars/FOGISCOMING.jpg',
    welcome: '“THE FOGISCOMING”',
    bbCombo: [
      '“THE FOGISCOMING”',
      '“THEFOGISCOMING THEFOGISCOMING”'
    ],
    bbUrgent: [
      '“THEFOGISCOMING THEFOGISCOMING”',
      '“THE FOGISCOMING”'
    ],
    gameQuotes: {
      flappy: ['THE FOGISCOMING', 'THEFOGISCOMING THEFOGISCOMING'],
      g2048: ['THE FOGISCOMING', 'THEFOGISCOMING THEFOGISCOMING'],
      f1: ['THE FOGISCOMING', 'THEFOGISCOMING THEFOGISCOMING'],
      stack: ['THE FOGISCOMING', 'THEFOGISCOMING THEFOGISCOMING'],
      wordle: ['THE FOGISCOMING', 'THEFOGISCOMING THEFOGISCOMING'],
      simon: ['THE FOGISCOMING', 'THEFOGISCOMING THEFOGISCOMING']
    },
    streakQuotes: [
      '“THE FOGISCOMING”',
      '“THEFOGISCOMING THEFOGISCOMING”',
      '“THE FOGISCOMING”'
    ],
    quotes: [
      '“THE FOGISCOMING”',
      '“THEFOGISCOMING THEFOGISCOMING”',
      '“THE FOGISCOMING”'
    ]
  },
  hypergamy: {
    id: 'hypergamy',
    name: 'Hypergamy',
    tagline: 'Hyper :( Gamy',
    img: './images/avatars/Hypergamy.jpg',
    welcome: '“Hyper :( Gamy”',
    bbCombo: ['“Hyper :( Gamy”'],
    bbUrgent: ['“Hyper :( Gamy”'],
    gameQuotes: {
      flappy: ['Hyper :( Gamy'],
      g2048: ['Hyper :( Gamy'],
      f1: ['Hyper :( Gamy'],
      stack: ['Hyper :( Gamy'],
      wordle: ['Hyper :( Gamy'],
      simon: ['Hyper :( Gamy']
    },
    streakQuotes: [
      '“Hyper :( Gamy”',
      '“Hyper :( Gamy”',
      '“Hyper :( Gamy”'
    ],
    quotes: ['“Hyper :( Gamy”']
  },
  magnus: {
    id: 'magnus',
    name: 'Magnus Carlsen',
    tagline: '2800 Elo · Tu 120',
    img: './images/avatars/Magnus.jpg',
    welcome: '“Io ho 2800 di Elo, tu fatichi a cliccare un bottone. Proviamoci lo stesso.”',
    bbCombo: [
      '“Mossa brillante (!!). Miracolo.”',
      '“Non male, sembri quasi un 400 Elo adesso.”',
      '“Teoria pulita. Continua prima di fare un blunder.”'
    ],
    bbUrgent: [
      '“1 mossa rimasta. Stai per fare il blunder della vita (??).”',
      '“Zugzwang. Ultima mossa o perdi la combo.”'
    ],
    gameQuotes: {
      flappy: ['“Blunder (??) in arrivo sul prossimo tubo.”', '“Io ci gioco bendato e faccio comunque il doppio.”'],
      g2048: ['“Ho già calcolato 14 mosse avanti. Tu manco una.”', '“Posizione completamente persa, abbandona.”'],
      f1: ['“Più lento di un bullet con 1 secondo rimasto.”', '“Riflessi da premove sbagliato.”'],
      stack: ['“Questa torre ha meno struttura della mia difesa siciliana.”', '“Inaccuratezza (?!), allineala meglio.”'],
      wordle: ['“Indovino la parola in 2 mosse. Tu in 7.”', '“Che apertura schifosa questa parola.”'],
      simon: ['“Ricordo 10.000 partite a memoria e tu sbagli 4 lucine.”', '“Memoria da 200 Elo.”']
    },
    streakQuotes: [
      '“Scacco matto alla pigrizia. Serie salva.”',
      '“Vittoria facile anche mezzo addormentato. A domani.”',
      '“Costanza da campione del mondo. Più o meno.”'
    ],
    quotes: [
      '“Arrivo in ritardo di 2 minuti e vinco comunque i Duelli.”',
      '“Ho visto il tuo punteggio. Eval bar: -99.9.”',
      '“Un altro blunder (??) e ti tolgo il diritto di giocare a 2048.”',
      '“La mia memoria tiene 10.000 posizioni, la tua crolla al livello 3 di Simon.”',
      '“Niente scuse, apri un gioco e prova almeno a sembrare un 600 Elo.”',
      '“Se perdi ancora un 1v1 mi dimetto io dal tuo profilo.”'
    ]
  },
  patrickstella: {
    id: 'patrickstella',
    name: 'Patrick Stella',
    tagline: 'La maionese è uno strumento?',
    img: './images/avatars/Patrick.jpg',
    welcome: '“Pronto? No, sono Patrick. Che cos’è questo coso luminoso?”',
    bbCombo: [
      '“UOOOOOH! I QUADRATINI SONO SPARITI!”',
      '“La maionese è una combo?”',
      '“Eheheh... guarda quanti colori, Spongebob!”'
    ],
    bbUrgent: [
      '“Ehhh... 1 mossa? Quanto fa 1?”',
      '“SPONGEBOB AIUTO STA LAMPEGGIANDO TUTTO!”'
    ],
    gameQuotes: {
      flappy: ['“Guarda! Sto volando senza sbavare! ...forse.”', '“Perché quei tubi verdi mi vengono addosso?!”'],
      g2048: ['“2 + 2 fa... patata!”', '“Troppi numeri, mi si è fuso l’unico neurone.”'],
      f1: ['“Quando devo cliccare? Ora? Ah era 5 minuti fa.”', '“Riflessi? Io vivo sotto un sasso.”'],
      stack: ['“Sembra un Krabby Patty gigante! Posso mangiarlo?”', '“Ops, è caduto un pezzo. Era buono lo stesso.”'],
      wordle: ['“Prova con M-A-I-O-N-E-S-E... ah sono troppe lettere.”', '“Io so leggere solo le figure.”'],
      simon: ['“Verde! No, blu! No, quello che sa di fragola!”', '“Ho già dimenticato il primo colore.”']
    },
    streakQuotes: [
      '“FUOCO! CALDO! EHEHEH! CI VEDIAMO DOMANI!”',
      '“Ho acceso il fuoco sotto il mare, sono un genio.”',
      '“Spongebob guarda, non si è spento! Eheheh!”'
    ],
    quotes: [
      '“La maionese è un mini-gioco?”',
      '“Le macchinazioni interne della mia mente sono un enigma. (latte che cade)”',
      '“No, qui non è il Krusty Krab, sono Patrick.”',
      '“Ho provato a fare 2048 ma mi sono fermato a 4.”',
      '“Se vinci un Duello ti offro un Krabby Patty. Forse.”',
      '“Apri Flappy Avatar, mi piace quando sbatte.”'
    ]
  },
  gumball: {
    id: 'gumball',
    name: 'Gumball',
    tagline: 'Caos totale a Elmore',
    img: './images/avatars/gumball.jpg',
    welcome: '“Sì ok, invece di fare i compiti siamo qui. Scelta pessima ma ti rispetto.”',
    bbCombo: [
      '“OH! DARWIN GUARDA CHE COMBO ASSURDA!”',
      '“Anais direbbe che è fortuna. E avrebbe ragione.”',
      '“Bro sei letteralmente on fire (non chiamate mamma).”'
    ],
    bbUrgent: [
      '“1 MOSSA RIMASTA! PANICO TOTALE!”',
      '“Se perdi la combo diamo la colpa a Darwin!”'
    ],
    gameQuotes: {
      flappy: ['“Sto volando peggio di papà Richard che corre.”', '“Schiantati ancora una volta e chiamo Nicole.”'],
      g2048: ['“Matematica?! Io scappo, gioca tu.”', '“Se arrivi a 2048 ti faccio fare i miei compiti.”'],
      f1: ['“Più veloce di quando scappiamo da mamma incazzata!”', '“Riflessi da pesce rosso... senza offesa Darwin.”'],
      stack: ['“Sembra la nostra casa dopo che la distruggiamo ogni episodio.”', '“Stabile quanto i piani di mio padre.”'],
      wordle: ['“Parole italiane? Io a scuola dormo.”', '“Metti una parola a caso, con me funziona... mai.”'],
      simon: ['“Ho la soglia di attenzione di 2 secondi, buona fortuna.”', '“Qual era il colore? Boh, clicca a caso!”']
    },
    streakQuotes: [
      '“Fuoco acceso! Mamma non deve sapere che giochiamo con gli accendini.”',
      '“Serie salva! Festeggiamo non facendo niente tutto il giorno.”',
      '“Anche oggi sopravvissuti a Elmore. Ci si becca domani!”'
    ],
    quotes: [
      '“Darwin dice che dovremmo studiare. Io dico Block Blast.”',
      '“Il tuo punteggio in classifica è più tragico della vita di papà Richard.”',
      '“Se Nicole scopre quanto fai schifo a Flappy Avatar ti mette in punizione.”',
      '“Smetti di fissarmi e lancia un Duello 1v1 a qualcuno, dai.”',
      '“Ho zero neuroni attivi oggi, perfetto per fare 2048.”',
      '“Anais ha già battuto tutti i tuoi record. Con una mano sola.”'
    ]
  }
};

export const CHARACTER_LIST = Object.values(CHARACTERS);

export function getCharacter(id) {
  return CHARACTERS[id] || CHARACTERS.meowl;
}

export function getRandomQuote(charId, previousQuote = '') {
  const char = getCharacter(charId);
  const pool = char.quotes.filter((q) => q !== previousQuote);
  const list = pool.length ? pool : char.quotes;
  return list[Math.floor(Math.random() * list.length)];
}
