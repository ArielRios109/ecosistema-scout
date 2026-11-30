import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Auth } from '../../core/auth/auth';
import { Modulo, puedeVerModulo } from '../../core/auth/permisos';
import { Evento } from '../eventos/eventos.models';
import { EventosService } from '../eventos/eventos.service';
import { ResumenInicio } from './inicio.models';

/** Alerta del inicio: cuántos casos hay y, si la persona puede entrar al módulo, el enlace al listado ya filtrado. */
export interface Alerta {
  cantidad: number;
  texto: string;
  icono: string;
  grave: boolean;
  enlace: string;
  parametros?: Record<string, string | number>;
  modulo: Modulo;
}

/** Una unidad está "cerca del cupo" cuando le quedan 4 lugares o menos (28 de 32 con la regla por defecto). */
export function cercaDelCupo(u: { activos: number; maximo: number }): boolean {
  return u.activos >= u.maximo - 4;
}

/**
 * Resumen y alertas según el rol. Lo comparten el inicio y la campana de la barra, así ambos muestran lo mismo.
 */
@Injectable({ providedIn: 'root' })
export class ResumenInicioService {
  private readonly http = inject(HttpClient);
  private readonly eventos = inject(EventosService);
  private readonly auth = inject(Auth);

  readonly resumen = signal<ResumenInicio | null>(null);
  /** Eventos de los próximos 15 días (los del Art. 71). */
  readonly proximos = signal<Evento[]>([]);

  cargar(): void {
    this.http.get<ResumenInicio>('/api/base/inicio').subscribe((r) => this.resumen.set(r));
    if (puedeVerModulo(this.auth.usuario()?.roles ?? [], 'eventos')) {
      this.eventos.proximos(14, 50).subscribe((e) => this.proximos.set(e));
    }
  }

  readonly alertas = computed<Alerta[]>(() => {
    const r = this.resumen();
    if (!r) return [];
    const unidad: Record<string, number> = r.miembros?.unidadId
      ? { unidadId: r.miembros.unidadId }
      : {};
    const alertas: Alerta[] = [];
    const m = r.miembros;
    if (m) {
      const sobreElCupo = m.unidades.filter((u) => u.activos > u.maximo).length;
      const unidadesCerca = m.unidades.filter(
        (u) => cercaDelCupo(u) && u.activos <= u.maximo,
      ).length;
      alertas.push(
        {
          cantidad: m.sobreEdadMaxima,
          texto: m.sobreEdadMaxima === 1 ? 'supera la edad máxima' : 'superan la edad máxima',
          icono: 'block',
          grave: true,
          enlace: '/miembros/beneficiarios',
          parametros: { aviso: 'edad-maxima', ...unidad },
          modulo: 'miembros',
        },
        {
          cantidad: m.egresos,
          texto: 'en edad de egreso',
          icono: 'school',
          grave: false,
          enlace: '/miembros/beneficiarios',
          parametros: { aviso: 'egreso', ...unidad },
          modulo: 'miembros',
        },
        {
          cantidad: m.fichasDesactualizadas,
          texto:
            m.fichasDesactualizadas === 1
              ? 'ficha médica con más de 3 meses'
              : 'fichas médicas con más de 3 meses',
          icono: 'tali:ficha-medica',
          grave: false,
          enlace: '/miembros/beneficiarios',
          parametros: { aviso: 'ficha-desactualizada', ...unidad },
          modulo: 'miembros',
        },
        {
          cantidad: m.certificadosPendientes,
          texto:
            m.certificadosPendientes === 1
              ? 'dirigente con certificados faltantes o vencidos'
              : 'dirigentes con certificados faltantes o vencidos',
          icono: 'assignment_late',
          grave: false,
          enlace: '/miembros/voluntarios',
          parametros: { certificados: 'pendientes' },
          modulo: 'miembros',
        },
        {
          cantidad: m.imagenPendiente,
          texto: 'sin autorización de imagen y voz vigente',
          icono: 'no_photography',
          grave: false,
          enlace: '/miembros/beneficiarios',
          parametros: { aviso: 'imagen-pendiente', ...unidad },
          modulo: 'miembros',
        },
        {
          cantidad: sobreElCupo,
          texto:
            sobreElCupo === 1 ? 'unidad sobre el cupo máximo' : 'unidades sobre el cupo máximo',
          icono: 'tali:unidades',
          grave: true,
          enlace: '/miembros/unidades',
          modulo: 'miembros',
        },
        {
          cantidad: unidadesCerca,
          texto: `${unidadesCerca === 1 ? 'unidad cerca' : 'unidades cerca'} del cupo máximo`,
          icono: 'tali:unidades',
          grave: false,
          enlace: '/miembros/unidades',
          modulo: 'miembros',
        },
      );
    }
    if (r.inventario) {
      alertas.push({
        cantidad: r.inventario.prestamosVencidos,
        texto: r.inventario.prestamosVencidos === 1 ? 'préstamo vencido' : 'préstamos vencidos',
        icono: 'tali:prestamos',
        grave: true,
        enlace: '/inventario/prestamos',
        parametros: { estado: 'vencidos' },
        modulo: 'inventario',
      });
      const inv = r.inventario;
      alertas.push(
        {
          cantidad: inv.pereciblesPorVencer,
          texto:
            inv.pereciblesPorVencer === 1
              ? 'perecible vencido o por vencer'
              : 'perecibles vencidos o por vencer',
          icono: 'event_busy',
          grave: true,
          enlace: '/inventario/bienes',
          parametros: { alerta: 'vencimiento' },
          modulo: 'inventario',
        },
        {
          cantidad: inv.stockBajo,
          texto:
            inv.stockBajo === 1
              ? 'consumible bajo el stock mínimo'
              : 'consumibles bajo el stock mínimo',
          icono: 'production_quantity_limits',
          grave: false,
          enlace: '/inventario/bienes',
          parametros: { alerta: 'stock' },
          modulo: 'inventario',
        },
        {
          cantidad: inv.reservasProximas,
          texto:
            inv.reservasProximas === 1
              ? 'reserva de material esta semana'
              : 'reservas de material esta semana',
          icono: 'event_available',
          grave: false,
          enlace: '/inventario/reservas',
          modulo: 'inventario',
        },
      );
    }
    const porInformar = this.proximos().filter((e) => e.aviso && e.puedeEditar).length;
    alertas.push({
      cantidad: porInformar,
      texto:
        porInformar === 1
          ? 'salida en menos de 15 días: infórmala al distrito (Art. 71)'
          : 'salidas en menos de 15 días: infórmalas al distrito (Art. 71)',
      icono: 'campaign',
      grave: false,
      enlace: '/eventos',
      modulo: 'eventos',
    });
    return alertas.filter((a) => a.cantidad > 0);
  });
}
