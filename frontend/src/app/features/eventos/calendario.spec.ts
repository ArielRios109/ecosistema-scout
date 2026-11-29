import { eventosDelDia, semanasDelMes, tituloMes, tituloSemana } from './calendario';
import { Evento } from './eventos.models';

const evento = (id: number, inicio: string, fin: string) => ({ id, inicio, fin }) as Evento;

describe('calendario', () => {
  it('arma el mes en semanas de lunes a domingo', () => {
    const semanas = semanasDelMes(2026, 11); // diciembre de 2026: empieza martes

    expect(semanas[0][0]).toEqual(new Date(2026, 10, 30));
    expect(semanas.at(-1)![6]).toEqual(new Date(2027, 0, 3));
    expect(semanas.every((s) => s.length === 7 && s[0].getDay() === 1)).toBe(true);
    expect(tituloMes(new Date(2026, 11, 5))).toBe('diciembre de 2026');
    expect(tituloSemana(new Date(2026, 10, 30))).toBe('30 de noviembre – 6 de diciembre de 2026');
  });

  it('muestra los eventos de varios días en cada día que ocupan', () => {
    const eventos = [
      evento(1, '2026-12-04T18:00:00', '2026-12-06T13:00:00'),
      evento(2, '2026-12-05T09:00:00', '2026-12-05T11:00:00'),
    ];

    expect(eventosDelDia(eventos, new Date(2026, 11, 5)).map((e) => e.id)).toEqual([1, 2]);
    expect(eventosDelDia(eventos, new Date(2026, 11, 6)).map((e) => e.id)).toEqual([1]);
    expect(eventosDelDia(eventos, new Date(2026, 11, 7))).toEqual([]);
  });
});
