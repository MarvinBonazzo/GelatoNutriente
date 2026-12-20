# Da dove prendere i valori nutrizionali

Verifica fatta il **20 dicembre 2026**. Nessun dato è stato scaricato o importato: il catalogo conserva i suoi 249 alimenti con valori indicativi.

## Esito

| Fonte | Si può mettere nel repository pubblico? | Perché |
|---|---|---|
| **CREA**, Tabelle di composizione degli alimenti (aggiornamento 2019) | **Non ancora**: prima serve una conferma scritta | Nelle quattro pagine lette non c’è una licenza formale. Il sito chiede di citare la fonte e di rispettare la proprietà intellettuale; non chiarisce se si possa ripubblicare un’ampia parte delle tabelle |
| **USDA FoodData Central** | **Sì** | Pubblico dominio, CC0 1.0. Viene chiesta la citazione della fonte |
| **Etichetta del prodotto** | Non serve: il valore resta nell’archivio locale | Lo inserisce il professionista in “Alimenti”, con fonte e data |

Queste sono letture delle condizioni pubblicate, non un parere legale.

Pagine consultate: CREA [prefazione](https://www.alimentinutrizione.it/tabelle-di-composizione-degli-alimenti), [introduzione](https://www.alimentinutrizione.it/introduzione), [presentazione dei dati](https://www.alimentinutrizione.it/presentazione-dati), [portale](https://www.alimentinutrizione.it/il-portale); USDA [guida e licenza](https://fdc.nal.usda.gov/api-guide), [domande frequenti](https://fdc.nal.usda.gov/faq), [file scaricabili](https://fdc.nal.usda.gov/download-datasets).

## Perché non si possono mescolare le due banche dati

Con la stessa parola “carboidrati” indicano cose diverse:

- **CREA** riporta i carboidrati disponibili: amido e zuccheri, espressi come monosaccaridi. La fibra è una voce a parte.
- **USDA** li calcola per differenza: 100 meno acqua, proteine, grassi, ceneri e alcol. La fibra non è fra le voci sottratte, quindi con ogni probabilità è compresa (è una deduzione: la pagina letta non lo dichiara).

Per un alimento ricco di fibra, come i legumi secchi, i due numeri possono differire di molto. Cambiano anche i fattori usati per l’energia. Un’importazione deve quindi prendere **tutti** i valori di un alimento dalla stessa fonte e non completare una riga con numeri dell’altra.

## Alternative, in ordine consigliato

1. **Chiedere conferma al CREA** Centro Alimenti e Nutrizione. È la fonte più adatta agli alimenti italiani. Domanda da inviare: *“È consentito includere i valori delle Tabelle di composizione degli alimenti in un’applicazione gratuita il cui codice è pubblico, citando la fonte e l’aggiornamento 2019? Con quale formula di citazione?”*
2. **Importare un file CSV nel solo browser** (da sviluppare). Il professionista carica un file che ha il diritto di usare; l’app mostra l’anteprima, chiede conferma e salva nell’archivio locale. Nulla finisce nel repository.
3. **Usare USDA** per gli alimenti semplici (cereali, legumi, frutta, verdura). Richiede di abbinare ogni alimento a mano e di farlo controllare al nutrizionista: specie, taglio e preparazione americani non coincidono sempre con quelli italiani.
4. **Inserire i valori dall’etichetta**: si può fare già oggi, da “Alimenti → Modifica”.

## Cosa resta bloccato finché i valori mancano

Nel catalogo iniziale fibre, zuccheri, saturi e sodio non sono presenti: l’app li mostra come “non noto”, mai come zero. Il generatore userà fibre e grassi saturi solo quando il valore è presente in tutti gli alimenti utilizzabili.
