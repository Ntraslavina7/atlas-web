'use strict';

const U = require('../public/js/utils');

describe('formato de números', () => {
  test('formatNumber usa formato chileno', () => {
    expect(U.formatNumber(18952038)).toBe('18.952.038');
    expect(U.formatNumber(25.07)).toBe('25,07');
  });

  test('valores inválidos muestran "Sin datos"', () => {
    expect(U.formatNumber(null)).toBe('Sin datos');
    expect(U.formatNumber(Number.NaN)).toBe('Sin datos');
    expect(U.formatCompact(undefined)).toBe('Sin datos');
    expect(U.formatCompact(Number.NaN)).toBe('Sin datos');
  });

  test('formatCompact abrevia números grandes', () => {
    expect(U.formatCompact(18952038)).toMatch(/19/);
  });

  test('formatMetric agrega la unidad', () => {
    expect(U.formatMetric('area', 756102)).toBe('756.102 km²');
    expect(U.formatMetric('density', null)).toBe('Sin datos');
    expect(U.formatMetric('desconocida', 5)).toBe('5');
  });
});

describe('colorFor', () => {
  test('sin datos devuelve gris', () => {
    expect(U.colorFor(undefined, 1, 100)).toBe(U.NO_DATA_COLOR);
    expect(U.colorFor(0, 1, 100)).toBe(U.NO_DATA_COLOR);
    expect(U.colorFor(10, 1, undefined)).toBe(U.NO_DATA_COLOR);
  });

  test('el mínimo usa el primer color y el máximo el último', () => {
    expect(U.colorFor(1, 1, 1e6)).toBe(U.PALETTE[0]);
    expect(U.colorFor(1e6, 1, 1e6)).toBe(U.PALETTE.at(-1));
  });

  test('usa escala logarítmica', () => {
    const palette = ['a', 'b'];
    expect(U.colorFor(999, 1, 1e6, palette)).toBe('a');
    expect(U.colorFor(1001, 1, 1e6, palette)).toBe('b');
  });

  test('valores fuera de rango se ajustan a los extremos', () => {
    expect(U.colorFor(1e9, 1, 1e6)).toBe(U.PALETTE.at(-1));
    expect(U.colorFor(0.001, 1, 1e6)).toBe(U.PALETTE[0]);
  });

  test('si min y max son iguales usa el color más intenso', () => {
    expect(U.colorFor(5, 5, 5)).toBe(U.PALETTE.at(-1));
  });
});

describe('legendStops', () => {
  test('genera un corte por color', () => {
    const stops = U.legendStops(1, 1e7);
    expect(stops).toHaveLength(U.PALETTE.length);
    expect(stops[0]).toEqual({ color: U.PALETTE[0], from: 1 });
    expect(stops[1].from).toBeCloseTo(10, 5);
  });

  test('sin rango válido no hay cortes', () => {
    expect(U.legendStops(0, 100)).toEqual([]);
    expect(U.legendStops(1, null)).toEqual([]);
  });
});

describe('debounce', () => {
  test('ejecuta sólo la última llamada', () => {
    jest.useFakeTimers();
    const fn = jest.fn();
    const debounced = U.debounce(fn, 100);

    debounced('a');
    debounced('b');
    jest.advanceTimersByTime(99);
    expect(fn).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('b');
    jest.useRealTimers();
  });
});
