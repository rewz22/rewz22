const list = document.getElementById('vinyl-list');
const template = document.getElementById('vinyl-item-template');
const searchInput = document.getElementById('search');
const stats = document.getElementById('stats');
const refreshValuesButton = document.getElementById('refresh-values');
const valueStatus = document.getElementById('value-status');
const genreFilter = document.getElementById('genre-filter');
const conditionFilter = document.getElementById('condition-filter');
const yearFromInput = document.getElementById('year-from');
const yearToInput = document.getElementById('year-to');
const sortBy = document.getElementById('sort-by');
const valuedOnly = document.getElementById('valued-only');
const resetFiltersButton = document.getElementById('reset-filters');

const catalogSearchInput = document.getElementById('catalog-search');
const catalogResults = document.getElementById('catalog-results');
const catalogStatus = document.getElementById('catalog-status');
const selectedPreview = document.getElementById('selected-preview');
const selectedTitle = document.getElementById('selected-title');
const selectedArtist = document.getElementById('selected-artist');
const selectedYear = document.getElementById('selected-year');
const addSelectedButton = document.getElementById('add-selected');
const conditionSelect = document.getElementById('condition');

const STORAGE_KEY = 'vinyl-vault-collection';
const ITUNES_LOOKUP_URL = 'https://itunes.apple.com/search';
const MUSICBRAINZ_URL = 'https://musicbrainz.org/ws/2/release/';

let vinylCollection = loadVinyls();
let catalogResultsData = [];
let selectedCatalogRecord = null;
let catalogDebounce = null;

hydrateGenreFilter();
render();

catalogSearchInput.addEventListener('input', () => {
  const query = catalogSearchInput.value.trim();

  clearTimeout(catalogDebounce);

  if (query.length < 2) {
    catalogResults.innerHTML = '';
    setCatalogStatus('Scrivi almeno 2 caratteri per cercare nel database.', 'muted');
    return;
  }

  catalogDebounce = setTimeout(() => {
    fetchCatalogSuggestions(query);
  }, 350);
});

addSelectedButton.addEventListener('click', async () => {
  if (!selectedCatalogRecord) {
    return;
  }

  const vinyl = {
    id: getItemId(),
    title: selectedCatalogRecord.title,
    artist: selectedCatalogRecord.artist,
    year: selectedCatalogRecord.year,
    genre: selectedCatalogRecord.genre,
    condition: conditionSelect.value,
    marketValue: null,
    currency: null,
    valueLastUpdated: null,
    createdAt: Date.now(),
  };

  vinylCollection.unshift(vinyl);
  persistVinyls();
  hydrateGenreFilter();
  render();

  setCatalogStatus('Vinile aggiunto alla collezione.', 'success');

  await refreshVinylValue(vinyl.id, true);
  render();
});

searchInput.addEventListener('input', render);
genreFilter.addEventListener('change', render);
conditionFilter.addEventListener('change', render);
yearFromInput.addEventListener('input', render);
yearToInput.addEventListener('input', render);
sortBy.addEventListener('change', render);
valuedOnly.addEventListener('change', render);

resetFiltersButton.addEventListener('click', () => {
  genreFilter.value = '';
  conditionFilter.value = '';
  yearFromInput.value = '';
  yearToInput.value = '';
  sortBy.value = 'added-desc';
  valuedOnly.checked = false;
  searchInput.value = '';
  render();
});

refreshValuesButton.addEventListener('click', async () => {
  if (vinylCollection.length === 0) {
    setStatus('Nessun vinile da aggiornare.', 'muted');
    return;
  }

  refreshValuesButton.disabled = true;
  setStatus('Aggiornamento valori online in corso...', 'muted');

  let updated = 0;

  for (const vinyl of vinylCollection) {
    const changed = await refreshVinylValue(vinyl.id, true);
    if (changed) {
      updated += 1;
    }
    await sleep(300);
  }

  refreshValuesButton.disabled = false;
  setStatus(`Aggiornamento completato: ${updated}/${vinylCollection.length} valori trovati.`, 'success');
  render();
});

async function fetchCatalogSuggestions(query) {
  try {
    setCatalogStatus('Ricerca in corso...', 'muted');
    const params = new URLSearchParams({
      query,
      fmt: 'json',
      limit: '8',
    });

    const response = await fetch(`${MUSICBRAINZ_URL}?${params.toString()}`);

    if (!response.ok) {
      throw new Error('catalog error');
    }

    const data = await response.json();
    const releases = Array.isArray(data.releases) ? data.releases : [];

    catalogResultsData = releases.map((release) => {
      const artistCredit = Array.isArray(release['artist-credit']) ? release['artist-credit'] : [];
      const artist = artistCredit[0]?.name || 'Artista sconosciuto';
      const year = release.date ? release.date.slice(0, 4) : 'N/D';
      const firstTag = Array.isArray(release.tags) && release.tags[0]?.name ? release.tags[0].name : 'N/D';

      return {
        id: release.id,
        title: release.title || 'Titolo sconosciuto',
        artist,
        year,
        genre: firstTag,
      };
    });

    renderCatalogResults();
    setCatalogStatus(`Trovati ${catalogResultsData.length} risultati.`, 'success');
  } catch {
    catalogResultsData = [];
    renderCatalogResults();
    setCatalogStatus('Ricerca non disponibile ora (rete/API). Riprova tra poco.', 'error');
  }
}

function renderCatalogResults() {
  catalogResults.innerHTML = '';

  if (catalogResultsData.length === 0) {
    return;
  }

  catalogResultsData.forEach((record) => {
    const item = document.createElement('li');
    item.className = 'catalog-item';
    item.innerHTML = `<strong>${record.title}</strong><span>${record.artist} • ${record.year}</span>`;

    item.addEventListener('click', () => {
      selectedCatalogRecord = record;
      selectedPreview.hidden = false;
      selectedTitle.textContent = `Titolo: ${record.title}`;
      selectedArtist.textContent = `Artista: ${record.artist}`;
      selectedYear.textContent = `Anno: ${record.year} • Genere: ${record.genre}`;
    });

    catalogResults.append(item);
  });
}

function loadVinyls() {
  const rawData = localStorage.getItem(STORAGE_KEY);
  if (!rawData) {
    return [];
  }

  try {
    const data = JSON.parse(rawData);
    if (!Array.isArray(data)) {
      return [];
    }

    return data.map((vinyl, index) => ({
      ...vinyl,
      marketValue: typeof vinyl.marketValue === 'number' ? vinyl.marketValue : null,
      currency: typeof vinyl.currency === 'string' ? vinyl.currency : null,
      valueLastUpdated: vinyl.valueLastUpdated || null,
      createdAt: typeof vinyl.createdAt === 'number' ? vinyl.createdAt : Date.now() - index,
    }));
  } catch {
    return [];
  }
}

function persistVinyls() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(vinylCollection));
}

function hydrateGenreFilter() {
  const selected = genreFilter.value;
  const genres = [...new Set(vinylCollection.map((vinyl) => vinyl.genre.trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'it')
  );

  genreFilter.innerHTML = '<option value="">Tutti i generi</option>';
  genres.forEach((genre) => {
    const option = document.createElement('option');
    option.value = genre;
    option.textContent = genre;
    genreFilter.append(option);
  });

  if (genres.includes(selected)) {
    genreFilter.value = selected;
  }
}

function render() {
  const filtered = getFilteredAndSortedVinyls();
  list.innerHTML = '';

  if (filtered.length === 0) {
    list.innerHTML = '<li class="empty-state">Nessun vinile trovato con i filtri correnti.</li>';
  } else {
    filtered.forEach((vinyl) => {
      const item = template.content.firstElementChild.cloneNode(true);
      item.querySelector('h3').textContent = vinyl.title;
      item.querySelector('.artist').textContent = vinyl.artist;
      item.querySelector('.details').textContent = `${vinyl.year} • ${vinyl.genre} • ${vinyl.condition}`;
      item.querySelector('.value').textContent = formatValueText(vinyl);

      item.querySelector('.refresh-btn').addEventListener('click', async () => {
        const updated = await refreshVinylValue(vinyl.id, false);
        if (!updated) {
          setStatus(`Valore non trovato per ${vinyl.artist} - ${vinyl.title}.`, 'muted');
        }
        render();
      });

      item.querySelector('.delete-btn').addEventListener('click', () => {
        vinylCollection = vinylCollection.filter((entry) => entry.id !== vinyl.id);
        persistVinyls();
        hydrateGenreFilter();
        render();
      });

      list.append(item);
    });
  }

  updateStats(filtered);
}

function getFilteredAndSortedVinyls() {
  const normalizedQuery = searchInput.value.toLowerCase().trim();
  const yearFrom = Number(yearFromInput.value) || null;
  const yearTo = Number(yearToInput.value) || null;

  const filtered = vinylCollection.filter((vinyl) => {
    const vinylYear = Number(vinyl.year) || 0;
    const matchesText = !normalizedQuery || vinyl.title.toLowerCase().includes(normalizedQuery) || vinyl.artist.toLowerCase().includes(normalizedQuery);
    const matchesGenre = !genreFilter.value || vinyl.genre === genreFilter.value;
    const matchesCondition = !conditionFilter.value || vinyl.condition === conditionFilter.value;
    const matchesYearFrom = !yearFrom || vinylYear >= yearFrom;
    const matchesYearTo = !yearTo || vinylYear <= yearTo;
    const matchesValued = !valuedOnly.checked || typeof vinyl.marketValue === 'number';
    return matchesText && matchesGenre && matchesCondition && matchesYearFrom && matchesYearTo && matchesValued;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy.value === 'year-desc') return Number(b.year) - Number(a.year);
    if (sortBy.value === 'year-asc') return Number(a.year) - Number(b.year);
    if (sortBy.value === 'artist-asc') return a.artist.localeCompare(b.artist, 'it');
    if (sortBy.value === 'title-asc') return a.title.localeCompare(b.title, 'it');
    if (sortBy.value === 'value-desc') return (b.marketValue || -1) - (a.marketValue || -1);
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  return sorted;
}

function updateStats(filtered) {
  const total = vinylCollection.length;
  const uniqueArtists = new Set(vinylCollection.map((vinyl) => vinyl.artist.toLowerCase())).size;
  const valued = vinylCollection.filter((vinyl) => typeof vinyl.marketValue === 'number').length;
  const filteredValued = filtered.filter((vinyl) => typeof vinyl.marketValue === 'number');
  const avgValue = filteredValued.length === 0 ? null : filteredValued.reduce((sum, vinyl) => sum + vinyl.marketValue, 0) / filteredValued.length;
  const avgText =
    avgValue === null
      ? 'n/d'
      : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(avgValue);

  stats.textContent =
    `Totale vinili: ${total} • Artisti unici: ${uniqueArtists} • Con valore online: ${valued} • ` +
    `Risultati filtro: ${filtered.length} • Valore medio risultati: ${avgText}`;
}

async function refreshVinylValue(vinylId, silentMode) {
  const vinyl = vinylCollection.find((entry) => entry.id === vinylId);
  if (!vinyl) {
    return false;
  }

  try {
    const marketInfo = await fetchItunesValue(vinyl);
    if (!marketInfo || typeof marketInfo.price !== 'number') {
      return false;
    }

    vinyl.marketValue = marketInfo.price;
    vinyl.currency = marketInfo.currency || 'USD';
    vinyl.valueLastUpdated = new Date().toISOString();
    persistVinyls();

    if (!silentMode) {
      setStatus(`Valore aggiornato per ${vinyl.artist} - ${vinyl.title}.`, 'success');
    }

    return true;
  } catch {
    if (!silentMode) {
      setStatus('Impossibile recuperare valore online. Controlla rete/API.', 'error');
    }
    return false;
  }
}

async function fetchItunesValue(vinyl) {
  const query = new URLSearchParams({ term: `${vinyl.artist} ${vinyl.title}`, entity: 'album', limit: '5' });
  const response = await fetch(`${ITUNES_LOOKUP_URL}?${query.toString()}`);
  if (!response.ok) {
    return null;
  }

  const data = await response.json();
  if (!Array.isArray(data.results) || data.results.length === 0) {
    return null;
  }

  const matched = data.results.find((result) => {
    const artistMatch = (result.artistName || '').toLowerCase().includes(vinyl.artist.toLowerCase());
    const titleMatch = (result.collectionName || '').toLowerCase().includes(vinyl.title.toLowerCase());
    return artistMatch && titleMatch;
  });

  const best = matched || data.results[0];
  if (typeof best.collectionPrice !== 'number') {
    return null;
  }

  return { price: best.collectionPrice, currency: best.currency || 'USD' };
}

function formatValueText(vinyl) {
  if (typeof vinyl.marketValue !== 'number') {
    return 'Valore online: non disponibile';
  }

  const currency = vinyl.currency || 'USD';
  const formattedValue = new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(vinyl.marketValue);
  const date = vinyl.valueLastUpdated ? new Date(vinyl.valueLastUpdated).toLocaleDateString('it-IT') : 'n/d';
  return `Valore online (iTunes): ${formattedValue} • Agg. ${date}`;
}

function setStatus(message, kind) {
  valueStatus.textContent = message;
  if (kind === 'error') {
    valueStatus.style.color = '#ffb0c2';
  } else if (kind === 'success') {
    valueStatus.style.color = '#93ffd8';
  } else {
    valueStatus.style.color = '';
  }
}

function setCatalogStatus(message, kind) {
  catalogStatus.textContent = message;
  if (kind === 'error') {
    catalogStatus.style.color = '#ffb0c2';
  } else if (kind === 'success') {
    catalogStatus.style.color = '#93ffd8';
  } else {
    catalogStatus.style.color = '';
  }
}

function getItemId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
