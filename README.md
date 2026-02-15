# Vinyl Vault

Web app (HTML/CSS/JavaScript) per gestire una collezione di vinili.

## Funzionalità

- Inserimento vinili tramite **database open source MusicBrainz** (motore di ricerca con suggerimenti)
- Selezione rapida del risultato e aggiunta alla collezione con condizione personalizzabile
- Ricerca in tempo reale per titolo/artista nella tua collezione
- Filtri avanzati: genere, condizione, range anni, solo vinili con valore online
- Ordinamento risultati (anno, artista, titolo, valore, ordine di inserimento)
- Rimozione di un vinile
- Statistiche rapide sulla collezione + media valore dei risultati filtrati
- Persistenza locale tramite `localStorage`
- Recupero valore online in tempo reale tramite iTunes Search API

## Database open source per ricerca vinili

La colonna sinistra usa **MusicBrainz** (open data music database):

1. Scrivi almeno 2 caratteri nella ricerca
2. L'app mostra suggerimenti in tempo reale
3. Clicca il vinile desiderato e poi “Aggiungi alla collezione”

## Valore online in tempo reale (iTunes)

L'app prova a recuperare una stima del valore album da iTunes Search API:

1. Cerca album per artista + titolo
2. Se trova una corrispondenza, usa `collectionPrice` e `currency`
3. Salva il valore nella tua collezione locale con timestamp aggiornamento

> Nota: il valore iTunes è una stima online basata su prezzo album digitale,
> non una quotazione ufficiale del mercato collezionistico dei vinili.

## Avvio locale

Apri `index.html` direttamente nel browser oppure avvia un server locale:

```bash
python3 -m http.server 4173
```

Poi visita `http://localhost:4173`.
