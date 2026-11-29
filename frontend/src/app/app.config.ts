import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { avisosInterceptor } from './core/api/avisos-interceptor';
import { respuestaInterceptor } from './core/api/respuesta-interceptor';
import { authInterceptor } from './core/auth/auth-interceptor';
import { cargaInterceptor } from './core/carga/carga-interceptor';
import { provideIconosTali } from './core/iconos/iconos-tali';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // Orden: avisos del PGS por confirmar → spinner global → autenticación y errores (snackbar) → desenvolver ResponseData
    provideHttpClient(
      withInterceptors([
        avisosInterceptor,
        cargaInterceptor,
        authInterceptor,
        respuestaInterceptor,
      ]),
    ),
    provideIconosTali(),
  ],
};
