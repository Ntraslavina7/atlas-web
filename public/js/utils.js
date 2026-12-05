/**
 * Funciones puras de formato y colores para el mapa.
 * Formato UMD: funciona en el navegador (window.AtlasUtils) y en Node (require) para los tests.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AtlasUtils = factory();
  }
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';

  // Paleta secuencial (de claro a oscuro), apta para daltonismo
  const PALETTE = ['#ffffcc', '#c7e9b4', '#7fcdbb', '#41b6c4', '#1d91c0', '#225ea8', '#0c2c84'];
  const NO_DATA_COLOR = '#d9d9d9';

  const METRICS = {
    population: { label: 'Población', unit: 'hab.' },
    area: { label: 'Superficie', unit: 'km²' },
    density: { label: 'Densidad', unit: 'hab./km²' },
  };

  const numberFormat = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
  const compactFormat = new Intl.NumberFormat('es-CL', { notation: 'compact', maximumFractionDigits: 1 });

  function formatNumber(value) {
    if (typeof value !== 'number' || Number.isNaN(value)) return 'Sin datos';
    return numberFormat.format(value);
  }

  function formatCompact(value) {
    if (typeof value !== 'number' || Number.isNaN(value)) return 'Sin datos';
    return compactFormat.format(value);
  }

  function formatMetric(metric, value) {
    const info = METRICS[metric];
    const text = formatNumber(value);
    if (!info || text === 'Sin datos') return text;
    return `${text} ${info.unit}`;
  }

  /**
   * Devuelve el color para un valor usando escala logarítmica entre min y max
   * (la población y la superficie varían en varios órdenes de magnitud).
   */
  function colorFor(value, min, max, palette = PALETTE) {
    if (typeof value !== 'number' || value <= 0 || !(max > 0)) return NO_DATA_COLOR;
    const low = Math.log10(Math.max(min, 1e-9));
    const high = Math.log10(max);
    if (high <= low) return palette[palette.length - 1];
    const ratio = (Math.log10(value) - low) / (high - low);
    const clamped = Math.min(Math.max(ratio, 0), 1);
    const index = Math.min(Math.floor(clamped * palette.length), palette.length - 1);
    return palette[index];
  }

  /** Cortes de la leyenda: un valor representativo por cada color. */
  function legendStops(min, max, palette = PALETTE) {
    if (!(min > 0) || !(max > 0)) return [];
    const low = Math.log10(min);
    const high = Math.log10(max);
    return palette.map((color, i) => ({
      color,
      from: Math.pow(10, low + ((high - low) * i) / palette.length),
    }));
  }

  /** Retrasa la ejecución de fn hasta que pasen `wait` ms sin llamadas. */
  function debounce(fn, wait) {
    let timer = null;
    return function debounced(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  return { PALETTE, NO_DATA_COLOR, METRICS, formatNumber, formatCompact, formatMetric, colorFor, legendStops, debounce };
});
