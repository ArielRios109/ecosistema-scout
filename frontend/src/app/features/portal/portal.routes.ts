import { Routes } from '@angular/router';

/** Rutas del módulo Portal de pagos (se carga solo cuando se visita). Por ahora funciona con datos de demostración. */
export const PORTAL_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./portal').then((m) => m.Portal),
  },
];
