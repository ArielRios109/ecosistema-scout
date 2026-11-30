import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { formatearFecha } from '../../../core/i18n/fechas';
import { Notificaciones } from '../../../core/notificaciones/notificaciones';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { FinanzasDemoService } from '../finanzas-demo.service';
import { CargoAprobador, clp, folio, Movimiento, NOMBRE_CARGO } from '../finanzas.models';
import { PermisosFinanzas } from '../permisos-finanzas';

/**
 * Lo que espera la decisión de RG o de la Presidencia del Comité: anulaciones (R-FIN-04, ambas firmas)
 * y egresos sin visto bueno de RG (R-FIN-09).
 */
@Component({
  selector: 'app-aprobaciones',
  imports: [EstadoVacio, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    @if (permisos.aprobar) {
      <p class="texto-secundario m-0 mb-3">
        En la demo, quien tiene rol dirigente o administrador puede decidir con cualquiera de los dos cargos. Con la API,
        cada persona decidirá solo con el cargo que tenga vigente.
      </p>
    }

    <h2 class="titulo-seccion">Anulaciones por aprobar</h2>
    <div class="lista">
      @for (m of datos.anulacionesPendientes(); track m.id) {
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>{{ folio(m) }} · {{ m.descripcion }}</mat-card-title>
            <mat-card-subtitle>
              {{ m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso' }} de {{ clp(m.monto) }} del {{ fecha(m.fecha) }} ·
              {{ datos.fondo(m.fondoId).nombre }}
            </mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <p class="m-0 mt-2"><strong>Motivo:</strong> {{ m.motivoAnulacion }}</p>
            <ul class="firmas">
              @for (cargo of cargos; track cargo) {
                <li>
                  @if (decision(m, cargo); as d) {
                    <mat-icon class="ok" aria-hidden="true">check_circle</mat-icon>
                    {{ nombres[cargo] }}: aprobó {{ d.persona }} el {{ fecha(d.fecha) }}
                  } @else {
                    <mat-icon class="pendiente" aria-hidden="true">schedule</mat-icon>
                    {{ nombres[cargo] }}: pendiente
                    @if (permisos.aprobar) {
                      <span class="botones">
                        <button mat-button (click)="decidir(m, cargo, false)">Rechazar</button>
                        <button mat-stroked-button (click)="decidir(m, cargo, true)">Aprobar</button>
                      </span>
                    }
                  }
                </li>
              }
            </ul>
          </mat-card-content>
        </mat-card>
      } @empty {
        <app-estado-vacio ilustracion="todo-al-dia" titulo="No hay anulaciones pendientes." />
      }
    </div>

    <h2 class="titulo-seccion mt-3">Egresos sin visto bueno</h2>
    <div class="lista">
      @for (m of egresos(); track m.id) {
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>{{ folio(m) }} · {{ m.descripcion }}</mat-card-title>
            <mat-card-subtitle>
              {{ clp(m.monto) }} del {{ fecha(m.fecha) }} · {{ datos.fondo(m.fondoId).nombre }} · registró {{ m.registradoPor }}
            </mat-card-subtitle>
          </mat-card-header>
          @if (permisos.aprobar) {
            <mat-card-actions align="end">
              <button mat-stroked-button (click)="vistoBueno(m)">
                <mat-icon>verified</mat-icon>
                Dar visto bueno
              </button>
            </mat-card-actions>
          }
        </mat-card>
      } @empty {
        <app-estado-vacio ilustracion="todo-al-dia" titulo="Todos los egresos tienen visto bueno." />
      }
    </div>
  `,
  styles: `
    .titulo-seccion {
      font: var(--mat-sys-title-medium);
      margin: 0 0 8px;
    }
    .lista {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 12px;
    }
    .firmas {
      list-style: none;
      margin: 12px 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
      li {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
      }
    }
    .botones {
      margin-left: auto;
      display: flex;
      gap: 4px;
    }
    .ok {
      color: var(--mat-sys-primary);
    }
    .pendiente {
      color: var(--mat-sys-on-surface-variant);
    }
    @media (max-width: 599px) {
      .lista {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Aprobaciones {
  protected readonly datos = inject(FinanzasDemoService);
  protected readonly permisos = inject(PermisosFinanzas);
  private readonly notificaciones = inject(Notificaciones);
  protected readonly clp = clp;
  protected readonly folio = folio;
  protected readonly fecha = formatearFecha;
  protected readonly nombres = NOMBRE_CARGO;
  protected readonly cargos: CargoAprobador[] = ['responsable-grupo', 'presidencia-comite'];

  protected readonly egresos = computed(() =>
    this.datos.egresosSinVistoBueno().filter((m) => m.estado === 'vigente'),
  );

  protected decision(m: Movimiento, cargo: CargoAprobador) {
    return this.datos.aprobacionesDe(m.id).find((a) => a.cargo === cargo && a.decision === 'aprobada');
  }

  protected decidir(m: Movimiento, cargo: CargoAprobador, aprueba: boolean): void {
    this.datos.decidirAnulacion(m.id, cargo, this.permisos.nombre, aprueba);
    const actualizado = this.datos.movimientos().find((x) => x.id === m.id)!;
    if (!aprueba) this.notificaciones.aviso(`Anulación rechazada: ${folio(m)} sigue vigente.`);
    else if (actualizado.estado === 'anulado') this.notificaciones.exito(`${folio(m)} quedó anulado con las dos aprobaciones.`);
    else this.notificaciones.exito('Aprobación registrada. Falta la del otro cargo.');
  }

  protected vistoBueno(m: Movimiento): void {
    this.datos.darVistoBueno(m.id, this.permisos.nombre);
    this.notificaciones.exito(`Visto bueno registrado en ${folio(m)}.`);
  }
}
