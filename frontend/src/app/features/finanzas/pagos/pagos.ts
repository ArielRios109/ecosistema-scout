import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { formatearFecha } from '../../../core/i18n/fechas';
import { Notificaciones } from '../../../core/notificaciones/notificaciones';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { DatosTextoDialogo, TextoDialogo } from '../../../shared/texto-dialogo/texto-dialogo';
import { FinanzasDemoService } from '../finanzas-demo.service';
import { clp, EstadoPago, folio, NOMBRE_ESTADO_PAGO, nombreMes, Pago } from '../finanzas.models';
import { PermisosFinanzas } from '../permisos-finanzas';
import { ValidarPagoDialogo } from './validar-pago-dialogo';

/** Bandeja de la Tesorería: los pagos que informan las familias, para validarlos o rechazarlos (HU-15). */
@Component({
  selector: 'app-pagos',
  imports: [FormsModule, EstadoVacio, MatCardModule, MatButtonModule, MatButtonToggleModule, MatIconModule],
  template: `
    <mat-button-toggle-group
      class="mb-3"
      [ngModel]="estado()"
      (ngModelChange)="estado.set($event)"
      aria-label="Estado del pago"
    >
      <mat-button-toggle value="declarado">Por validar ({{ datos.pagosPorValidar().length }})</mat-button-toggle>
      <mat-button-toggle value="validado">Validados</mat-button-toggle>
      <mat-button-toggle value="rechazado">Rechazados</mat-button-toggle>
    </mat-button-toggle-group>

    <div class="lista">
      @for (p of filas(); track p.id) {
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-icon matCardAvatar class="avatar">{{ p.medio === 'efectivo' ? 'payments' : 'account_balance' }}</mat-icon>
            <mat-card-title>{{ datos.apoderado(p.apoderadoId).nombre }}</mat-card-title>
            <mat-card-subtitle>
              {{ p.medio === 'efectivo' ? 'Efectivo' : 'Transferencia' }} del {{ fecha(p.fecha) }}
              @if (p.banco) {
                · {{ p.banco }} · operación {{ p.operacion }}
              }
            </mat-card-subtitle>
            <strong class="monto">{{ clp(p.monto) }}</strong>
          </mat-card-header>
          <mat-card-content>
            <ul class="cuotas">
              @for (a of datos.aplicacionesDe(p.id); track a.cobroId) {
                <li>
                  {{ a.cobro.beneficiario }} · {{ a.cobro.concepto }}{{ a.cobro.mes ? ' de ' + nombreMes(a.cobro.mes) : '' }}
                  <span class="texto-secundario">{{ clp(a.monto) }}</span>
                </li>
              }
            </ul>
            @if (p.comprobante) {
              <p class="adjunto m-0 mt-2">
                <mat-icon aria-hidden="true">attach_file</mat-icon>{{ p.comprobante }}
              </p>
            }
            @if (p.estado === 'rechazado') {
              <p class="motivo m-0 mt-2">Rechazado el {{ fecha(p.revisadoEl) }}: {{ p.motivoRechazo }}</p>
            }
            @if (p.estado === 'validado') {
              <p class="texto-secundario m-0 mt-2">
                Validado por {{ p.revisadoPor }} el {{ fecha(p.revisadoEl) }} · {{ folios(p) }}
              </p>
            }
          </mat-card-content>
          @if (p.estado === 'declarado' && permisos.gestionar) {
            <mat-card-actions align="end">
              <button mat-button (click)="rechazar(p)">Rechazar</button>
              <button mat-flat-button (click)="validar(p)">
                <mat-icon>check</mat-icon>
                Validar
              </button>
            </mat-card-actions>
          }
        </mat-card>
      } @empty {
        <app-estado-vacio
          [ilustracion]="estado() === 'declarado' ? 'todo-al-dia' : 'lista-vacia'"
          [titulo]="estado() === 'declarado' ? 'No hay pagos por validar.' : 'No hay pagos en esta lista.'"
        />
      }
    </div>
  `,
  styles: `
    .lista {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 12px;
    }
    mat-card-header {
      position: relative;
      padding-right: 110px;
    }
    .avatar {
      display: grid;
      place-items: center;
      color: var(--mat-sys-primary);
      background: var(--mat-sys-primary-container);
      border-radius: 50%;
    }
    .monto {
      position: absolute;
      top: 16px;
      right: 16px;
      font: var(--mat-sys-title-medium);
      font-variant-numeric: tabular-nums;
    }
    .cuotas {
      margin: 12px 0 0;
      padding-left: 18px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .adjunto {
      display: flex;
      align-items: center;
      gap: 4px;
      color: var(--mat-sys-primary);
      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }
    .motivo {
      color: var(--mat-sys-error);
    }
    @media (max-width: 599px) {
      .lista {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Pagos {
  protected readonly datos = inject(FinanzasDemoService);
  protected readonly permisos = inject(PermisosFinanzas);
  private readonly dialogo = inject(MatDialog);
  private readonly notificaciones = inject(Notificaciones);

  protected readonly clp = clp;
  protected readonly fecha = formatearFecha;
  protected readonly nombreMes = nombreMes;
  protected readonly estados = NOMBRE_ESTADO_PAGO;
  protected readonly estado = signal<EstadoPago>('declarado');

  protected readonly filas = computed(() =>
    this.datos
      .pagos()
      .filter((p) => p.estado === this.estado())
      .sort((a, b) => (b.revisadoEl ?? b.fecha).localeCompare(a.revisadoEl ?? a.fecha) || b.id - a.id)
      .slice(0, 40),
  );

  protected folios(p: Pago): string {
    const lista = this.datos.movimientos().filter((m) => m.pagoId === p.id);
    return lista.length === 1 ? `folio ${folio(lista[0])}` : `folios ${lista.map(folio).join(', ')}`;
  }

  protected validar(p: Pago): void {
    this.dialogo
      .open<ValidarPagoDialogo, Pago, boolean>(ValidarPagoDialogo, { data: p, width: '520px' })
      .afterClosed()
      .subscribe((confirmado) => {
        if (!confirmado) return;
        const movimientos = this.datos.validarPago(p.id, this.permisos.nombre);
        this.notificaciones.exito(`Pago validado. Se registraron ${movimientos.length} ingresos en el libro.`);
      });
  }

  protected rechazar(p: Pago): void {
    this.dialogo
      .open<TextoDialogo, DatosTextoDialogo, string>(TextoDialogo, {
        width: '440px',
        data: {
          titulo: `Rechazar el pago de ${this.datos.apoderado(p.apoderadoId).nombre}`,
          etiqueta: 'Motivo (lo verá la familia)',
          maximo: 160,
          confirmar: 'Rechazar',
        },
      })
      .afterClosed()
      .subscribe((motivo) => {
        if (!motivo) return;
        this.datos.rechazarPago(p.id, motivo, this.permisos.nombre);
        this.notificaciones.exito('Pago rechazado. La familia verá el motivo en el Portal.');
      });
  }
}
