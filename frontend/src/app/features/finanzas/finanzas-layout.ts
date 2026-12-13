import { Component, computed, inject } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AvisoDemo } from '../../shared/aviso-demo/aviso-demo';
import { EncabezadoPagina } from '../../shared/encabezado-pagina/encabezado-pagina';
import { Icono } from '../../shared/icono/icono';
import { TarjetaResumen, TarjetasResumen } from '../../shared/tarjetas-resumen/tarjetas-resumen';
import { FinanzasDemoService } from './finanzas-demo.service';

/** Estructura del módulo Finanzas: título, cifras de lo que hay que atender y pestañas (cada una es una ruta). */
@Component({
  selector: 'app-finanzas-layout',
  imports: [
    EncabezadoPagina,
    TarjetasResumen,
    AvisoDemo,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatTabsModule,
    Icono,
  ],
  template: `
    <app-encabezado-pagina
      titulo="Finanzas"
      [descripcion]="'Período ' + datos.periodo.nombre + ' · registro del dinero del grupo, cuotas y pagos.'"
    />
    <app-aviso-demo />
    <app-tarjetas-resumen [tarjetas]="tarjetas()" />

    <nav mat-tab-nav-bar [tabPanel]="panel" class="mt-2 mb-3" aria-label="Secciones de Finanzas">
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
export class FinanzasLayout {
  protected readonly datos = inject(FinanzasDemoService);

  protected readonly tarjetas = computed<TarjetaResumen[]>(() => [
    {
      cantidad: this.datos.pagosPorValidar().length,
      etiqueta: 'Pagos por validar',
      icono: 'fact_check',
      enlace: '/finanzas/pagos',
      alerta: true,
    },
    {
      cantidad: this.datos.cobrosVencidos().length,
      etiqueta: 'Cuotas vencidas',
      icono: 'event_busy',
      enlace: '/finanzas/cobros',
      parametros: { estado: 'vencidos' },
      alerta: true,
    },
    {
      cantidad: this.datos.egresosSinVistoBueno().length + this.datos.anulacionesPendientes().length,
      etiqueta: 'Aprobaciones pendientes',
      icono: 'approval',
      enlace: '/finanzas/aprobaciones',
      alerta: true,
    },
  ]);

  protected readonly pestanas = [
    { ruta: 'resumen', etiqueta: 'Resumen', icono: 'space_dashboard' },
    { ruta: 'libro', etiqueta: 'Libro', icono: 'menu_book' },
    { ruta: 'cobros', etiqueta: 'Cuotas', icono: 'receipt_long' },
    { ruta: 'pagos', etiqueta: 'Pagos', icono: 'payments' },
    { ruta: 'becas', etiqueta: 'Becas y descuentos', icono: 'volunteer_activism' },
    { ruta: 'aprobaciones', etiqueta: 'Aprobaciones', icono: 'approval' },
  ];
}
