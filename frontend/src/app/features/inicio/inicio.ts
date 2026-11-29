import { Component, computed, inject } from '@angular/core';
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
import { etiquetaRama } from '../miembros/miembros.models';
import { cercaDelCupo, ResumenInicioService } from './resumen-inicio.service';

/** Inicio con un resumen (lo carga la barra al navegar, junto con la campana) según el rol: cifras, cupos por unidad, alertas con acceso directo y, para apoderados, sus beneficiarios. */
@Component({
  selector: 'app-inicio',
  imports: [RouterLink, MatCardModule, MatIconModule, MatButtonModule, MatProgressBarModule, Icono],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio {
  private readonly datos = inject(ResumenInicioService);
  protected readonly auth = inject(Auth);

  protected readonly resumen = this.datos.resumen;
  private readonly proximos = this.datos.proximos;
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
  protected readonly cercaDelCupo = cercaDelCupo;

  protected readonly alertas = this.datos.alertas;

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

  protected puedeEntrar(modulo: Modulo): boolean {
    return puedeVerModulo(this.auth.usuario()?.roles ?? [], modulo);
  }

  protected porcentaje(activos: number, maximo: number): number {
    return Math.min(100, Math.round((activos / maximo) * 100));
  }
}
