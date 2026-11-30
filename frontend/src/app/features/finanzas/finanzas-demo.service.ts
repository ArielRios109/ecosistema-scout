import { computed, Injectable, signal } from '@angular/core';
import {
  AplicacionPago,
  Apoderado,
  Aprobacion,
  Beneficio,
  BeneficiarioFinanzas,
  CargoAprobador,
  Cobro,
  CobroVista,
  ConceptoCobro,
  EstadoCobro,
  Fondo,
  ItemPresupuestario,
  MedioPago,
  Movimiento,
  Pago,
  PeriodoContable,
  RepartoFondo,
  Unidad,
} from './finanzas.models';

/** Fecha de referencia de la demo (los datos están armados en torno a ella). */
export const HOY_DEMO = '2026-11-30';

export const TESORERIA_DEMO = 'Alejandra Zúñiga Campos';
export const RG_DEMO = 'Verónica Salinas Ortega';
export const PRESIDENCIA_DEMO = 'Marcela Ortiz Lagos';

export interface SolicitudCobros {
  conceptoId: number;
  unidadIds: number[];
  mes: string | null;
  vence: string;
}

export interface ResultadoCobros {
  cobros: Omit<Cobro, 'id'>[];
  omitidos: number;
  conDescuento: number;
  total: number;
}

export interface SolicitudMovimiento {
  tipo: 'ingreso' | 'egreso';
  fecha: string;
  monto: number;
  fondoId: number;
  itemId: number;
  medio: MedioPago;
  descripcion: string;
}

export interface SolicitudPago {
  apoderadoId: number;
  cobroIds: number[];
  medio: 'transferencia' | 'efectivo';
  fecha: string;
  banco: string | null;
  operacion: string | null;
  comprobante: string | null;
}

/**
 * Datos y reglas de Finanzas y del Portal para la demo. Todo vive en memoria: los cambios se ven en
 * pantalla mientras la página esté abierta y se pierden al recargarla. Aplica las mismas reglas que tendrá
 * la API: el estado de un cobro se calcula desde los pagos validados, un pago validado se reparte entre
 * los fondos y genera ingresos con folio, y una anulación necesita a RG y a la Presidencia del Comité.
 */
@Injectable({ providedIn: 'root' })
export class FinanzasDemoService {
  readonly periodo: PeriodoContable = {
    id: 1,
    nombre: '2026-2027',
    inicio: '2026-04-01',
    termino: '2027-03-31',
    estado: 'abierto',
  };

  readonly unidades: Unidad[] = [
    { id: 1, nombre: 'Bandada Picaflores', rama: 'golondrinas' },
    { id: 2, nombre: 'Manada Seeonee', rama: 'lobatos' },
    { id: 3, nombre: 'Compañía Copihue', rama: 'guias' },
    { id: 4, nombre: 'Tropa Lautaro', rama: 'scouts' },
    { id: 5, nombre: 'Avanzada Los Andes', rama: 'pioneros' },
    { id: 6, nombre: 'Clan Rucamanque', rama: 'caminantes' },
  ];

  readonly fondos: Fondo[] = [
    { id: 1, nombre: 'Fondo del grupo', tipo: 'grupo', unidadId: null, saldoInicial: 1_184_500 },
    { id: 2, nombre: 'Fondo Bandada Picaflores', tipo: 'unidad', unidadId: 1, saldoInicial: 86_000 },
    { id: 3, nombre: 'Fondo Manada Seeonee', tipo: 'unidad', unidadId: 2, saldoInicial: 112_400 },
    { id: 4, nombre: 'Fondo Compañía Copihue', tipo: 'unidad', unidadId: 3, saldoInicial: 64_300 },
    { id: 5, nombre: 'Fondo Tropa Lautaro', tipo: 'unidad', unidadId: 4, saldoInicial: 141_900 },
    { id: 6, nombre: 'Fondo Avanzada Los Andes', tipo: 'unidad', unidadId: 5, saldoInicial: 38_200 },
    { id: 7, nombre: 'Fondo Clan Rucamanque', tipo: 'unidad', unidadId: 6, saldoInicial: 52_700 },
  ];

  /** Plantilla del Presupuesto Grupal DAF-FOR-07. */
  readonly items: ItemPresupuestario[] = [
    { id: 1, codigo: 'I-01', nombre: 'Aportes', tipo: 'ingreso' },
    { id: 2, codigo: 'I-02', nombre: 'Voluntariado', tipo: 'ingreso' },
    { id: 3, codigo: 'I-03', nombre: 'Programa', tipo: 'ingreso' },
    { id: 4, codigo: 'I-04', nombre: 'Proyectos', tipo: 'ingreso' },
    { id: 5, codigo: 'I-05', nombre: 'Otros', tipo: 'ingreso' },
    { id: 6, codigo: 'E-01', nombre: 'Administración', tipo: 'egreso' },
    { id: 7, codigo: 'E-02', nombre: 'Voluntariado', tipo: 'egreso' },
    { id: 8, codigo: 'E-03', nombre: 'Programa', tipo: 'egreso' },
    { id: 9, codigo: 'E-04', nombre: 'Proyectos', tipo: 'egreso' },
    { id: 10, codigo: 'E-05', nombre: 'Infraestructura', tipo: 'egreso' },
    { id: 11, codigo: 'E-06', nombre: 'Endeudamiento', tipo: 'egreso' },
  ];

  readonly beneficiarios: BeneficiarioFinanzas[];
  readonly apoderados: Apoderado[];

  readonly conceptos = signal<ConceptoCobro[]>([
    { id: 1, nombre: 'Inscripción anual 2026', tipo: 'inscripcion', monto: 25_000, porcentajeUnidad: 0, itemId: 1, evento: null },
    { id: 2, nombre: 'Cuota mensual', tipo: 'mensual', monto: 8_000, porcentajeUnidad: 30, itemId: 1, evento: null },
    { id: 3, nombre: 'Excursión al Cajón del Maipo', tipo: 'evento', monto: 12_000, porcentajeUnidad: 100, itemId: 3, evento: 'Excursión al Cajón del Maipo' },
    { id: 4, nombre: 'Campamento de verano', tipo: 'evento', monto: 85_000, porcentajeUnidad: 0, itemId: 3, evento: 'Campamento de verano' },
  ]);
  readonly beneficios = signal<Beneficio[]>([]);
  readonly cobros = signal<Cobro[]>([]);
  readonly pagos = signal<Pago[]>([]);
  readonly aplicaciones = signal<AplicacionPago[]>([]);
  readonly movimientos = signal<Movimiento[]>([]);
  readonly aprobaciones = signal<Aprobacion[]>([]);

  private ids = { cobro: 0, pago: 0, movimiento: 0, aprobacion: 0, beneficio: 0 };

  // ----- Vistas calculadas -----

  readonly cobrosVista = computed<CobroVista[]>(() => {
    const pagos = new Map(this.pagos().map((p) => [p.id, p]));
    const pagado = new Map<number, number>();
    const enRevision = new Set<number>();
    for (const a of this.aplicaciones()) {
      const estado = pagos.get(a.pagoId)?.estado;
      if (estado === 'validado') pagado.set(a.cobroId, (pagado.get(a.cobroId) ?? 0) + a.monto);
      if (estado === 'declarado') enRevision.add(a.cobroId);
    }
    const conceptos = new Map(this.conceptos().map((c) => [c.id, c]));
    return this.cobros().map((c) => {
      const b = this.beneficiario(c.beneficiarioId);
      const pagadoCobro = pagado.get(c.id) ?? 0;
      const estado: EstadoCobro = c.anulado
        ? 'anulado'
        : pagadoCobro >= c.monto
          ? 'pagado'
          : pagadoCobro > 0
            ? 'parcial'
            : 'pendiente';
      return {
        ...c,
        beneficiario: b.nombre,
        unidadId: b.unidadId,
        unidad: this.unidad(b.unidadId).nombre,
        concepto: conceptos.get(c.conceptoId)?.nombre ?? '',
        pagado: pagadoCobro,
        saldo: Math.max(c.monto - pagadoCobro, 0),
        estado,
        vencido: (estado === 'pendiente' || estado === 'parcial') && c.vence < HOY_DEMO,
        enRevision: enRevision.has(c.id),
      };
    });
  });

  readonly saldos = computed(() => {
    const saldos = new Map(this.fondos.map((f) => [f.id, f.saldoInicial]));
    for (const m of this.movimientos()) {
      if (m.estado === 'anulado') continue;
      saldos.set(m.fondoId, (saldos.get(m.fondoId) ?? 0) + (m.tipo === 'ingreso' ? m.monto : -m.monto));
    }
    return saldos;
  });

  readonly pagosPorValidar = computed(() => this.pagos().filter((p) => p.estado === 'declarado'));
  readonly anulacionesPendientes = computed(() =>
    this.movimientos().filter((m) => m.estado === 'anulacion-solicitada'),
  );
  readonly egresosSinVistoBueno = computed(() =>
    this.movimientos().filter((m) => m.tipo === 'egreso' && m.estado !== 'anulado' && !m.vistoBuenoPor),
  );
  readonly porCobrar = computed(() =>
    this.cobrosVista()
      .filter((c) => c.estado === 'pendiente' || c.estado === 'parcial')
      .reduce((total, c) => total + c.saldo, 0),
  );
  readonly cobrosVencidos = computed(() => this.cobrosVista().filter((c) => c.vencido));

  constructor() {
    // Beneficiarios y familias de los datos demo de Miembros (mismos nombres que en la base de demostración).
    const demo: [string, number][] = [
      ['Isidora Muñoz Fuentes', 1], ['Agustina Rojas Pino', 1], ['Florencia Soto Cárdenas', 1],
      ['Mateo González Vera', 2], ['Benjamín Díaz Muñoz', 2], ['Vicente Pérez Lagos', 2],
      ['Tomás Contreras Silva', 2], ['Emilia Sepúlveda Ríos', 3], ['Josefa Morales Castro', 3],
      ['Antonia Díaz Muñoz', 3], ['Martina Espinoza Rivas', 3], ['Joaquín Torres Molina', 4],
      ['Lucas Fernández Araya', 4], ['Maximiliano Vargas Núñez', 4], ['Cristóbal Reyes Tapia', 4],
      ['Diego Herrera Bravo', 4], ['Catalina Gutiérrez Paredes', 5], ['Ignacio Castillo Mella', 5],
      ['Fernanda Jara Olivares', 6], ['Sebastián Navarro Leiva', 6],
    ];
    this.apoderados = [
      { id: 1, nombre: 'Carolina Muñoz Díaz', email: 'apoderado@demo.cl' },
      { id: 2, nombre: 'Paulina Fuentes Mora', email: 'paulina.fuentes@demo.cl' },
    ];
    this.beneficiarios = demo.map(([nombre, unidadId], i) => {
      const id = i + 1;
      let apoderadoId: number;
      if (id === 5 || id === 10) apoderadoId = 1;
      else if (id === 1) apoderadoId = 2;
      else {
        apoderadoId = this.apoderados.length + 1;
        const apellido = nombre.split(' ').at(-2) ?? nombre;
        this.apoderados.push({
          id: apoderadoId,
          nombre: `Familia ${apellido}`,
          email: `familia.${apellido.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}@demo.cl`,
        });
      }
      return { id, nombre, unidadId, apoderadoId };
    });
    this.sembrar();
  }

  // ----- Consultas -----

  beneficiario(id: number): BeneficiarioFinanzas {
    return this.beneficiarios.find((b) => b.id === id)!;
  }

  unidad(id: number): Unidad {
    return this.unidades.find((u) => u.id === id)!;
  }

  fondo(id: number): Fondo {
    return this.fondos.find((f) => f.id === id)!;
  }

  fondoDeUnidad(unidadId: number): Fondo {
    return this.fondos.find((f) => f.unidadId === unidadId)!;
  }

  item(id: number): ItemPresupuestario {
    return this.items.find((i) => i.id === id)!;
  }

  concepto(id: number): ConceptoCobro {
    return this.conceptos().find((c) => c.id === id)!;
  }

  apoderado(id: number): Apoderado {
    return this.apoderados.find((a) => a.id === id)!;
  }

  apoderadoPorEmail(email: string | undefined): Apoderado {
    return this.apoderados.find((a) => a.email === email) ?? this.apoderados[0];
  }

  hijosDe(apoderadoId: number): BeneficiarioFinanzas[] {
    return this.beneficiarios.filter((b) => b.apoderadoId === apoderadoId);
  }

  aplicacionesDe(pagoId: number): (AplicacionPago & { cobro: CobroVista })[] {
    const cobros = new Map(this.cobrosVista().map((c) => [c.id, c]));
    return this.aplicaciones()
      .filter((a) => a.pagoId === pagoId)
      .map((a) => ({ ...a, cobro: cobros.get(a.cobroId)! }));
  }

  aprobacionesDe(movimientoId: number): Aprobacion[] {
    return this.aprobaciones().filter((a) => a.movimientoId === movimientoId);
  }

  /** Cómo se repartirá un pago entre los fondos al validarlo (R-FIN-07). */
  repartoPago(pagoId: number): RepartoFondo[] {
    return this.repartir(this.aplicaciones().filter((a) => a.pagoId === pagoId));
  }

  // ----- Cobros (etapa 2) -----

  /** Calcula los cobros que se generarían, sin guardarlos. */
  previsualizarCobros(s: SolicitudCobros): ResultadoCobros {
    const concepto = this.concepto(s.conceptoId);
    const existentes = new Set(
      this.cobros()
        .filter((c) => c.conceptoId === s.conceptoId && c.mes === s.mes && !c.anulado)
        .map((c) => c.beneficiarioId),
    );
    const resultado: ResultadoCobros = { cobros: [], omitidos: 0, conDescuento: 0, total: 0 };
    for (const b of this.beneficiarios.filter((x) => s.unidadIds.includes(x.unidadId))) {
      if (existentes.has(b.id)) {
        resultado.omitidos++;
        continue;
      }
      const beneficio = this.beneficioVigente(b.id, concepto.id, s.vence);
      const descuento = beneficio ? Math.round((concepto.monto * beneficio.porcentaje) / 100) : 0;
      if (descuento) resultado.conDescuento++;
      resultado.total += concepto.monto - descuento;
      resultado.cobros.push({
        beneficiarioId: b.id,
        conceptoId: concepto.id,
        mes: s.mes,
        montoBase: concepto.monto,
        descuento,
        monto: concepto.monto - descuento,
        vence: s.vence,
        beneficioId: beneficio?.id ?? null,
        anulado: false,
      });
    }
    return resultado;
  }

  generarCobros(s: SolicitudCobros): ResultadoCobros {
    const resultado = this.previsualizarCobros(s);
    this.cobros.update((lista) => [...lista, ...resultado.cobros.map((c) => ({ ...c, id: ++this.ids.cobro }))]);
    return resultado;
  }

  registrarBeneficio(b: Omit<Beneficio, 'id'>): void {
    this.beneficios.update((lista) => [...lista, { ...b, id: ++this.ids.beneficio }]);
  }

  registrarConcepto(c: Omit<ConceptoCobro, 'id'>): ConceptoCobro {
    const nuevo = { ...c, id: Math.max(...this.conceptos().map((x) => x.id)) + 1 };
    this.conceptos.update((lista) => [...lista, nuevo]);
    return nuevo;
  }

  // ----- Pagos (etapa 3) -----

  /** La familia informa un pago: queda «declarado» y los cobros no cambian hasta la validación (HU-02). */
  informarPago(s: SolicitudPago): Pago {
    const cobros = this.cobrosVista().filter((c) => s.cobroIds.includes(c.id));
    const pago: Pago = {
      id: ++this.ids.pago,
      apoderadoId: s.apoderadoId,
      medio: s.medio,
      fecha: s.fecha,
      monto: cobros.reduce((t, c) => t + c.saldo, 0),
      banco: s.banco,
      operacion: s.operacion,
      comprobante: s.comprobante,
      estado: 'declarado',
      motivoRechazo: null,
      revisadoPor: null,
      revisadoEl: null,
      registradoPor: null,
    };
    this.pagos.update((lista) => [...lista, pago]);
    this.aplicaciones.update((lista) => [
      ...lista,
      ...cobros.map((c) => ({ pagoId: pago.id, cobroId: c.id, monto: c.saldo })),
    ]);
    return pago;
  }

  /** Solo la Tesorería valida (R-FIN-01): el pago se reparte entre los fondos y genera los ingresos. */
  validarPago(pagoId: number, persona: string, fecha = HOY_DEMO): Movimiento[] {
    const pago = this.pagos().find((p) => p.id === pagoId);
    if (!pago || pago.estado !== 'declarado') return [];
    this.pagos.update((lista) =>
      lista.map((p) => (p.id === pagoId ? { ...p, estado: 'validado', revisadoPor: persona, revisadoEl: fecha } : p)),
    );
    const apoderado = this.apoderado(pago.apoderadoId).nombre;
    const nuevos = this.repartoPago(pagoId).map((r) =>
      this.nuevoMovimiento({
        tipo: 'ingreso',
        fecha,
        monto: r.monto,
        fondoId: r.fondoId,
        itemId: r.itemId,
        medio: pago.medio,
        descripcion: `Pago de ${apoderado}`,
        pagoId,
        registradoPor: persona,
      }),
    );
    this.movimientos.update((lista) => [...lista, ...nuevos]);
    return nuevos;
  }

  rechazarPago(pagoId: number, motivo: string, persona: string): void {
    this.pagos.update((lista) =>
      lista.map((p) =>
        p.id === pagoId
          ? { ...p, estado: 'rechazado', motivoRechazo: motivo, revisadoPor: persona, revisadoEl: HOY_DEMO }
          : p,
      ),
    );
  }

  // ----- Libro (etapa 1) -----

  registrarMovimiento(s: SolicitudMovimiento, persona: string): Movimiento {
    const m = this.nuevoMovimiento({ ...s, pagoId: null, registradoPor: persona });
    this.movimientos.update((lista) => [...lista, m]);
    return m;
  }

  darVistoBueno(movimientoId: number, persona: string): void {
    this.movimientos.update((lista) =>
      lista.map((m) => (m.id === movimientoId ? { ...m, vistoBuenoPor: persona, vistoBuenoEl: HOY_DEMO } : m)),
    );
  }

  solicitarAnulacion(movimientoId: number, motivo: string): void {
    this.movimientos.update((lista) =>
      lista.map((m) =>
        m.id === movimientoId ? { ...m, estado: 'anulacion-solicitada', motivoAnulacion: motivo } : m,
      ),
    );
  }

  /**
   * Registra la decisión de RG o de la Presidencia del Comité (R-FIN-04). Con las dos aprobaciones el
   * movimiento queda anulado; un rechazo lo devuelve a vigente.
   */
  decidirAnulacion(movimientoId: number, cargo: CargoAprobador, persona: string, aprueba: boolean): void {
    this.aprobaciones.update((lista) => [
      ...lista.filter((a) => !(a.movimientoId === movimientoId && a.cargo === cargo)),
      {
        id: ++this.ids.aprobacion,
        movimientoId,
        cargo,
        persona,
        decision: aprueba ? 'aprobada' : 'rechazada',
        fecha: HOY_DEMO,
      },
    ]);
    const decisiones = this.aprobacionesDe(movimientoId);
    const estado = !aprueba
      ? 'vigente'
      : decisiones.filter((a) => a.decision === 'aprobada').length === 2
        ? 'anulado'
        : 'anulacion-solicitada';
    this.movimientos.update((lista) =>
      lista.map((m) =>
        m.id === movimientoId ? { ...m, estado, motivoAnulacion: estado === 'vigente' ? null : m.motivoAnulacion } : m,
      ),
    );
    if (estado === 'vigente') {
      this.aprobaciones.update((lista) => lista.filter((a) => a.movimientoId !== movimientoId));
    }
  }

  // ----- Internos -----

  private beneficioVigente(beneficiarioId: number, conceptoId: number, fecha: string): Beneficio | undefined {
    return this.beneficios().find(
      (b) =>
        b.beneficiarioId === beneficiarioId &&
        (b.conceptoId === null || b.conceptoId === conceptoId) &&
        b.desde <= fecha &&
        (!b.hasta || b.hasta >= fecha),
    );
  }

  private repartir(aplicaciones: AplicacionPago[]): RepartoFondo[] {
    const partes = new Map<string, RepartoFondo>();
    const sumar = (fondoId: number, itemId: number, monto: number) => {
      if (!monto) return;
      const clave = `${fondoId}-${itemId}`;
      const actual = partes.get(clave);
      if (actual) actual.monto += monto;
      else partes.set(clave, { fondoId, fondo: this.fondo(fondoId).nombre, itemId, monto });
    };
    for (const a of aplicaciones) {
      const cobro = this.cobros().find((c) => c.id === a.cobroId)!;
      const concepto = this.concepto(cobro.conceptoId);
      const unidad = this.fondoDeUnidad(this.beneficiario(cobro.beneficiarioId).unidadId);
      const paraUnidad = Math.round((a.monto * concepto.porcentajeUnidad) / 100);
      sumar(unidad.id, concepto.itemId, paraUnidad);
      sumar(1, concepto.itemId, a.monto - paraUnidad);
    }
    return [...partes.values()].sort((a, b) => a.fondoId - b.fondoId);
  }

  private nuevoMovimiento(
    d: Omit<Movimiento, 'id' | 'periodoId' | 'folio' | 'vistoBuenoPor' | 'vistoBuenoEl' | 'estado' | 'motivoAnulacion'>,
  ): Movimiento {
    const folio = Math.max(0, ...this.movimientos().filter((m) => m.tipo === d.tipo).map((m) => m.folio)) + 1;
    return {
      ...d,
      id: ++this.ids.movimiento,
      periodoId: this.periodo.id,
      folio,
      vistoBuenoPor: null,
      vistoBuenoEl: null,
      estado: 'vigente',
      motivoAnulacion: null,
    };
  }

  /** Arma un año de operación verosímil: cobros, pagos validados, egresos y algunos casos pendientes. */
  private sembrar(): void {
    const acta3 = 'Acta del Consejo N° 3, 14-04-2026';
    this.registrarBeneficio({ beneficiarioId: 5, tipo: 'hermanos', porcentaje: 20, conceptoId: 2, desde: '2026-04-01', hasta: null, acta: acta3 });
    this.registrarBeneficio({ beneficiarioId: 10, tipo: 'hermanos', porcentaje: 20, conceptoId: 2, desde: '2026-04-01', hasta: null, acta: acta3 });
    this.registrarBeneficio({ beneficiarioId: 13, tipo: 'beca', porcentaje: 50, conceptoId: null, desde: '2026-06-01', hasta: '2027-03-31', acta: 'Acta del Consejo N° 5, 09-06-2026' });

    const todas = this.unidades.map((u) => u.id);
    this.generarCobros({ conceptoId: 1, unidadIds: todas, mes: null, vence: '2026-04-30' });
    const meses = ['2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    for (const mes of meses) this.generarCobros({ conceptoId: 2, unidadIds: todas, mes, vence: `${mes}-10` });
    this.generarCobros({ conceptoId: 3, unidadIds: [3, 4], mes: null, vence: '2026-12-15' });

    // Hasta qué mes pagó cada familia (por id de apoderado); las demás pagaron todo hasta noviembre.
    const pagaHasta: Record<number, string> = { 1: '2026-10', 2: '2026-10', 5: '2026-09', 9: '2026-08', 12: '2026-10', 16: '2026-07' };
    const sinInscripcion = new Set([16]);
    const efectivo = new Set([2, 7, 14]);
    const pagoValidado = (apoderadoId: number, cobros: CobroVista[], fecha: string) => {
      if (!cobros.length) return;
      const p = this.informarPago({
        apoderadoId,
        cobroIds: cobros.map((c) => c.id),
        medio: efectivo.has(apoderadoId) ? 'efectivo' : 'transferencia',
        fecha,
        banco: efectivo.has(apoderadoId) ? null : 'BancoEstado',
        operacion: efectivo.has(apoderadoId) ? null : String(40_000_000 + this.ids.pago * 7919),
        comprobante: efectivo.has(apoderadoId) ? null : `comprobante-${this.ids.pago + 1}.pdf`,
      });
      this.validarPago(p.id, TESORERIA_DEMO, sumarDias(fecha, 2));
    };

    for (const a of this.apoderados) {
      const hijos = this.hijosDe(a.id).map((h) => h.id);
      const deLaFamilia = () => this.cobrosVista().filter((c) => hijos.includes(c.beneficiarioId));
      if (!sinInscripcion.has(a.id)) {
        pagoValidado(a.id, deLaFamilia().filter((c) => c.conceptoId === 1), '2026-04-12');
      }
      for (const mes of meses) {
        if (mes > (pagaHasta[a.id] ?? '2026-11')) break;
        pagoValidado(a.id, deLaFamilia().filter((c) => c.conceptoId === 2 && c.mes === mes), `${mes}-06`);
      }
    }

    // Egresos e ingresos registrados por la Tesorería durante el período.
    const manual: (SolicitudMovimiento & { vb: boolean })[] = [
      { tipo: 'egreso', fecha: '2026-04-20', monto: 468_000, fondoId: 1, itemId: 6, medio: 'transferencia', descripcion: 'Registro Institucional 2026 en la AGSCH', vb: true },
      { tipo: 'egreso', fecha: '2026-05-16', monto: 38_500, fondoId: 5, itemId: 8, medio: 'transferencia', descripcion: 'Materiales de programa de la Tropa', vb: true },
      { tipo: 'egreso', fecha: '2026-06-22', monto: 60_000, fondoId: 1, itemId: 7, medio: 'transferencia', descripcion: 'Curso de formación inicial (2 dirigentes)', vb: true },
      { tipo: 'ingreso', fecha: '2026-07-12', monto: 132_000, fondoId: 5, itemId: 4, medio: 'efectivo', descripcion: 'Venta de completos de la Tropa', vb: false },
      { tipo: 'egreso', fecha: '2026-08-03', monto: 27_900, fondoId: 3, itemId: 8, medio: 'efectivo', descripcion: 'Gas y víveres para la salida de la Manada', vb: true },
      { tipo: 'ingreso', fecha: '2026-09-05', monto: 100_000, fondoId: 1, itemId: 5, medio: 'transferencia', descripcion: 'Donación de la parroquia', vb: false },
      { tipo: 'egreso', fecha: '2026-09-18', monto: 45_000, fondoId: 1, itemId: 10, medio: 'transferencia', descripcion: 'Reparación de carpas', vb: true },
      { tipo: 'egreso', fecha: '2026-10-25', monto: 19_800, fondoId: 2, itemId: 8, medio: 'transferencia', descripcion: 'Materiales de la Bandada', vb: true },
      { tipo: 'ingreso', fecha: '2026-11-15', monto: 85_000, fondoId: 4, itemId: 4, medio: 'transferencia', descripcion: 'Rifa de la Compañía', vb: false },
      { tipo: 'ingreso', fecha: '2026-11-15', monto: 85_000, fondoId: 4, itemId: 4, medio: 'transferencia', descripcion: 'Rifa de la Compañía', vb: false },
      { tipo: 'egreso', fecha: '2026-11-22', monto: 150_000, fondoId: 1, itemId: 8, medio: 'transferencia', descripcion: 'Reserva del sitio de campamento en Lago Rapel', vb: false },
      { tipo: 'egreso', fecha: '2026-11-26', monto: 96_000, fondoId: 5, itemId: 8, medio: 'transferencia', descripcion: 'Bus para la excursión al Cajón del Maipo', vb: false },
    ];
    for (const m of manual) {
      const nuevo = this.registrarMovimiento(m, TESORERIA_DEMO);
      if (m.vb) this.darVistoBueno(nuevo.id, RG_DEMO);
    }
    this.movimientos.update((lista) =>
      lista.map((m) => (m.vistoBuenoPor ? { ...m, vistoBuenoEl: sumarDias(m.fecha, 1) } : m)),
    );

    // La rifa quedó registrada dos veces: la Tesorería pidió anular la segunda y RG ya aprobó.
    const duplicado = this.movimientos().filter((m) => m.descripcion === 'Rifa de la Compañía').at(-1)!;
    const original = this.movimientos().find((m) => m.descripcion === 'Rifa de la Compañía')!;
    this.renumerar();
    this.solicitarAnulacion(duplicado.id, `Registrado dos veces; duplica el ingreso del ${original.fecha.split('-').reverse().join('-')}.`);
    this.decidirAnulacion(duplicado.id, 'responsable-grupo', RG_DEMO, true);
    this.aprobaciones.update((l) => l.map((a) => ({ ...a, fecha: '2026-11-27' })));

    // Pagos informados que esperan validación, y uno rechazado.
    // Carolina informó la cuota de noviembre de sus dos hijos; la excursión de Antonia sigue por pagar (para la demo del Portal).
    const carolina = this.cobrosVista().filter(
      (c) => [5, 10].includes(c.beneficiarioId) && c.conceptoId === 2 && c.mes === '2026-11' && c.saldo > 0,
    );
    this.informarPago({ apoderadoId: 1, cobroIds: carolina.map((c) => c.id), medio: 'transferencia', fecha: '2026-11-28', banco: 'Banco de Chile', operacion: '58213377', comprobante: 'transferencia-noviembre.jpg' });
    const paulina = this.cobrosVista().filter((c) => c.beneficiarioId === 1 && c.conceptoId === 2 && c.mes === '2026-11');
    this.informarPago({ apoderadoId: 2, cobroIds: paulina.map((c) => c.id), medio: 'efectivo', fecha: '2026-11-27', banco: null, operacion: null, comprobante: null });
    const familia5 = this.hijosDe(5).map((h) => h.id);
    const atrasados = this.cobrosVista().filter((c) => familia5.includes(c.beneficiarioId) && c.conceptoId === 2 && (c.mes === '2026-10' || c.mes === '2026-11'));
    const rechazado = this.informarPago({ apoderadoId: 5, cobroIds: atrasados.map((c) => c.id), medio: 'transferencia', fecha: '2026-11-20', banco: 'Banco Santander', operacion: '00912834', comprobante: 'pago-octubre.png' });
    this.rechazarPago(rechazado.id, 'El comprobante muestra una transferencia a otra cuenta. Revisa los datos de la cuenta del grupo.', TESORERIA_DEMO);
    this.pagos.update((l) => l.map((p) => (p.id === rechazado.id ? { ...p, revisadoEl: '2026-11-21' } : p)));
    this.informarPago({ apoderadoId: 5, cobroIds: atrasados.map((c) => c.id), medio: 'transferencia', fecha: '2026-11-29', banco: 'Banco Santander', operacion: '00915561', comprobante: 'pago-octubre-noviembre.png' });
  }

  /** Ordena los folios por fecha, como quedarían en el libro. */
  private renumerar(): void {
    const ordenados = [...this.movimientos()].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
    const contador = { ingreso: 0, egreso: 0 };
    const folios = new Map(ordenados.map((m) => [m.id, ++contador[m.tipo]]));
    this.movimientos.update((lista) => lista.map((m) => ({ ...m, folio: folios.get(m.id)! })));
  }
}

function sumarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const fecha = new Date(a, m - 1, d + dias);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}
