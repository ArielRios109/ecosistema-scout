import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Auth } from '../../core/auth/auth';
import { Modulo, puedeVerModulo } from '../../core/auth/permisos';
import { aFechaIso, desdeFechaIso } from '../../core/i18n/fechas';
import { Prestamo, Reserva } from '../inventario/inventario.models';
import { InventarioService } from '../inventario/inventario.service';
import { ResumenInicioService } from '../inicio/resumen-inicio.service';

export type TipoNotificacion = 'actividades' | 'salidas' | 'prestamos' | 'inventario' | 'miembros';

export interface Notificacion {
  /** Identificador estable: si el dato cambia (otra cantidad, otra fecha), vuelve a quedar sin leer. */
  id: string;
  tipo: TipoNotificacion;
  icono: string;
  titulo: string;
  detalle: string;
  /** Fecha a la que se refiere (vencimiento, inicio de la actividad...). Sin fecha = pendiente hoy. */
  fecha: Date | null;
  enlace: string;
  parametros?: Record<string, string | number>;
  /** Requiere atención pronto (se destaca en rojo). */
  urgente?: boolean;
}

/** Tipos con su ícono y colores del tema, en el orden de los filtros. */
export const TIPOS_NOTIFICACION: Record<
  TipoNotificacion,
  { etiqueta: string; icono: string; fondo: string; texto: string }
> = {
  actividades: {
    etiqueta: 'Actividades',
    icono: 'calendar_month',
    fondo: 'var(--mat-sys-primary-container)',
    texto: 'var(--mat-sys-on-primary-container)',
  },
  salidas: {
    etiqueta: 'Salidas',
    icono: 'campaign',
    fondo: 'var(--mat-sys-tertiary-container)',
    texto: 'var(--mat-sys-on-tertiary-container)',
  },
  prestamos: {
    etiqueta: 'Préstamos',
    icono: 'outbox',
    fondo: 'var(--mat-sys-secondary-container)',
    texto: 'var(--mat-sys-on-secondary-container)',
  },
  inventario: {
    etiqueta: 'Inventario',
    icono: 'inventory_2',
    fondo: 'var(--mat-sys-secondary-container)',
    texto: 'var(--mat-sys-on-secondary-container)',
  },
  miembros: {
    etiqueta: 'Miembros',
    icono: 'groups',
    fondo: 'var(--mat-sys-surface-container-highest)',
    texto: 'var(--mat-sys-on-surface-variant)',
  },
};

const DIA = 86_400_000;
const hoy = () => new Date(new Date().setHours(0, 0, 0, 0));
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * Centro de notificaciones de la campana. Se arma con datos que la API ya entrega según el rol y el alcance
 * de cada persona (resumen del inicio, próximos eventos, préstamos y reservas). Lo leído se guarda por
 * usuario en el navegador; no hay cambios en la base de datos.
 */
@Injectable({ providedIn: 'root' })
export class CentroNotificaciones {
  private readonly auth = inject(Auth);
  private readonly resumen = inject(ResumenInicioService);
  private readonly inventario = inject(InventarioService);

  private readonly prestamos = signal<Prestamo[]>([]);
  private readonly reservas = signal<Reserva[]>([]);
  private readonly leidas = signal<Set<string>>(new Set());

  private readonly clave = computed(() => {
    const id = this.auth.usuario()?.id;
    return id ? `tali.notificaciones.leidas.${id}` : null;
  });

  constructor() {
    // Al cambiar de cuenta se cargan sus notificaciones leídas.
    effect(() => {
      const clave = this.clave();
      const guardadas = clave ? localStorage.getItem(clave) : null;
      this.leidas.set(new Set(guardadas ? (JSON.parse(guardadas) as string[]) : []));
    });
  }

  private puede(modulo: Modulo): boolean {
    return puedeVerModulo(this.auth.usuario()?.roles ?? [], modulo);
  }

  /** Vuelve a pedir los datos (al entrar y al cambiar de pantalla). */
  cargar(): void {
    this.resumen.cargar();
    if (this.puede('inventario')) {
      this.inventario
        .prestamos({ estado: 'activos', tamano: 100 })
        .subscribe((p) => this.prestamos.set(p.elementos));
      this.inventario.reservas().subscribe((r) => this.reservas.set(r));
    }
  }

  readonly todas = computed<Notificacion[]>(() => {
    const lista: Notificacion[] = [];
    const r = this.resumen.resumen();
    const ahora = new Date();
    const manana = aFechaIso(new Date(hoy().getTime() + DIA));

    // Actividades de los próximos 7 días y salidas que hay que informar al distrito (Art. 65).
    for (const e of this.resumen.proximos()) {
      const inicio = new Date(e.inicio);
      if (inicio.getTime() - ahora.getTime() <= 7 * DIA) {
        lista.push({
          id: `actividad:${e.id}:${e.inicio}`,
          tipo: 'actividades',
          icono: 'event',
          titulo: e.titulo,
          detalle: e.lugar ? `Próxima actividad en ${e.lugar}` : 'Próxima actividad',
          fecha: inicio,
          enlace: '/eventos',
        });
      }
      if (e.aviso && e.puedeEditar) {
        lista.push({
          id: `art65:${e.id}:${e.inicio}`,
          tipo: 'salidas',
          icono: 'campaign',
          titulo: `Informa la salida "${e.titulo}"`,
          detalle: e.aviso,
          fecha: inicio,
          enlace: '/eventos',
          urgente: true,
        });
      }
    }

    // Préstamos vencidos y los que vencen en los próximos 3 días.
    for (const p of this.prestamos()) {
      const vence = desdeFechaIso(p.fechaDevolucionEsperada);
      const dias = Math.round((vence.getTime() - hoy().getTime()) / DIA);
      if (p.vencido || dias <= 3) {
        lista.push({
          id: `prestamo:${p.id}:${p.fechaDevolucionEsperada}`,
          tipo: 'prestamos',
          icono: p.vencido ? 'assignment_late' : 'assignment_return',
          titulo: `${p.cantidad} × ${p.bien}`,
          detalle: p.vencido
            ? `Préstamo vencido: ${p.destinatario} debía devolverlo`
            : `${p.destinatario} debe devolverlo pronto`,
          fecha: vence,
          enlace: '/inventario/prestamos',
          urgente: p.vencido,
        });
      }
    }

    // Reservas de material que empiezan mañana.
    for (const res of this.reservas().filter((x) => x.fechaDesde === manana)) {
      lista.push({
        id: `reserva:${res.id}`,
        tipo: 'inventario',
        icono: 'event_available',
        titulo: `Reserva de ${res.cantidad} × ${res.bien}`,
        detalle: `Para "${res.actividad}", desde mañana`,
        fecha: desdeFechaIso(res.fechaDesde),
        enlace: '/inventario/reservas',
      });
    }

    const inv = r?.inventario;
    if (inv?.pereciblesPorVencer) {
      lista.push({
        id: `perecibles:${inv.pereciblesPorVencer}`,
        tipo: 'inventario',
        icono: 'event_busy',
        titulo: plural(inv.pereciblesPorVencer, 'perecible por vencer', 'perecibles por vencer'),
        detalle: 'Revisa las fechas de vencimiento del material',
        fecha: null,
        enlace: '/inventario/bienes',
        parametros: { alerta: 'vencimiento' },
        urgente: true,
      });
    }
    if (inv?.stockBajo) {
      lista.push({
        id: `stock:${inv.stockBajo}`,
        tipo: 'inventario',
        icono: 'production_quantity_limits',
        titulo: plural(inv.stockBajo, 'consumible bajo el mínimo', 'consumibles bajo el mínimo'),
        detalle: 'Conviene reponer antes de la próxima actividad',
        fecha: null,
        enlace: '/inventario/bienes',
        parametros: { alerta: 'stock' },
      });
    }

    // Pendientes de Miembros, con el mismo alcance que el inicio (un RU ve los de su unidad).
    const m = r?.miembros;
    if (m && this.puede('miembros')) {
      const unidad: Record<string, number> = m.unidadId ? { unidadId: m.unidadId } : {};
      const pendientes: [
        number,
        string,
        string,
        string,
        Record<string, string | number>,
        boolean,
      ][] = [
        [
          m.certificadosPendientes,
          'dirigente con certificados pendientes',
          'dirigentes con certificados pendientes',
          'badge',
          {},
          true,
        ],
        [
          m.sinFicha,
          'beneficiario sin ficha médica',
          'beneficiarios sin ficha médica',
          'medical_information',
          { aviso: 'sin-ficha', ...unidad },
          true,
        ],
        [
          m.fichasDesactualizadas,
          'ficha médica por actualizar',
          'fichas médicas por actualizar',
          'update',
          { aviso: 'ficha-desactualizada', ...unidad },
          false,
        ],
        [
          m.imagenPendiente,
          'autorización de imagen pendiente',
          'autorizaciones de imagen pendientes',
          'no_photography',
          { aviso: 'imagen-pendiente', ...unidad },
          false,
        ],
        [
          m.egresos,
          'beneficiario en edad de egreso',
          'beneficiarios en edad de egreso',
          'school',
          { aviso: 'egreso', ...unidad },
          false,
        ],
      ];
      for (const [cantidad, uno, varios, icono, parametros, urgente] of pendientes) {
        if (!cantidad) continue;
        const certificados = icono === 'badge';
        lista.push({
          id: `miembros:${icono}:${cantidad}`,
          tipo: 'miembros',
          icono,
          titulo: plural(cantidad, uno, varios),
          detalle: certificados
            ? 'Inhabilidades o antecedentes faltantes o vencidos'
            : 'Abre el listado ya filtrado',
          fecha: null,
          enlace: certificados ? '/miembros/voluntarios' : '/miembros/beneficiarios',
          parametros: certificados ? { certificados: 'pendientes' } : parametros,
          urgente,
        });
      }
    }

    // El apoderado: fichas de sus hijos que faltan o hay que actualizar.
    for (const b of r?.misBeneficiarios ?? []) {
      if (b.estadoFicha === 'al-dia') continue;
      lista.push({
        id: `ficha-hijo:${b.id}:${b.estadoFicha}`,
        tipo: 'miembros',
        icono: 'medical_information',
        titulo: `Ficha médica de ${b.nombre}`,
        detalle:
          b.estadoFicha === 'sin-ficha'
            ? 'Falta completarla y dar tu consentimiento'
            : 'Pasó su vigencia: revísala y actualízala',
        fecha: null,
        enlace: `/ficha-medica/${b.id}`,
        urgente: b.estadoFicha === 'sin-ficha',
      });
    }

    return lista;
  });

  readonly sinLeer = computed(() => this.todas().filter((n) => !this.leidas().has(n.id)).length);

  leida(n: Notificacion): boolean {
    return this.leidas().has(n.id);
  }

  marcarLeida(n: Notificacion): void {
    this.guardar(new Set([...this.leidas(), n.id]));
  }

  marcarTodas(): void {
    this.guardar(new Set([...this.leidas(), ...this.todas().map((n) => n.id)]));
  }

  /** Guarda solo las que siguen existiendo, para que la lista no crezca sin fin. */
  private guardar(leidas: Set<string>): void {
    const vigentes = new Set(this.todas().map((n) => n.id));
    const limpias = new Set([...leidas].filter((id) => vigentes.has(id)));
    this.leidas.set(limpias);
    const clave = this.clave();
    if (clave) localStorage.setItem(clave, JSON.stringify([...limpias]));
  }
}
