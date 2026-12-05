(function () {
  'use strict';

  const U = AtlasUtils;

  const state = {
    metric: 'population',
    region: '',
    stats: null,
    selected: null, // ficha completa del país seleccionado
    neighbors: new Set(), // cca3 de los vecinos resaltados
    layers: new Map(), // cca3 -> capa de Leaflet
    marker: null,
  };

  const $ = (id) => document.getElementById(id);

  // ---------- Utilidades DOM (textContent para evitar inyección de HTML) ----------
  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'className') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
      else node.setAttribute(key, value);
    }
    for (const child of [].concat(children)) {
      if (child !== null && child !== undefined) {
        node.append(typeof child === 'string' ? document.createTextNode(child) : child);
      }
    }
    return node;
  }

  async function api(path) {
    const res = await fetch(`/api${path}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `Error ${res.status}`);
    return body;
  }

  function showError(container, err) {
    container.replaceChildren(el('p', { className: 'muted', text: `⚠️ ${err.message}` }));
  }

  // ---------- Mapa ----------
  const map = L.map('map', { worldCopyJump: true, minZoom: 2, zoomControl: true }).setView([20, 0], 2);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Fronteras: Natural Earth',
  }).addTo(map);

  let geoLayer = null;

  function featureStyle(feature) {
    const { cca3, region } = feature.properties;
    const inRegion = !state.region || region === state.region;
    const value = state.stats ? state.stats.values[cca3] : undefined;
    const isSelected = state.selected && state.selected.cca3 === cca3;
    const isNeighbor = state.neighbors.has(cca3);

    let borderColor = '#ffffff';
    if (isSelected) borderColor = '#111111';
    else if (isNeighbor) borderColor = '#e8590c';

    return {
      color: borderColor,
      weight: isSelected || isNeighbor ? 2.5 : 0.7,
      fillColor: inRegion ? U.colorFor(value, state.stats?.min?.value, state.stats?.max?.value) : U.NO_DATA_COLOR,
      fillOpacity: inRegion ? 0.78 : 0.25,
    };
  }

  function refreshStyles() {
    if (!geoLayer) return;
    geoLayer.setStyle(featureStyle);
    const selectedLayer = state.selected && state.layers.get(state.selected.cca3);
    if (selectedLayer) selectedLayer.bringToFront();
  }

  async function loadMap() {
    const geo = await api('/geo');
    geoLayer = L.geoJSON(geo, {
      style: featureStyle,
      onEachFeature(feature, layer) {
        state.layers.set(feature.properties.cca3, layer);
        layer.bindTooltip(() => {
          const value = state.stats?.values[feature.properties.cca3];
          return el('div', {}, [
            el('strong', { text: feature.properties.name }),
            el('br'),
            U.formatMetric(state.metric, value),
          ]);
        }, { sticky: true, className: 'country-tooltip' });
        layer.on('click', () => selectCountry(feature.properties.cca3));
        layer.on('mouseover', () => layer.setStyle({ weight: 2, color: '#333' }));
        layer.on('mouseout', () => geoLayer.resetStyle(layer));
      },
    }).addTo(map);
  }

  function focusCountry(country) {
    if (state.marker) {
      state.marker.remove();
      state.marker = null;
    }
    const layer = state.layers.get(country.cca3);
    if (layer) {
      map.fitBounds(layer.getBounds(), { maxZoom: 6, padding: [20, 20] });
    } else if (Array.isArray(country.latlng)) {
      // Países pequeños que no aparecen en el mapa de fronteras: se marcan con un punto
      state.marker = L.circleMarker(country.latlng, { radius: 8, color: '#111', fillColor: '#e8590c', fillOpacity: 0.9 })
        .bindTooltip(country.name)
        .addTo(map);
      map.setView(country.latlng, 6);
    }
  }

  // ---------- Estadísticas, leyenda y ranking ----------
  async function loadStats() {
    const params = new URLSearchParams({ metric: state.metric, top: '10' });
    if (state.region) params.set('region', state.region);
    try {
      state.stats = await api(`/stats?${params}`);
    } catch (err) {
      state.stats = null;
      showError($('ranking'), err);
      return;
    }
    renderLegend();
    renderRanking();
    refreshStyles();
  }

  function renderLegend() {
    const { stats, metric } = state;
    const legend = $('legend');
    if (!stats || stats.count === 0) {
      legend.replaceChildren(el('span', { text: 'Sin datos para esta selección' }));
      return;
    }
    const stops = U.legendStops(stats.min.value, stats.max.value);
    legend.replaceChildren(
      el('span', { text: `${U.METRICS[metric].label} (${U.METRICS[metric].unit}) · escala logarítmica` }),
      el('div', { className: 'legend-bar' }, stops.map((s) => el('span', { style: `background:${s.color}` }))),
      el('div', { className: 'legend-labels' }, [
        el('span', { text: U.formatCompact(stats.min.value) }),
        el('span', { text: U.formatCompact(stats.max.value) }),
      ]),
    );
  }

  function renderRanking() {
    const { stats, metric } = state;
    $('ranking-title').textContent = `Top 10 · ${U.METRICS[metric].label}${state.region ? ` · ${state.region}` : ''}`;
    $('ranking').replaceChildren(
      ...(stats?.top || []).map((item) =>
        el('li', { onClick: () => selectCountry(item.cca3), title: 'Ver en el mapa' }, [
          `${item.flag} ${item.name}`,
          el('span', { className: 'value', text: U.formatCompact(item.value) }),
        ]),
      ),
    );
  }

  // ---------- Ficha del país ----------
  async function selectCountry(code) {
    const card = $('country');
    card.hidden = false;
    try {
      state.selected = await api(`/countries/${encodeURIComponent(code)}`);
    } catch (err) {
      showError(card, err);
      return;
    }
    state.neighbors.clear();
    renderCountry();
    renderCompareForm();
    focusCountry(state.selected);
    refreshStyles();
  }

  function renderCountry() {
    const c = state.selected;
    const facts = [
      ['Capital', c.capital.join(', ') || '—'],
      ['Región', [c.region, c.subregion].filter(Boolean).join(' · ')],
      ['Población', `${U.formatNumber(c.population)}${c.populationYear ? ` (${c.populationYear})` : ''}`],
      ['Superficie', U.formatMetric('area', c.area)],
      ['Densidad', U.formatMetric('density', c.density)],
      ['Idiomas', c.languages.join(', ') || '—'],
      ['Moneda', c.currencies.map((m) => `${m.name} (${m.code}${m.symbol ? ` ${m.symbol}` : ''})`).join(', ') || '—'],
      ['Códigos', `${c.cca2} / ${c.cca3}`],
    ];

    $('country').replaceChildren(
      el('div', { className: 'card-header' }, [
        el('span', { className: 'flag', text: c.flag }),
        el('div', {}, [el('h2', { text: c.name }), el('p', { text: c.officialName })]),
      ]),
      el('dl', { className: 'facts' }, facts.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])),
      el('div', { className: 'actions' }, [
        c.borders.length
          ? el('button', { type: 'button', onClick: toggleNeighbors, id: 'btn-neighbors', text: `Ver vecinos (${c.borders.length})` })
          : el('span', { className: 'muted', text: c.landlocked ? 'Sin litoral' : 'Sin fronteras terrestres' }),
        el('button', { type: 'button', className: 'secondary', onClick: clearSelection, text: 'Cerrar' }),
      ]),
      el('div', { id: 'neighbors', className: 'chips' }),
    );
  }

  async function toggleNeighbors() {
    const container = $('neighbors');
    if (state.neighbors.size) {
      state.neighbors.clear();
      container.replaceChildren();
      $('btn-neighbors').textContent = `Ver vecinos (${state.selected.borders.length})`;
      refreshStyles();
      return;
    }
    try {
      const neighbors = await api(`/countries/${state.selected.cca3}/neighbors`);
      neighbors.forEach((n) => state.neighbors.add(n.cca3));
      container.replaceChildren(
        ...neighbors.map((n) =>
          el('span', { className: 'chip chip--neighbor chip--link', onClick: () => selectCountry(n.cca3), text: `${n.flag} ${n.name}` }),
        ),
      );
      $('btn-neighbors').textContent = 'Ocultar vecinos';
      refreshStyles();
      const bounds = [state.selected.cca3, ...state.neighbors]
        .map((code) => state.layers.get(code))
        .filter(Boolean)
        .reduce((acc, layer) => acc.extend(layer.getBounds()), L.latLngBounds([]));
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] });
    } catch (err) {
      showError(container, err);
    }
  }

  function clearSelection() {
    state.selected = null;
    state.neighbors.clear();
    $('country').hidden = true;
    $('compare').hidden = true;
    if (state.marker) state.marker.remove();
    refreshStyles();
  }

  // ---------- Comparador ----------
  let allCountries = [];

  function renderCompareForm() {
    const c = state.selected;
    $('compare').hidden = false;
    $('compare-a').textContent = `${c.flag} ${c.name}`;
    const select = $('compare-b');
    const previous = select.value;
    select.replaceChildren(
      el('option', { value: '', text: 'Elige un país…' }),
      ...allCountries.filter((x) => x.cca3 !== c.cca3).map((x) => el('option', { value: x.cca3, text: `${x.flag} ${x.name}` })),
    );
    select.value = previous && previous !== c.cca3 ? previous : '';
    if (select.value) runCompare();
    else $('compare-result').replaceChildren();
  }

  async function runCompare() {
    const other = $('compare-b').value;
    const container = $('compare-result');
    if (!other || !state.selected) {
      container.replaceChildren();
      return;
    }
    try {
      const result = await api(`/compare?a=${state.selected.cca3}&b=${other}`);
      container.replaceChildren(renderComparison(result));
    } catch (err) {
      showError(container, err);
    }
  }

  function renderComparison(result) {
    const rows = result.metrics.map((m) =>
      el('tr', {}, [
        el('td', { text: U.METRICS[m.metric].label }),
        el('td', { className: m.winner === 'a' ? 'winner' : '', text: U.formatCompact(m.a) }),
        el('td', { className: m.winner === 'b' ? 'winner' : '', text: U.formatCompact(m.b) }),
        el('td', { text: m.ratio === null ? '—' : `×${U.formatNumber(m.ratio)}` }),
      ]),
    );
    const notes = [
      result.shareBorder ? 'Comparten frontera' : 'No comparten frontera',
      result.sameRegion ? `Misma región (${result.a.region})` : 'Regiones distintas',
      result.commonLanguages.length ? `Idiomas en común: ${result.commonLanguages.join(', ')}` : 'Sin idiomas en común',
      result.commonCurrencies.length ? `Misma moneda: ${result.commonCurrencies.join(', ')}` : null,
    ].filter(Boolean);

    return el('div', {}, [
      el('table', { className: 'compare-table' }, [
        el('thead', {}, el('tr', {}, [
          el('th', { text: '' }),
          el('th', { text: `${result.a.flag} ${result.a.cca3}` }),
          el('th', { text: `${result.b.flag} ${result.b.cca3}` }),
          el('th', { text: 'A/B' }),
        ])),
        el('tbody', {}, rows),
      ]),
      el('ul', { className: 'compare-notes' }, notes.map((n) => el('li', { text: n }))),
    ]);
  }

  // ---------- Búsqueda ----------
  const runSearch = U.debounce(async (query) => {
    const list = $('search-results');
    if (!query.trim()) {
      list.hidden = true;
      return;
    }
    try {
      const { items, total } = await api(`/countries?limit=8&q=${encodeURIComponent(query)}`);
      list.hidden = false;
      if (!items.length) {
        list.replaceChildren(el('li', { className: 'muted', text: 'Sin resultados' }));
        return;
      }
      list.replaceChildren(
        ...items.map((c) =>
          el('li', {
            tabindex: '0',
            onClick: () => pick(c.cca3),
            onKeydown: (e) => { if (e.key === 'Enter') pick(c.cca3); },
          }, [`${c.flag} ${c.name}`, el('small', { text: c.capital[0] || '' })]),
        ),
        ...(total > items.length ? [el('li', { className: 'muted', text: `…y ${total - items.length} más` })] : []),
      );
    } catch (err) {
      list.hidden = false;
      showError(list, err);
    }
  }, 250);

  function pick(code) {
    $('search-results').hidden = true;
    $('search').value = '';
    selectCountry(code);
  }

  // ---------- Filtros ----------
  async function loadRegions() {
    const regions = await api('/regions');
    $('region').append(...regions.map((r) => el('option', { value: r.name, text: `${r.name} (${r.count})` })));
  }

  function fitRegion() {
    if (!geoLayer) return;
    if (!state.region) {
      map.setView([20, 0], 2);
      return;
    }
    const bounds = L.latLngBounds([]);
    geoLayer.eachLayer((layer) => {
      if (layer.feature.properties.region === state.region) bounds.extend(layer.getBounds());
    });
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [10, 10] });
  }

  async function checkApi() {
    const badge = $('api-status');
    try {
      const res = await fetch('/health/api');
      const body = await res.json();
      badge.className = `status status--${res.ok ? 'ok' : 'error'}`;
      badge.textContent = res.ok ? `API conectada · ${body.api.countries} países` : 'API caída';
    } catch {
      badge.className = 'status status--error';
      badge.textContent = 'API caída';
    }
  }

  // ---------- Inicio ----------
  async function init() {
    $('search').addEventListener('input', (e) => runSearch(e.target.value));
    $('metric').addEventListener('change', (e) => {
      state.metric = e.target.value;
      loadStats();
    });
    $('region').addEventListener('change', (e) => {
      state.region = e.target.value;
      loadStats();
      fitRegion();
    });
    $('compare-b').addEventListener('change', runCompare);

    await checkApi();
    try {
      await Promise.all([loadMap(), loadRegions(), loadStats()]);
      allCountries = (await api('/countries?limit=250')).items;
      refreshStyles();
    } catch (err) {
      showError($('legend'), err);
    }
  }

  init();
})();
