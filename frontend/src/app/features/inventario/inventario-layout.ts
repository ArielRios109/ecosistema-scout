import { Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Icono } from '../../shared/icono/icono';
import { EncabezadoPagina } from '../../shared/encabezado-pagina/encabezado-pagina';

/** Estructura del módulo Inventario: título y pestañas (cada pestaña es una ruta). */
@Component({
  selector: 'app-inventario-layout',
  imports: [EncabezadoPagina, RouterOutlet, RouterLink, RouterLinkActive, MatTabsModule, Icono],
  template: `
    <app-encabezado-pagina
      titulo="Inventario"
      descripcion="Ítems del grupo, préstamos para actividades y bajas."
    />

    <nav mat-tab-nav-bar [tabPanel]="panel" class="mt-2 mb-3" aria-label="Secciones de Inventario">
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
export class InventarioLayout {
  protected readonly pestanas = [
    { ruta: 'bienes', etiqueta: 'Ítems', icono: 'tali:inventario' },
    { ruta: 'prestamos', etiqueta: 'Préstamos', icono: 'tali:prestamos' },
    { ruta: 'reservas', etiqueta: 'Reservas', icono: 'event_available' },
    { ruta: 'categorias', etiqueta: 'Categorías', icono: 'category' },
  ];
}
