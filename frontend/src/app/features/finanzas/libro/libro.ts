import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { formatearFecha } from '../../../core/i18n/fechas';
import { Notificaciones } from '../../../core/notificaciones/notificaciones';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { DatosTextoDialogo, TextoDialogo } from '../../../shared/texto-dialogo/texto-dialogo';
import { FinanzasDemoService, SolicitudMovimiento } from '../finanzas-demo.service';
import { clp, folio, Movimiento, TipoMovimiento } from '../finanzas.models';
import { PermisosFinanzas } from '../permisos-finanzas';
import { MovimientoDialogo } from './movimiento-dialogo';

/**
 * Libro de control (DAF-FOR-01): todos los ingresos y egresos del período con su folio. Nada se borra:
 * un movimiento se anula con la aprobación de RG y de la Presidencia del Comité (R-FIN-04).
 */
@Component({
  selector: 'app-libro',
  imports: [
    FormsModule,
    EstadoVacio,
    MatTableModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  template: `
    <div class="filtros flex items-center gap-2 mb-2">
      <mat-form-field appearance="outline" class="flex-1 buscador" subscriptSizing="dynamic">
        <mat-label>Buscar por descripción o folio</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input matInput [ngModel]="buscar()" (ngModelChange)="buscar.set($event)" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="selector">
        <mat-label>Fondo</mat-label>
        <mat-select [ngModel]="fondoId()" (ngModelChange)="fondoId.set($event)">
          <mat-option [value]="null">Todos los fondos</mat-option>
          @for (f of datos.fondos; track f.id) {
            <mat-option [value]="f.id">{{ f.nombre }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-button-toggle-group [ngModel]="tipo()" (ngModelChange)="tipo.set($event)" aria-label="Tipo de movimiento">
        <mat-button-toggle [value]="null">Todos</mat-button-toggle>
        <mat-button-toggle value="ingreso">Ingresos</mat-button-toggle>
        <mat-button-toggle value="egreso">Egresos</mat-button-toggle>
      </mat-button-toggle-group>
      @if (permisos.gestionar) {
        <button mat-flat-button (click)="registrar()">
          <mat-icon>add</mat-icon>
          Registrar movimiento
        </button>
      }
    </div>

    <div class="tabla-contenedor">
      <table mat-table [dataSource]="filas()" class="ancho-completo">
        <ng-container matColumnDef="folio">
          <th mat-header-cell *matHeaderCellDef>Folio</th>
          <td mat-cell *matCellDef="let m" class="mono">{{ folio(m) }}</td>
        </ng-container>
        <ng-container matColumnDef="fecha">
          <th mat-header-cell *matHeaderCellDef>Fecha</th>
          <td mat-cell *matCellDef="let m">{{ fecha(m.fecha) }}</td>
        </ng-container>
        <ng-container matColumnDef="descripcion">
          <th mat-header-cell *matHeaderCellDef>Descripción</th>
          <td mat-cell *matCellDef="let m">
            {{ m.descripcion }}
            <small class="texto-secundario bloque">
              {{ datos.item(m.itemId).codigo }} {{ datos.item(m.itemId).nombre }} · {{ medio[m.medio] }}
            </small>
          </td>
        </ng-container>
        <ng-container matColumnDef="fondo">
          <th mat-header-cell *matHeaderCellDef>Fondo</th>
          <td mat-cell *matCellDef="let m">{{ datos.fondo(m.fondoId).nombre.replace('Fondo ', '') }}</td>
        </ng-container>
        <ng-container matColumnDef="monto">
          <th mat-header-cell *matHeaderCellDef class="numero">Monto</th>
          <td mat-cell *matCellDef="let m" class="numero" [class.ingreso]="m.tipo === 'ingreso'" [class.egreso]="m.tipo === 'egreso'">
            {{ m.tipo === 'ingreso' ? '+' : '−' }}{{ clp(m.monto) }}
          </td>
        </ng-container>
        <ng-container matColumnDef="estado">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let m">
            @switch (m.estado) {
              @case ('anulado') {
                <span class="chip error">Anulado</span>
              }
              @case ('anulacion-solicitada') {
                <span class="chip aviso" [matTooltip]="m.motivoAnulacion">Anulación solicitada</span>
              }
              @default {
                @if (m.tipo === 'egreso' && !m.vistoBuenoPor) {
                  <span class="chip aviso">Falta visto bueno</span>
                } @else if (m.tipo === 'egreso') {
                  <span class="chip ok" [matTooltip]="'Visto bueno de ' + m.vistoBuenoPor">Con visto bueno</span>
                } @else {
                  <span class="chip ok">Vigente</span>
                }
              }
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="acciones">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let m" class="acciones">
            @if (acciones(m).length) {
              <button mat-icon-button [matMenuTriggerFor]="menu" [attr.aria-label]="'Acciones de ' + folio(m)">
                <mat-icon>more_vert</mat-icon>
              </button>
              <mat-menu #menu="matMenu">
                @for (a of acciones(m); track a) {
                  @if (a === 'visto-bueno') {
                    <button mat-menu-item (click)="vistoBueno(m)">
                      <mat-icon>verified</mat-icon>Dar visto bueno (RG)
                    </button>
                  }
                  @if (a === 'anular') {
                    <button mat-menu-item (click)="solicitarAnulacion(m)">
                      <mat-icon>block</mat-icon>Solicitar anulación
                    </button>
                  }
                }
              </mat-menu>
            }
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let fila; columns: columnas" [class.fila-anulada]="fila.estado === 'anulado'"></tr>
        <tr class="mat-row" *matNoDataRow>
          <td class="mat-cell" [attr.colspan]="columnas.length">
            <app-estado-vacio ilustracion="sin-resultados" titulo="No hay movimientos que coincidan." />
          </td>
        </tr>
      </table>
    </div>
    <p class="total texto-secundario mt-2">
      {{ filas().length }} movimientos · ingresos {{ clp(suma().ingresos) }} · egresos {{ clp(suma().egresos) }}
      (sin los anulados)
    </p>
  `,
  styleUrl: '../../../shared/estilos/listado.scss',
  styles: `
    .selector {
      width: 220px;
    }
    .mono {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 13px;
      white-space: nowrap;
    }
    .bloque {
      display: block;
    }
    .numero {
      text-align: end;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .ingreso {
      color: var(--mat-sys-primary);
    }
    .egreso {
      color: var(--mat-sys-error);
    }
    .fila-anulada td {
      text-decoration: line-through;
      opacity: 0.6;
    }
    .chip {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      white-space: nowrap;
      &.ok {
        background: var(--mat-sys-surface-container-high);
      }
      &.aviso {
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
      }
      &.error {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }
    }
    .total {
      text-align: end;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Libro {
  protected readonly datos = inject(FinanzasDemoService);
  protected readonly permisos = inject(PermisosFinanzas);
  private readonly dialogo = inject(MatDialog);
  private readonly notificaciones = inject(Notificaciones);

  protected readonly clp = clp;
  protected readonly folio = folio;
  protected readonly fecha = formatearFecha;
  protected readonly medio: Record<string, string> = { transferencia: 'Transferencia', efectivo: 'Efectivo', otro: 'Otro' };
  protected readonly columnas = ['folio', 'fecha', 'descripcion', 'fondo', 'monto', 'estado', 'acciones'];

  protected readonly buscar = signal('');
  protected readonly fondoId = signal<number | null>(null);
  protected readonly tipo = signal<TipoMovimiento | null>(null);

  protected readonly filas = computed(() => {
    const texto = this.buscar().trim().toLowerCase();
    return [...this.datos.movimientos()]
      .filter((m) => this.fondoId() === null || m.fondoId === this.fondoId())
      .filter((m) => this.tipo() === null || m.tipo === this.tipo())
      .filter((m) => !texto || m.descripcion.toLowerCase().includes(texto) || folio(m).toLowerCase().includes(texto))
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
  });

  protected readonly suma = computed(() => {
    let ingresos = 0;
    let egresos = 0;
    for (const m of this.filas()) {
      if (m.estado === 'anulado') continue;
      if (m.tipo === 'ingreso') ingresos += m.monto;
      else egresos += m.monto;
    }
    return { ingresos, egresos };
  });

  protected acciones(m: Movimiento): ('visto-bueno' | 'anular')[] {
    const lista: ('visto-bueno' | 'anular')[] = [];
    if (m.estado === 'vigente' && m.tipo === 'egreso' && !m.vistoBuenoPor && this.permisos.aprobar) lista.push('visto-bueno');
    if (m.estado === 'vigente' && this.permisos.gestionar) lista.push('anular');
    return lista;
  }

  protected registrar(): void {
    this.dialogo
      .open<MovimientoDialogo, void, SolicitudMovimiento>(MovimientoDialogo, { width: '520px' })
      .afterClosed()
      .subscribe((s) => {
        if (!s) return;
        const m = this.datos.registrarMovimiento(s, this.permisos.nombre);
        this.notificaciones.exito(`Movimiento registrado con el folio ${folio(m)}.`);
      });
  }

  protected vistoBueno(m: Movimiento): void {
    this.datos.darVistoBueno(m.id, this.permisos.nombre);
    this.notificaciones.exito(`Visto bueno registrado en ${folio(m)}.`);
  }

  protected solicitarAnulacion(m: Movimiento): void {
    this.dialogo
      .open<TextoDialogo, DatosTextoDialogo, string>(TextoDialogo, {
        width: '440px',
        data: {
          titulo: `Solicitar la anulación de ${folio(m)}`,
          etiqueta: 'Motivo',
          maximo: 160,
          confirmar: 'Solicitar',
        },
      })
      .afterClosed()
      .subscribe((motivo) => {
        if (!motivo) return;
        this.datos.solicitarAnulacion(m.id, motivo);
        this.notificaciones.exito('Anulación solicitada. Falta la aprobación de RG y de la Presidencia del Comité.');
      });
  }
}
