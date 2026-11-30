import { grupoDe, tiempoRelativo } from './panel-notificaciones';

describe('notificaciones', () => {
  const ahora = new Date(2026, 11, 2, 12, 0);

  it('muestra el tiempo relativo en español', () => {
    expect(tiempoRelativo(new Date(2026, 11, 2, 10, 0), ahora)).toBe('hace 2 horas');
    expect(tiempoRelativo(new Date(2026, 11, 5, 12, 0), ahora)).toBe('dentro de 3 días');
    expect(tiempoRelativo(null, ahora)).toBe('Pendiente');
  });

  it('agrupa en Hoy, Esta semana y Anteriores', () => {
    expect(grupoDe(null, ahora)).toBe('Hoy');
    expect(grupoDe(new Date(2026, 11, 2, 18, 0), ahora)).toBe('Hoy');
    expect(grupoDe(new Date(2026, 11, 6), ahora)).toBe('Esta semana');
    expect(grupoDe(new Date(2026, 10, 1), ahora)).toBe('Anteriores');
  });
});
