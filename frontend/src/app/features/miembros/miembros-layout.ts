import { Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icono } from '../../shared/icono/icono';
import { EncabezadoPagina } from '../../shared/encabezado-pagina/encabezado-pagina';

/** Estructura del módulo Miembros: título y pestañas de navegación (cada pestaña es una ruta). */
@Component({
  selector: 'app-miembros-layout',
  imports: [EncabezadoPagina, RouterOutlet, RouterLink, RouterLinkActive, MatTabsModule, Icono],
  template: `
    <app-encabezado-pagina
      titulo="Miembros"
      descripcion="Beneficiarios, unidades, apoderados y voluntarios del grupo."
    />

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
  protected readonly pestanas = [
    { ruta: 'beneficiarios', etiqueta: 'Beneficiarias y beneficiarios', icono: 'person' },
    { ruta: 'unidades', etiqueta: 'Unidades y subgrupos', icono: 'tali:unidades' },
    { ruta: 'apoderados', etiqueta: 'Apoderadas y apoderados', icono: 'family_restroom' },
    { ruta: 'voluntarios', etiqueta: 'Voluntariado', icono: 'volunteer_activism' },
  ];
}
