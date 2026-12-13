/**
 * Modelo de Finanzas y del Portal de pagos (etapas 1 a 3 del PGS 1.1).
 * Refleja las tablas propuestas en el modelo de datos: periodos_contables, fondos, items_presupuestarios,
 * movimientos, aprobaciones, conceptos_cobro, cobros, beneficios, pagos y aplicaciones_pago.
 * Por ahora lo alimenta FinanzasDemoService con datos ficticios; cuando exista la API se reemplaza ese servicio.
 */

export type TipoMovimiento = 'ingreso' | 'egreso';
export type MedioPago = 'transferencia' | 'efectivo' | 'otro';
export type EstadoMovimiento = 'vigente' | 'anulacion-solicitada' | 'anulado';
export type EstadoCobro = 'pendiente' | 'parcial' | 'pagado' | 'anulado';
export type EstadoPago = 'declarado' | 'validado' | 'rechazado';
export type CargoAprobador = 'responsable-grupo' | 'presidencia-comite';

export interface PeriodoContable {
  id: number;
  nombre: string;
  inicio: string;
  termino: string;
  estado: 'abierto' | 'en-revision' | 'cerrado';
}

export interface Fondo {
  id: number;
  nombre: string;
  tipo: 'grupo' | 'unidad';
  unidadId: number | null;
  /** Saldo con que el fondo abrió el período. */
  saldoInicial: number;
}

export interface ItemPresupuestario {
  id: number;
  codigo: string;
  nombre: string;
  tipo: TipoMovimiento;
}

export interface Movimiento {
  id: number;
  periodoId: number;
  tipo: TipoMovimiento;
  /** Folio correlativo por tipo dentro del período (R-FIN-09). */
  folio: number;
  fecha: string;
  monto: number;
  fondoId: number;
  itemId: number;
  medio: MedioPago;
  descripcion: string;
  /** Pago que originó el ingreso, si viene de una validación. */
  pagoId: number | null;
  /** Visto bueno de RG, obligatorio en los egresos. */
  vistoBuenoPor: string | null;
  vistoBuenoEl: string | null;
  estado: EstadoMovimiento;
  motivoAnulacion: string | null;
  registradoPor: string;
}

export interface Aprobacion {
  id: number;
  movimientoId: number;
  cargo: CargoAprobador;
  persona: string;
  decision: 'aprobada' | 'rechazada';
  fecha: string;
}

export interface Unidad {
  id: number;
  nombre: string;
  rama: string;
}

export interface BeneficiarioFinanzas {
  id: number;
  nombre: string;
  unidadId: number;
  apoderadoId: number;
}

export interface Apoderado {
  id: number;
  nombre: string;
  email: string;
}

export interface ConceptoCobro {
  id: number;
  nombre: string;
  tipo: 'inscripcion' | 'mensual' | 'evento' | 'otro';
  monto: number;
  /** Parte que va al fondo de la unidad del beneficiario; el resto va al fondo del grupo (R-FIN-07). */
  porcentajeUnidad: number;
  itemId: number;
  evento: string | null;
}

export interface Beneficio {
  id: number;
  beneficiarioId: number;
  tipo: 'beca' | 'hermanos' | 'otro';
  porcentaje: number;
  /** Vacío: aplica a todos los conceptos. */
  conceptoId: number | null;
  desde: string;
  hasta: string | null;
  acta: string;
}

export interface Cobro {
  id: number;
  beneficiarioId: number;
  conceptoId: number;
  /** "aaaa-mm" en las cuotas mensuales. */
  mes: string | null;
  montoBase: number;
  descuento: number;
  monto: number;
  vence: string;
  beneficioId: number | null;
  anulado: boolean;
}

export interface Pago {
  id: number;
  apoderadoId: number;
  medio: 'transferencia' | 'efectivo';
  fecha: string;
  monto: number;
  banco: string | null;
  operacion: string | null;
  comprobante: string | null;
  estado: EstadoPago;
  motivoRechazo: string | null;
  revisadoPor: string | null;
  revisadoEl: string | null;
  /** Pago que la Tesorería registró directamente (por ejemplo, en efectivo en la sede). */
  registradoPor: string | null;
}

export interface AplicacionPago {
  pagoId: number;
  cobroId: number;
  monto: number;
}

/** Vista de un cobro con lo ya pagado y su estado calculado. */
export interface CobroVista extends Cobro {
  beneficiario: string;
  unidad: string;
  unidadId: number;
  concepto: string;
  pagado: number;
  saldo: number;
  estado: EstadoCobro;
  vencido: boolean;
  /** Hay un pago informado que aún no se valida. */
  enRevision: boolean;
}

/** Parte de un pago que irá a cada fondo al validarlo. */
export interface RepartoFondo {
  fondoId: number;
  fondo: string;
  itemId: number;
  monto: number;
}

export const NOMBRE_ESTADO_COBRO: Record<EstadoCobro, string> = {
  pendiente: 'Pendiente',
  parcial: 'Pago parcial',
  pagado: 'Pagado',
  anulado: 'Anulado',
};

export const NOMBRE_ESTADO_PAGO: Record<EstadoPago, string> = {
  declarado: 'Por validar',
  validado: 'Validado',
  rechazado: 'Rechazado',
};

export const NOMBRE_CARGO: Record<CargoAprobador, string> = {
  'responsable-grupo': 'Responsable de Grupo',
  'presidencia-comite': 'Presidencia del Comité',
};

export const NOMBRE_TIPO_CONCEPTO: Record<ConceptoCobro['tipo'], string> = {
  inscripcion: 'Inscripción',
  mensual: 'Cuota mensual',
  evento: 'Evento',
  otro: 'Otro',
};

export const NOMBRE_BENEFICIO: Record<Beneficio['tipo'], string> = {
  beca: 'Beca',
  hermanos: 'Descuento por hermanos',
  otro: 'Descuento',
};

const formatoClp = new Intl.NumberFormat('es-CL', {
  style: 'currency',
  currency: 'CLP',
  maximumFractionDigits: 0,
});

/** $12.500 */
export function clp(monto: number): string {
  return formatoClp.format(monto);
}

/** I-0042 o E-0007 */
export function folio(m: Pick<Movimiento, 'tipo' | 'folio'>): string {
  return `${m.tipo === 'ingreso' ? 'I' : 'E'}-${String(m.folio).padStart(4, '0')}`;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "2026-11" → "noviembre 2026" */
export function nombreMes(mes: string | null): string {
  if (!mes) return '';
  const [anio, m] = mes.split('-');
  return `${MESES[Number(m) - 1]} ${anio}`;
}
