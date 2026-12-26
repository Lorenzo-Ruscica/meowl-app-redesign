# Meowl — Space Glass Redesign

Duplicato locale e redesign completo dell'interfaccia di **Meowl** in stile **Space Glass**:

- **Design System Space Glass**: sfondo spazio `#060816` con campo stellare sottile, pannelli in vetro traslucido, angoli arrotondati concentrici, tipografia **Nunito + Rubik** e pulsanti sobri differenziati dai bordi.
- **Accenti dinamici & temi sobri**: 8 accenti cromatici ad alta leggibilità, modalità **Liquid Glass** leggera, temi **Natale** e **Capodanno** ridisegnati in chiave minimale.
- **Home Bento widescreen**: topbar unificata sticky con navigazione integrata su desktop, colonna sinistra sticky (Profilo, Preferito spotlight, Recenti) e griglia giochi multi-colonna con anteprima info in hover senza compenetrazioni.
- **Game Arena simmetrica a 3 colonne**: area di gioco centrata, pannello sinistro con record e controlli (*Come si gioca*), cambio gioco rapido in 1 clic a destra e pulsante *Ricomincia* in barra superiore.

## Avvio locale

```bash
node server.mjs
```

Oppure avvia `start.bat` su Windows e apri **http://localhost:3000**.

> Di default `config.js` è configurato in **Modalità Demo locale** (nessun backend esterno richiesto). Per collegare un progetto Supabase, imposta `SUPABASE_URL` e `SUPABASE_ANON_KEY` in `config.js`.
