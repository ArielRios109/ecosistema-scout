import { inject, Injectable } from '@angular/core';
import { Auth } from '../../core/auth/auth';
import { ROLES } from '../../core/auth/permisos';

/**
 * Qué puede hacer la persona en Finanzas (PGS 1.1, matriz de permisos y R-FIN):
 * - la Tesorería (y la administración técnica) registra, cobra y valida pagos;
 * - RG y la Presidencia del Comité dan el visto bueno y aprueban anulaciones. En la demo lo hace quien tiene
 *   rol dirigente o administrador; con la API se comprobará el cargo vigente (responsable-grupo o presidencia-comite);
 * - la Comisión Revisora solo consulta.
 */
@Injectable({ providedIn: 'root' })
export class PermisosFinanzas {
  private readonly auth = inject(Auth);

  get gestionar(): boolean {
    return this.auth.tieneRol(ROLES.administrador) || this.auth.tieneRol(ROLES.tesoreria);
  }

  get aprobar(): boolean {
    return this.auth.tieneRol(ROLES.administrador) || this.auth.tieneRol(ROLES.dirigente);
  }

  get nombre(): string {
    return this.auth.usuario()?.nombre ?? 'Persona de la demo';
  }
}
