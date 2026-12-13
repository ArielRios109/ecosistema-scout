import { Routes } from '@angular/router';
import { FinanzasLayout } from './finanzas-layout';

/** Rutas del módulo Finanzas (se carga solo cuando se visita). Por ahora funciona con datos de demostración. */
export const FINANZAS_ROUTES: Routes = [
  {
    path: '',
    component: FinanzasLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'resumen' },
      {
        path: 'resumen',
        loadComponent: () => import('./resumen/resumen-finanzas').then((m) => m.ResumenFinanzas),
        title: 'Finanzas · Talí',
      },
      {
        path: 'libro',
        loadComponent: () => import('./libro/libro').then((m) => m.Libro),
        title: 'Libro de movimientos · Talí',
      },
      {
        path: 'cobros',
        loadComponent: () => import('./cobros/cobros').then((m) => m.Cobros),
        title: 'Cuotas · Talí',
      },
      {
        path: 'pagos',
        loadComponent: () => import('./pagos/pagos').then((m) => m.Pagos),
        title: 'Pagos · Talí',
      },
      {
        path: 'becas',
        loadComponent: () => import('./beneficios/beneficios').then((m) => m.Beneficios),
        title: 'Becas y descuentos · Talí',
      },
      {
        path: 'aprobaciones',
        loadComponent: () => import('./aprobaciones/aprobaciones').then((m) => m.Aprobaciones),
        title: 'Aprobaciones · Talí',
      },
    ],
  },
];
