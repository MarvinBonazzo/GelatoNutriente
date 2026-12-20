# Verifica di GelatoNutriente v0.7

Data dell’ultimo controllo: 11 settembre 2026. Ambiente locale: macOS, Node.js 26.3.0, npm 11.16.0. Il workflow GitHub usa Node.js 24; non è stato eseguito sul runner remoto durante questa modifica.

## Controlli eseguiti

| Controllo | Risultato |
| --- | --- |
| `npm run check` | Passato: TypeScript strict, test e build statica |
| `npm test` | 96 test passati in 6 file |
| Build | `dist/` generata; avviso non bloccante sul bundle principale di circa 611 kB (183 kB gzip). Grafici e PDF sono caricati su richiesta |
| Asset nella sottocartella Pages | HTML e 12 percorsi di asset letti interamente con HTTP 200 sotto `/GelatoNutriente/`; nessun asset HTML con percorso assoluto dalla radice |
| Server di sviluppo | Riavviato su `http://127.0.0.1:5173/`, HTTP 200; interfaccia controllata nel browser senza errori console |
| `npm audit --omit=dev` | Nessuna vulnerabilità segnalata al momento del controllo |
| `git diff --check` | Passato |
| PDF classico | Fixture sintetica: 7 pagine, tutti i giorni e l’alternativa ingrediente presenti |
| PDF compatto | Stessa fixture: 4 pagine, più giorni per foglio |
| Questionario PDF | 2 pagine, 14 aree di anamnesi con campi vuoti per compilazione su carta |
| Verifica documenti | Render Poppler e ispezione visiva delle pagine; controllo dei limiti pagina tramite pdfplumber |

## Copertura dei test

- Nutrienti per 100 g, snapshot, varianti indipendenti e ID univoci; catalogo di 249 alimenti e migrazione seed non distruttiva.
- Percentuali energetiche 4/4/9; cinque profili macro modificabili; ottimizzazione delle porzioni verso kcal e macro entro tolleranza; confronto fra 9 metodi energetici, PAL, strategie obiettivo percentuale/scarto fisso/ritmo settimanale/nessuna variazione, correzione professionale e override manuale.
- Validazione di date, sette giorni, porzioni, assegnazioni e riferimenti al paziente.
- Generazione di bozze fisse e multiple con energia definita, rispetto delle esclusioni, errore senza modifica dell’originale se manca un gruppo necessario.
- Aggregazione della spesa per data, settimane ripetute, alternative di giornata e sostituzioni di ingredienti senza doppio conteggio.
- Persistenza delle scelte e delle spunte, rigenerazione, scritture concorrenti e rifiuto di revisioni obsolete.
- Formule di riferimento, limiti di applicazione, misure vuote/negative/non finite/future, filtri storici inclusivi e anni bisestili.
- Calendario: istanti UTC nel cambio dell’ora, durata e fuso validi, allarmi, intervallo di avviso, esclusione delle note private, escaping e folding UTF-8.
- Schede farmaci: riconoscimento esatto e principio attivo non coperto.
- Cifratura e decifratura, password errata, contenuto alterato e compatibilità con JSON non cifrato.
- Condivisione senza identificatori del paziente e importazione con nuovi ID e snapshot, incluse le alternative.
- Ripristino completo, rifiuto dei backup malformati/incoerenti, rollback dopo un errore simulato a tabelle già svuotate.
- Importazione atomica: nessun alimento o piano residuo se l’assegnazione fallisce; conservazione della visibilità dei piani precedenti.
- Migrazione di un database Dexie v1 alla v2 senza perdere pazienti e piani assegnati.
- Esportazione dei tre formati PDF con paginazione verificata.

I test del repository usano `fake-indexeddb`: non misurano le quote o i permessi dei browser reali. Tutti i profili dei test e dei PDF sono sintetici. I PDF di controllo sono in `artifacts/pdf-qa/`, escluso da Git; si rigenerano con `GENERATE_PDF_FIXTURES=1 npm test`.

## Limiti del collaudo

- Nessuna sessione completa di interazione o test end-to-end in Chrome/Firefox/Safari/iPad/smartphone è stata eseguita. Il collegamento “Spazio personale” è stato corretto nel componente della navigazione e punta alla route `/impostazioni`.
- L’importazione del file ICS e il comportamento dell’allarme nei calendari Apple/Google/Outlook non sono stati provati. Dipendono anche da impostazioni e permessi del calendario.
- I PDF verificati coprono una settimana fissa con un’alternativa ingrediente e un questionario vuoto; logo personalizzato, questionari molto lunghi e combinazioni estreme richiedono ulteriori prove.
- Il test Pages usa un server HTTP statico locale; non esegue JavaScript e non prova il deploy sul dominio GitHub.
- I test delle formule e dei template non costituiscono validazione clinica. Il catalogo farmaci contiene tre riferimenti informativi e il dataset alimenti è dimostrativo.

Le modifiche sono disponibili nella cartella locale. Nessun commit, push o deploy è stato eseguito per la versione 0.7.

## Estensione prima visita e BMI (9 settembre 2026)

- `npm run check` passato dopo l’aggiunta del pannello antropometrico.
- 16 nuovi casi coprono BMI e soglie esatte senza arrotondamenti anticipati, selezione dell’ultimo peso, variazioni in kg e percentuale, persistenza della prima visita, altezza storica, esclusione di misure estranee, visite senza peso, rapporti vita/altezza e sospensione dei riferimenti nei contesti non applicabili.
- Verificata conservazione di prima visita e altezza della misura alla riapertura e al ripristino del backup, con rifiuto di dati iniziali invalidi.
- Avvio senza hash o con hash radice normalizzato a `#/piani` nel bootstrap; le altre route esplicite vengono preservate. Le interazioni dei nuovi form nel browser non sono state collaudate in questa sessione.

## Fase 2, intervento 1: anteprima e avvisi del generatore (20 dicembre 2026)

- `npm run check` passato: 107 test in 7 file (97 in 6 file prima dell’intervento). Bundle principale 617 kB (prima 614 kB).
- Corretto il paziente usato da “Anteprima paziente”: prima venivano mostrati gli obiettivi del paziente selezionato altrove o del primo dell’elenco, ora soltanto quelli del paziente del piano.
- Aggiunto il controllo di ogni giorno e variante dopo la generazione. I nuovi test usano il catalogo completo di 249 alimenti.
- Rimisurate 20 settimane di prova: 16 generate e 4 rifiutate con un errore esplicito, come prima; alimenti e grammi identici. Nelle 16 generate sono segnalati 14 menu su 119, in 4 settimane; prima nessuno.
- Provato nel browser con due pazienti sintetici: anteprima con paziente, anteprima senza paziente, generazione riuscita e generazione con avvisi. Nessun errore in console.
- Limite: gli avvisi compaiono al termine della generazione e non si aggiornano con le modifiche successive; l’editor continua a mostrare lo scarto del giorno aperto.

## Fase 2, intervento 2: catalogo (20 dicembre 2026)

- `npm run check` passato: 118 test in 10 file (prima 107 in 7). Bundle principale 636 kB (prima 617 kB), da ridurre nell’intervento dedicato.
- Classificati tutti i 249 alimenti per tipo, allergeni, data e stato: 0 prima, 249 dopo. Nessun valore nutrizionale modificato. Tutti restano “indicativi”.
- Provata la migrazione da un database v2 con un alimento predefinito modificato, uno personale, un piano e un paziente: nessuna perdita. Provati backup vecchi e nuovi.
- Provati nel browser inserimento, rifiuto di “verificato” senza data, modifica e visualizzazione nel catalogo.
- La classificazione per tipo e allergeni è redazionale: va controllata dal professionista, soprattutto per i prodotti confezionati.

## Fase 2, intervento 3: generatore (20 dicembre 2026)

- `npm run check` passato: 148 test in 12 file (prima 118 in 10). Bundle principale 647 kB (prima 636 kB), da ridurre nell’intervento dedicato.
- Con l’approvazione del professionista sono stati aggiornati i dati di partenza di due test dell’intervento 1: davano per scontato che il vecchio generatore non raggiungesse l’obiettivo. Le verifiche sugli avvisi sono rimaste uguali.

| Le stesse 20 settimane di prova | Prima | Dopo |
|---|---|---|
| Settimane generate | 16 | 20 |
| Menu lontani da kcal o macro | 14 su 119 | 0 su 147 |
| Porzioni sotto la metà o oltre il doppio della standard | 27% | 0% |
| Pesce · legumi · carne rossa, pasti a settimana senza esclusioni | 6–7 · 0–4 · 2 | 4 · 3–6 · 0–1 |
| Alimenti del catalogo raggiungibili | 43 | almeno 183 |
| Tempo medio per settimana | 226 ms | 121 ms |

- Prova su 22 profili con 25 pazienti casuali ciascuno: 4.025 menu, nessun errore, nessuna cena ripetuta nel pranzo successivo, 49 menu segnalati. Di questi 48 sono nel profilo vegano con 30% di proteine a 2000 kcal, che il catalogo non sempre raggiunge con porzioni normali: l’app lo segnala.
- Provati nel browser con un paziente sintetico: modifica e salvataggio delle regole, generazione, avvisi, “Perché questo pasto” e sua scomparsa dopo una modifica, migrazione di un archivio dalla versione 3 alla 4.
- Limite: fibre e saturi non influenzano ancora i menu reali, perché il catalogo non ne contiene i valori. Il comportamento è provato solo con numeri sintetici.
- Limite: il generatore non valuta abbinamenti gastronomici, stagionalità, costo o micronutrienti.

## Fase 2, intervento 4: “Come è calcolato” e segnalazioni (20 dicembre 2026)

- `npm run check` passato: 170 test in 14 file (prima 148 in 12). Bundle principale 658 kB (prima 647 kB), da ridurre nell’intervento dedicato.
- Numeri con spiegazione completa di formula, valori, risultato e fonte: 5 (prima 0). Intervalli controllati: 6 (prima 1, e solo sul valore calcolato: un obiettivo scritto a mano sotto il dispendio a riposo non veniva segnalato).
- Le soglie e i fattori sono stati riletti alla fonte nella stessa data. Per Harris–Benedict e Schofield la pubblicazione originale non era leggibile: i coefficienti non sono stati cambiati e la spiegazione lo dichiara.
- Provati nel browser con un paziente sintetico: obiettivo manuale di 1300 kcal, avvisi nella finestra del generatore e nell’editor, spiegazione aperta sopra un’altra finestra e sua chiusura.
- Limite: il confronto delle proteine usa il peso attuale. Con un peso molto alto il valore per kg va interpretato dal professionista, e il messaggio lo ricorda.

## Fase 2, intervento 5: preferiti ed esclusi (20 dicembre 2026)

- `npm run check` passato: 175 test in 15 file (prima 170 in 14). Bundle principale 662 kB (prima 658 kB).
- Prima gli alimenti si sceglievano in due elenchi a selezione multipla: un clic senza Ctrl/Cmd cancellava tutte le scelte precedenti senza avviso. Ora ogni clic cambia un solo alimento e le scelte fatte restano visibili.
- Nuova esclusione in blocco per i 14 allergeni, carne e pesce. È sempre una scelta esplicita del professionista: il testo su allergie e patologie non viene letto. Con “latte”, per esempio, 27 alimenti vengono proposti e 51 sono segnalati come “da controllare sull’etichetta”.
- Provati nel browser: ricerca, aggiunta, esclusione in blocco e apertura di una spiegazione sopra la scheda del paziente senza perdere i dati.
- Limite: un alimento aggiunto al catalogo dopo un’esclusione in blocco non viene escluso da solo; l’app lo ricorda nel modulo.

## Fase 2, intervento 6: avvio più leggero (20 dicembre 2026)

- `npm run check` passato: 175 test in 15 file. Da ora comprende `npm run check:bundle`, che fallisce se il JavaScript iniziale supera 400 kB o se tornano file mai usati.

| JavaScript minificato | Prima | Dopo |
|---|---|---|
| Iniziale | 663 kB | 379 kB |
| Iniziale più la pagina dei piani | 663 kB | 429 kB |
| File pubblicati ma mai usati (html2canvas, canvg, DOMPurify) | 378 kB | 0 |

- Si caricano al primo uso: generatore, PDF, grafici, moduli, controllo dei file. Il catalogo iniziale (43 kB) si scarica solo al primo avvio, negli aggiornamenti dell’archivio e nei ripristini.
- Circa 315 kB dei 379 sono React, Dexie e il router: scendere molto sotto richiederebbe di sostituirli.
- Dopo 2,5 secondi le altre pagine vengono scaricate in sottofondo. PDF, grafici e generatore richiedono invece la connessione al primo uso. Se una parte non si carica compare un messaggio e il piano aperto resta in memoria.
- Provata in un browser reale la migrazione di un archivio creato nel formato della versione 0.7 (Dexie 2 → 4): alimento modificato, alimento personale e paziente conservati.
- Connessione assente, provata con la pagina già aperta: le altre sezioni si aprono, il piano si modifica e si salva; generatore, PDF e grafico mostrano un avviso se non erano mai stati usati. A freddo, senza rete, l’app non si apre.

## Fase 2, intervento 7: meno ricalcoli nell’editor (20 dicembre 2026)

- `npm run check` passato: 181 test in 17 file; JavaScript iniziale 380 kB.
- `reuseUnchanged` (dominio) conserva i pasti e i giorni non toccati da una modifica: pasti, schede dei giorni, riepilogo e catalogo si ricalcolano solo quando cambiano i loro dati.

Misura su un piano di 7 giorni con 2 varianti, 249 alimenti in catalogo e 100 modifiche per riga, stessa macchina e stesso browser:

| A ogni tasto | Numeri ricalcolati | Tempo mediano |
|---|---|---|
| Grammi di una porzione | 283 → 12 | 2,5 → 1,3 ms |
| Nome del piano | 283 → 0 | 2,2 → 0,8 ms |
| Note del piano | 283 → 0 | 2,2 → 0,8 ms |

- Sul computer di prova l’editor era già fluido (sotto i 16 ms di un fotogramma): il guadagno conta soprattutto su tablet e computer lenti, non misurati.
- Le stesse 23 azioni (porzioni, pasti, varianti, copia del giorno, alternativa, salvataggio) eseguite sulla versione precedente e sulla nuova danno a ogni passo testi, campi e totali identici. Piano salvato e riletto dopo il ricaricamento.

## Fase 2, verifica finale (20 dicembre 2026)

- `npm run check` passato: 181 test in 17 file (97 prima della fase 2); JavaScript iniziale 380 kB (614 kB prima della fase 2).
- Provati nel browser integrato dell’app desktop: generazione a 1.900 kcal (sette giorni fra 1.896 e 1.901 kcal), PDF della dieta, grafico del peso, salvataggio e rilettura.
- Fonti e licenze dei valori nutrizionali: [nutrition-sources.md](nutrition-sources.md).
- Non provati: Safari, Firefox, tablet e smartphone reali, un PDF con il logo dopo l’intervento 6, archivi con centinaia di pazienti.

## Sostituisci alimento (20 dicembre 2026)

- Test prima del codice: `substitutions.test.ts` copre parità di kcal e di macro, arrotondamento, esclusioni, quantità insolite, alimenti senza tipo o non più in catalogo, grammi mancanti, alternative e identificatori. 190 test in 18 file; JavaScript iniziale 381 kB.
- Esempio controllato a mano: 150 g di merluzzo (123 kcal, 27 g di proteine) → 100 g di orata a parità di kcal (121 kcal, −7 g di proteine, +3,75 g di grassi) oppure 135 g a parità di proteine (+40 kcal).
- Ordine delle proposte, scelto dall’app e non da una linea guida: prima le quantità abituali, poi gli alimenti che spostano meno energia fra i macronutrienti (4/4/9 kcal per grammo).
- Provato nel browser, anche alla larghezza di un telefono (375 px): totali, “Perché questo pasto” rimosso dopo la modifica, alternativa doppia tolta, salvataggio e rilettura, pulsante assente nella vista paziente.
- Corretto un difetto precedente: alla chiusura di ogni finestra il fuoco della tastiera torna al pulsante che l’aveva aperta. Verificato su sei finestre.
- Limiti: confronta solo energia e macronutrienti, su valori indicativi; gli alimenti “Non usare nel generatore” (per esempio l’albume) non compaiono fra le proposte degli altri tipi.

## Duplica, confronta, tastiera e leggibilità (20 dicembre 2026)

- `npm run check` passato: 208 test in 22 file; JavaScript iniziale 381 kB. Nessuna modifica alla struttura dei dati.
- **Duplica piano**: test su contenuti, identificatori nuovi, variante principale, storia di assegnazione azzerata, durata e cambio dell’ora legale. Nel browser: copia salvata accanto all’originale, che mantiene date e contenuto.
- **Confronta varianti**: stessi totali dell’editor; i pasti si abbinano per nome e l’ordine degli alimenti non conta come differenza.
- **Tastiera**: `Ctrl+S` non salva mentre una finestra è aperta; `Invio` con la ricerca vuota non aggiunge nulla; `Alt+freccia` resta al browser.
- **Contrasto** misurato su 6.822 testi in 9 pagine e 7 finestre, alla larghezza di un computer. La soglia è 4,5 (3 per i testi grandi), WCAG 2 livello AA:

| | Prima | Dopo |
|---|---|---|
| Testi sotto la soglia | 1.635 | 0 |
| Contrasto più basso | 2,69 | almeno 4,5 |

- `contrast.test.ts` blocca l’introduzione di colori di testo poco leggibili. Nessun pulsante, campo o collegamento è risultato senza nome per i lettori di schermo.
- Limiti: la misura è uno strumento scritto per questo progetto, non una certificazione di accessibilità. Non provati un lettore di schermo reale, i PDF e i colori del grafico.

## Ordine dei risultati di ricerca (20 dicembre 2026)

- Difetto trovato provando il sito pubblicato: con “pollo” l’`Invio` aggiungeva “Cipollotto”, primo in ordine alfabetico perché contiene le stesse lettere.
- Ora vengono prima i nomi che cominciano con il testo scritto, poi quelli in cui ogni parola scritta comincia una parola del nome, infine gli altri. A parità resta l’ordine alfabetico e nessun risultato viene tolto.
- L’ordine vale anche per la scelta degli alimenti preferiti ed esclusi. `npm run check` passato: 211 test in 23 file.
