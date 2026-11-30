export interface UnidadEvento {
  id: number;
  nombre: string;
  rama: string;
}

export interface Evento {
  id: number;
  titulo: string;
  tipo: string;
  /** Hora local del grupo, sin zona horaria ("2026-12-05T09:00:00"). */
  inicio: string;
  fin: string;
  lugar: string | null;
  deTodoElGrupo: boolean;
  unidades: UnidadEvento[];
  responsableId: number | null;
  responsable: string | null;
  estado: string;
  descripcion: string | null;
  creadoPor: string | null;
  createdAt: string;
  updatedAt: string;
  puedeEditar: boolean;
  /** Recordatorio del Art. 71 para salidas, excursiones y campamentos con menos de 15 días. */
  aviso: string | null;
}

export interface SolicitudEvento {
  titulo: string;
  tipo: string;
  inicio: string;
  fin: string;
  lugar: string | null;
  deTodoElGrupo: boolean;
  unidades: number[];
  responsableId: number | null;
  estado: string;
  descripcion: string | null;
}

/** Tipos de evento con su color del tema (fondo y texto). */
export const TIPOS_EVENTO: { valor: string; etiqueta: string; fondo: string; texto: string }[] = [
  {
    valor: 'dia-actividades',
    etiqueta: 'Día de actividades',
    fondo: 'var(--mat-sys-primary-container)',
    texto: 'var(--mat-sys-on-primary-container)',
  },
  {
    valor: 'salida',
    etiqueta: 'Salida',
    fondo: 'var(--mat-sys-secondary-container)',
    texto: 'var(--mat-sys-on-secondary-container)',
  },
  {
    valor: 'excursion',
    etiqueta: 'Excursión',
    fondo: 'var(--mat-sys-tertiary-container)',
    texto: 'var(--mat-sys-on-tertiary-container)',
  },
  {
    valor: 'campamento',
    etiqueta: 'Campamento',
    fondo: 'var(--mat-sys-primary)',
    texto: 'var(--mat-sys-on-primary)',
  },
  {
    valor: 'especial',
    etiqueta: 'Evento especial',
    fondo: 'var(--mat-sys-tertiary)',
    texto: 'var(--mat-sys-on-tertiary)',
  },
];

export const ESTADOS_EVENTO: { valor: string; etiqueta: string }[] = [
  { valor: 'preparacion', etiqueta: 'En preparación' },
  { valor: 'confirmado', etiqueta: 'Confirmado' },
  { valor: 'realizado', etiqueta: 'Realizado' },
  { valor: 'cancelado', etiqueta: 'Cancelado' },
];

export const tipoEvento = (valor: string) =>
  TIPOS_EVENTO.find((t) => t.valor === valor) ?? TIPOS_EVENTO[0];

export const etiquetaEstado = (valor: string) =>
  ESTADOS_EVENTO.find((e) => e.valor === valor)?.etiqueta ?? valor;
