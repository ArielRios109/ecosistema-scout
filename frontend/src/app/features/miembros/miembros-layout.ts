import { Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icono } from '../../shared/icono/icono';
import { EncabezadoPagina } from '../../shared/encabezado-pagina/encabezado-pagina';
import { TarjetaResumen, TarjetasResumen } from '../../shared/tarjetas-resumen/tarjetas-resumen';
import { ResumenInicioService } from '../inicio/resumen-inicio.service';

/** Estructura del módulo Miembros: título y pestañas de navegación (cada pestaña es una ruta). */
@Component({
  selector: 'app-miembros-layout',
  imports: [
    EncabezadoPagina,
    TarjetasResumen,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatTabsModule,
    Icono,
  ],
  template: `
    <app-encabezado-pagina
      titulo="Miembros"
      descripcion="Beneficiarios, unidades, apoderados y voluntarios del grupo."
    />
    @if (tarjetas().length) {
      <app-tarjetas-resumen [tarjetas]="tarjetas()" />
    }

    <nav mat-tab-nav-bar [tabPanel]="panel" class="mt-2 mb-3" aria-label="Secciones de Miembros">
      @for (pestana of pestanas; track pestana.ruta) {
        <a
          mat-tab-link
          [routerLink]="pestana.ruta"
          routerLinkActive
          #rla="routerLinkActive"
          [active]="rla.isActive"
        >
          <app-icono class="icono-pestana" [nombre]="pestana.icono" />
          {{ pestana.etiqueta }}
        </a>
      }
    </nav>
    <mat-tab-nav-panel #panel>
      <router-outlet />
    </mat-tab-nav-panel>
  `,
})
export class MiembrosLayout {
  private readonly resumen = inject(ResumenInicioService).resumen;

  /** Cifras del alcance de quien consulta (un RU ve las de su unidad). */
  protected readonly tarjetas = computed<TarjetaResumen[]>(() => {
    const m = this.resumen()?.miembros;
    if (!m) return [];
    return [
      {
        cantidad: m.beneficiariosActivos,
        etiqueta: 'Beneficiarios activos',
        icono: 'person',
        enlace: '/miembros/beneficiarios',
      },
      {
        cantidad: m.unidades.filter((u) => u.activos > u.maximo).length,
        etiqueta: 'Unidades sobre el cupo',
        icono: 'groups',
        enlace: '/miembros/unidades',
        alerta: true,
      },
      {
        cantidad: m.fichasDesactualizadas,
        etiqueta: 'Fichas médicas vencidas',
        icono: 'medical_information',
        enlace: '/miembros/beneficiarios',
        parametros: { aviso: 'ficha-desactualizada' },
        alerta: true,
      },
    ];
  });

  protected readonly pestanas = [
    { ruta: 'beneficiarios', etiqueta: 'Beneficiarios', icono: 'person' },
    { ruta: 'unidades', etiqueta: 'Unidades y patrullas', icono: 'tali:unidades' },
    { ruta: 'apoderados', etiqueta: 'Apoderados', icono: 'family_restroom' },
    { ruta: 'voluntarios', etiqueta: 'Voluntarios', icono: 'volunteer_activism' },
  ];
}
