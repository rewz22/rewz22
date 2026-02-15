# Vinyl Vault

Web app (HTML/CSS/JavaScript) per gestire una collezione di vinili.

## Funzionalità

- Inserimento di nuovi vinili (titolo, artista, anno, genere, condizione)
- Ricerca in tempo reale per titolo/artista
- Filtri avanzati: genere, condizione, range anni, solo vinili con valore online
- Ordinamento risultati (anno, artista, titolo, valore, ordine di inserimento)
- Rimozione di un vinile
- Statistiche rapide sulla collezione + media valore dei risultati filtrati
- Persistenza locale tramite `localStorage`
- Recupero valore online in tempo reale tramite iTunes Search API

## Valore online in tempo reale (iTunes)

L'app prova a recuperare una stima del valore album da iTunes Search API:

1. Cerca album per artista + titolo
2. Se trova una corrispondenza, usa `collectionPrice` e `currency`
3. Salva il valore nella tua collezione locale con timestamp aggiornamento

> Nota: è una stima online basata su prezzo album digitale disponibile via iTunes API,
> non una quotazione ufficiale del mercato collezionistico dei vinili.

## Avvio locale

Apri `index.html` direttamente nel browser oppure avvia un server locale:

```bash
python3 -m http.server 4173
```

Poi visita `http://localhost:4173`.
