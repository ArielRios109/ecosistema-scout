import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { Modulo, puedeVerModulo } from '../../core/auth/permisos';
import { formatearFecha } from '../../core/i18n/fechas';
import { Icono } from '../../shared/icono/icono';
import { hora, tituloDia } from '../eventos/calendario';
import { Evento, tipoEvento } from '../eventos/eventos.models';
import { EventosService } from '../eventos/eventos.service';
import { etiquetaRama } from '../miembros/miembros.models';
import { ResumenInicio } from './inicio.models';

/** Alerta del inicio: cuántos casos hay y, si la persona puede entrar al módulo, el enlace al listado ya filtrado. */
interface Alerta {
  cantidad: number;
  texto: string;
  icono: string;
  grave: boolean;
  enlace: string;
  parametros?: Record<string, string | number>;
  modulo: Modulo;
}

/** Inicio con un resumen según el rol: cifras, cupos por unidad, alertas con acceso directo y, para apoderados, sus beneficiarios. */
@Component({
  selector: 'app-inicio',
  imports: [RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatProgressBarModule, Icono],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly eventos = inject(EventosService);
  protected readonly auth = inject(Auth);

  protected readonly resumen = signal<ResumenInicio | null>(null);
  /** Eventos de los próximos 15 días (los del Art. 65); la tarjeta muestra los de 14 días. */
  private readonly proximos = signal<Evento[]>([]);
  protected readonly tipoEvento = tipoEvento;
  protected readonly hora = hora;

  protected readonly proximasActividades = computed(() => {
    const limite = new Date(new Date().setHours(0, 0, 0, 0) + 15 * 86_400_000);
    return this.proximos()
      .filter((e) => new Date(e.inicio) < limite)
      .slice(0, 5);
  });

  protected diaEvento(e: Evento): string {
    return tituloDia(new Date(e.inicio));
  }
  protected readonly etiquetaRama = etiquetaRama;
  protected readonly fecha = formatearFecha;
  /** Una unidad se marca "cerca del cupo" cuando le quedan 4 lugares o menos (28 de 32 con la regla por defecto). */
  protected cercaDelCupo(u: { activos: number; maximo: number }): boolean {
    return u.activos >= u.maximo - 4;
  }

  protected readonly alertas = computed<Alerta[]>(() => {
    const r = this.resumen();
    if (!r) return [];
    const unidad: Record<string, number> = r.miembros?.unidadId
      ? { unidadId: r.miembros.unidadId }
      : {};
    const alertas: Alerta[] = [];
    const m = r.miembros;
    if (m) {
      const sobreElCupo = m.unidades.filter((u) => u.activos > u.maximo).length;
      const cercaDelCupo = m.unidades.filter(
        (u) => this.cercaDelCupo(u) && u.activos <= u.maximo,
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
          cantidad: cercaDelCupo,
          texto: `${cercaDelCupo === 1 ? 'unidad cerca' : 'unidades cerca'} del cupo máximo`,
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
          ? 'salida en menos de 15 días: infórmala al distrito (Art. 65)'
          : 'salidas en menos de 15 días: infórmalas al distrito (Art. 65)',
      icono: 'campaign',
      grave: false,
      enlace: '/eventos',
      modulo: 'eventos',
    });
    return alertas.filter((a) => a.cantidad > 0);
  });

  /** Nada que mostrar: por ejemplo, un rol sin módulos listos todavía. */
  protected readonly vacio = computed(() => {
    const r = this.resumen();
    return (
      !!r &&
      !r.miembros &&
      !r.inventario &&
      !r.usuarios &&
      !r.misBeneficiarios?.length &&
      !r.finanzasProximamente
    );
  });

  ngOnInit(): void {
    this.http.get<ResumenInicio>('/api/base/inicio').subscribe((r) => this.resumen.set(r));
    if (this.puedeEntrar('eventos')) {
      this.eventos.proximos(14, 50).subscribe((e) => this.proximos.set(e));
    }
  }

  protected puedeEntrar(modulo: Modulo): boolean {
    return puedeVerModulo(this.auth.usuario()?.roles ?? [], modulo);
  }

  protected porcentaje(activos: number, maximo: number): number {
    return Math.min(100, Math.round((activos / maximo) * 100));
  }
}
