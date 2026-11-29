/** Modelos del módulo Miembros (mismos nombres que las respuestas de la API). */

export interface Patrulla {
  id: number;
  unidadId: number;
  nombre: string;
  activa: boolean;
  beneficiarios: number;
}

/** Cómo se llaman los subgrupos de una rama (seisena, patrulla...) y su máximo de integrantes (null = sin límite). */
export interface TipoSubgrupo {
  nombre: string;
  plural: string;
  maximo: number | null;
}

export interface Unidad {
  id: number;
  nombre: string;
  rama: string;
  activa: boolean;
  beneficiarios: number;
  patrullas: Patrulla[];
  /** Máximo de beneficiarios activos de la unidad (32 según el PGS). */
  maximo: number;
  subgrupo: TipoSubgrupo;
}

/** Subgrupo genérico para cuando todavía no se conoce la rama. */
export const SUBGRUPO_GENERICO: TipoSubgrupo = {
  nombre: 'patrulla',
  plural: 'patrullas',
  maximo: null,
};

export const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Ramas scout con su nombre habitual. */
export const RAMAS: { valor: string; etiqueta: string }[] = [
  { valor: 'golondrinas', etiqueta: 'Golondrinas (Bandada)' },
  { valor: 'lobatos', etiqueta: 'Lobatos (Manada)' },
  { valor: 'guias', etiqueta: 'Guías (Compañía)' },
  { valor: 'scouts', etiqueta: 'Scouts (Tropa)' },
  { valor: 'pioneros', etiqueta: 'Pioneros (Avanzada)' },
  { valor: 'caminantes', etiqueta: 'Caminantes (Clan)' },
];

export function etiquetaRama(rama: string): string {
  return RAMAS.find((r) => r.valor === rama)?.etiqueta ?? rama;
}

export type EstadoBeneficiario = 'activo' | 'retirado';

export interface BeneficiarioResumen {
  id: number;
  rut: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  edad: number;
  unidadId: number;
  unidad: string;
  patrullaId: number | null;
  patrulla: string | null;
  estado: EstadoBeneficiario;
  fechaIngreso: string;
  /** "egreso" desde los 18 años y "edad-maxima" desde los 21 (PGS). */
  avisoEdad: 'egreso' | 'edad-maxima' | null;
  estadoFicha: 'al-dia' | 'desactualizada' | 'sin-ficha';
  /** Autorización de Uso de Imagen y Voz (rige 12 meses por defecto y se puede revocar). */
  estadoImagen: EstadoImagen;
}

export type EstadoImagen = 'vigente' | 'vencida' | 'revocada' | 'sin-autorizacion';

export interface BeneficiarioDetalle extends BeneficiarioResumen {
  direccion: string | null;
  rama: string;
  registroInstitucionalAnio: number | null;
  autorizacionImagenFecha: string | null;
  autorizacionImagenRevocadaEl: string | null;
  /** Quien consulta puede ver la ficha médica (mínimo acceso). */
  puedeVerFicha: boolean;
}

export interface SolicitudBeneficiario {
  rut: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  direccion: string | null;
  unidadId: number;
  patrullaId: number | null;
  fechaIngreso: string | null;
  registroInstitucionalAnio: number | null;
}

export interface SolicitudMovimiento {
  fecha: string | null;
  detalle: string | null;
  unidadId?: number | null;
  patrullaId?: number | null;
}

export type TipoMovimiento =
  'ingreso' | 'cambio_unidad' | 'cambio_patrulla' | 'retiro' | 'reingreso';

export interface MovimientoHistorial {
  id: number;
  tipo: TipoMovimiento;
  fecha: string;
  unidadOrigen: string | null;
  unidadDestino: string | null;
  detalle: string | null;
  usuario: string | null;
}

export const TIPOS_MOVIMIENTO: Record<TipoMovimiento, { etiqueta: string; icono: string }> = {
  ingreso: { etiqueta: 'Ingreso', icono: 'login' },
  cambio_unidad: { etiqueta: 'Cambio de unidad', icono: 'swap_horiz' },
  cambio_patrulla: { etiqueta: 'Cambio de patrulla', icono: 'groups_2' },
  retiro: { etiqueta: 'Retiro', icono: 'logout' },
  reingreso: { etiqueta: 'Reingreso', icono: 'replay' },
};

export interface ApoderadoResumen {
  id: number;
  rut: string;
  nombres: string;
  apellidos: string;
  email: string;
  telefono: string | null;
  tieneCuenta: boolean;
  beneficiarios: number;
}

export interface SolicitudApoderado {
  rut: string;
  nombres: string;
  apellidos: string;
  email: string;
  telefono: string | null;
}

export interface BeneficiarioVinculado {
  beneficiarioId: number;
  nombre: string;
  unidad: string;
  estado: EstadoBeneficiario;
  parentesco: string;
  esPrincipal: boolean;
}

export interface ApoderadoDetalle extends Omit<ApoderadoResumen, 'beneficiarios'> {
  beneficiarios: BeneficiarioVinculado[];
}

export interface VinculoApoderado {
  apoderadoId: number;
  rut: string;
  nombre: string;
  email: string;
  telefono: string | null;
  tieneCuenta: boolean;
  parentesco: string;
  esPrincipal: boolean;
}

export const PARENTESCOS = [
  'Madre',
  'Padre',
  'Abuela',
  'Abuelo',
  'Tía',
  'Tío',
  'Hermana',
  'Hermano',
  'Tutor legal',
  'Otro',
];

export interface ContactoEmergencia {
  id: number;
  nombre: string;
  parentesco: string | null;
  telefono: string;
}

export type SolicitudContacto = Omit<ContactoEmergencia, 'id'>;

export interface FichaMedica {
  existe: boolean;
  prevision: string | null;
  grupoSanguineo: string | null;
  alergias: string | null;
  enfermedades: string | null;
  medicamentos: string | null;
  restriccionesAlimentarias: string | null;
  necesidadesEmocionales: string | null;
  actualizadaEl: string | null;
  actualizadaPor: string | null;
  /** Pasó la vigencia configurada (3 meses por defecto) desde su último cambio. */
  desactualizada: boolean;
  /** Ficha completa con el formato oficial de la AGSCH. */
  formulario: FichaAgsch | null;
  encabezado: EncabezadoFicha | null;
  consentimientoEl: string | null;
  consentimientoPor: string | null;
  revisadaEl: string | null;
  revisadaPor: string | null;
  puedeEditar: boolean;
  /** Quien consulta es su apoderado: al guardar debe dar su consentimiento. */
  esApoderado: boolean;
  puedeRevisar: boolean;
}

/** Resumen de la ficha que se usa en la inscripción (el formato completo se llena después). */
export type SolicitudFichaMedica = Pick<
  FichaMedica,
  | 'prevision'
  | 'grupoSanguineo'
  | 'alergias'
  | 'enfermedades'
  | 'medicamentos'
  | 'restriccionesAlimentarias'
  | 'necesidadesEmocionales'
>;

/** Datos personales y de grupo que la ficha toma de Miembros. */
export interface EncabezadoFicha {
  nombre: string;
  rut: string;
  fechaNacimiento: string;
  edad: number;
  grupo: string;
  rama: string;
  unidad: string;
  zona: string | null;
  distrito: string | null;
  contactos: { nombre: string; parentesco: string | null; telefono: string }[];
}

/**
 * Respuestas de la "Ficha Médica y de Necesidades Emocionales" de la AGSCH. Las preguntas Sí/No guardan
 * 'si', 'no', 's/i' (sin información) o 'n/a' (no aplica).
 */
export interface FichaAgsch {
  [clave: string]: string | string[] | null | undefined;
  enfermedades?: string[];
}

export const GRUPOS_SANGUINEOS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
export const PREVISIONES = ['Fonasa', 'Isapre', 'Capredena', 'Dipreca', 'Particular', 'Otra'];

export interface Cargo {
  id: number;
  tipoCargoId: number;
  /** Nombre del cargo en el catálogo de la AGSCH. */
  cargo: string;
  alcance: AlcanceCargo;
  detalle: string | null;
  unidadId: number | null;
  unidad: string | null;
  fechaInicio: string;
  fechaTermino: string | null;
  vigente: boolean;
  designadoPor: string | null;
  actaReferencia: string | null;
}

/** "unidad" exige unidad, "grupo" no lleva y en "libre" es opcional. */
export type AlcanceCargo = 'grupo' | 'unidad' | 'libre';

/** Cargo del catálogo de la AGSCH (PGS). */
export interface TipoCargo {
  id: number;
  codigo: string;
  nombre: string;
  alcance: AlcanceCargo;
  esDirigente: boolean;
  esComite: boolean;
  veTodoElGrupo: boolean;
}

export interface VoluntarioResumen {
  id: number;
  rut: string;
  nombres: string;
  apellidos: string;
  email: string | null;
  telefono: string | null;
  tieneCuenta: boolean;
  cargosVigentes: Cargo[];
  categoria: CategoriaMiembro;
  certificadoInhabilidadesFecha: string | null;
  certificadoAntecedentesFecha: string | null;
  /** Certificados de inhabilidades y antecedentes, que se piden cada semestre. */
  estadoCertificados: 'al-dia' | 'por-vencer' | 'vencido' | 'sin-registrar';
  /** Tiene un cargo vigente de dirigente, así que debe tener los certificados al día. */
  requiereCertificados: boolean;
}

/** Categoría de miembro adulto de la AGSCH. */
export type CategoriaMiembro = 'activo' | 'colaborador' | 'cooperador' | 'honorario';

export const CATEGORIAS_MIEMBRO: Record<CategoriaMiembro, string> = {
  activo: 'Miembro activo',
  colaborador: 'Miembro colaborador',
  cooperador: 'Miembro cooperador',
  honorario: 'Miembro honorario',
};

export interface VoluntarioDetalle extends Omit<
  VoluntarioResumen,
  'cargosVigentes' | 'requiereCertificados'
> {
  cargos: Cargo[];
}

export interface SolicitudVoluntario {
  rut: string;
  nombres: string;
  apellidos: string;
  email: string | null;
  telefono: string | null;
  categoria: CategoriaMiembro;
  certificadoInhabilidadesFecha: string | null;
  certificadoAntecedentesFecha: string | null;
}

export interface SolicitudCargo {
  tipoCargoId: number;
  unidadId: number | null;
  fechaInicio: string;
  fechaTermino: string | null;
  designadoPor: string | null;
  actaReferencia: string | null;
}

/** Apoderado de la inscripción: uno ya registrado (apoderadoId) o uno nuevo (nuevo). */
export interface ApoderadoInscripcion {
  apoderadoId: number | null;
  nuevo: SolicitudApoderado | null;
  parentesco: string;
  esPrincipal: boolean;
}

export interface SolicitudInscripcion {
  beneficiario: SolicitudBeneficiario;
  apoderados: ApoderadoInscripcion[];
  contactos: SolicitudContacto[];
  fichaMedica: SolicitudFichaMedica | null;
}
