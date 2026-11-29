import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, EMPTY, switchMap, throwError } from 'rxjs';
import { ConfirmacionService } from '../../shared/confirmacion/confirmacion';

/** Encabezado con el que se confirma que se quiere guardar pese a los avisos (igual que la API). */
export const ENCABEZADO_CONFIRMAR_AVISOS = 'X-Confirmar-Avisos';

/** La API respondió 409 con avisos del PGS (cupo, edad...) que se deben confirmar antes de guardar. */
export function esPedidoDeConfirmacion(error: unknown): error is HttpErrorResponse {
  return (
    error instanceof HttpErrorResponse &&
    error.status === 409 &&
    error.error?.datos?.requiereConfirmacion === true
  );
}

/**
 * "PGS nunca impide registrar: avisa". Si la API pide confirmar avisos, muestra el modal global con ellos y,
 * si la persona acepta, repite la misma petición con el encabezado de confirmación. Si cancela, no pasa nada.
 * Así ninguna pantalla tiene que manejar este caso por su cuenta.
 */
export const avisosInterceptor: HttpInterceptorFn = (req, next) => {
  const confirmacion = inject(ConfirmacionService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!esPedidoDeConfirmacion(error)) return throwError(() => error);
      const avisos: string[] = error.error.datos.avisos ?? [];
      return confirmacion
        .confirmar({
          titulo: 'Revisa antes de guardar',
          mensaje: `${avisos.join(' ')} ¿Quieres guardar de todas formas?`,
          confirmar: 'Guardar igual',
          icono: 'warning',
        })
        .pipe(
          switchMap((ok) =>
            ok ? next(req.clone({ setHeaders: { [ENCABEZADO_CONFIRMAR_AVISOS]: 'true' } })) : EMPTY,
          ),
        );
    }),
  );
};
