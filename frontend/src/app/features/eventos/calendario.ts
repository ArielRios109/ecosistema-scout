import { Evento } from './eventos.models';

/** Cálculos del calendario (semana de lunes a domingo, fechas en hora local). */

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
export const DIAS_SEMANA = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}

export function mismoDia(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Lunes de la semana de la fecha. */
export function inicioSemana(fecha: Date): Date {
  return sumarDias(fecha, -((fecha.getDay() + 6) % 7));
}

/** Semanas completas (de lunes a domingo) que cubren el mes. */
export function semanasDelMes(anio: number, mes: number): Date[][] {
  const primero = inicioSemana(new Date(anio, mes, 1));
  const ultimo = new Date(anio, mes + 1, 0);
  const semanas: Date[][] = [];
  for (let lunes = primero; lunes <= ultimo; lunes = sumarDias(lunes, 7)) {
    semanas.push(Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)));
  }
  return semanas;
}

/** "noviembre de 2026". */
export function tituloMes(fecha: Date): string {
  return `${MESES[fecha.getMonth()]} de ${fecha.getFullYear()}`;
}

/** "23 – 29 de noviembre de 2026" (o con ambos meses si la semana los cruza). */
export function tituloSemana(lunes: Date): string {
  const domingo = sumarDias(lunes, 6);
  const desde =
    lunes.getMonth() === domingo.getMonth()
      ? `${lunes.getDate()}`
      : `${lunes.getDate()} de ${MESES[lunes.getMonth()]}`;
  return `${desde} – ${domingo.getDate()} de ${tituloMes(domingo)}`;
}

/** "sábado 5 de diciembre". */
export function tituloDia(fecha: Date): string {
  return `${DIAS_LARGOS[fecha.getDay()]} ${fecha.getDate()} de ${MESES[fecha.getMonth()]}`;
}

/** "09:00". */
export function hora(iso: string): string {
  return iso.slice(11, 16);
}

/** Eventos que ocupan ese día (los de varios días aparecen en cada uno), por hora de inicio. */
export function eventosDelDia(eventos: Evento[], dia: Date): Evento[] {
  const inicioDia = dia.getTime();
  const finDia = sumarDias(dia, 1).getTime();
  return eventos
    .filter((e) => new Date(e.inicio).getTime() < finDia && new Date(e.fin).getTime() >= inicioDia)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/** El evento empezó un día anterior (se muestra como continuación). */
export function continua(evento: Evento, dia: Date): boolean {
  return new Date(evento.inicio).getTime() < dia.getTime();
}

/** Date local → "aaaa-mm-ddThh:mm:00" (sin zona horaria, como lo guarda la API). */
export function aFechaHoraLocal(fecha: Date, horaMinutos: string): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}T${horaMinutos}:00`;
}
