import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { formatearFecha } from '../../../core/i18n/fechas';
import { FinanzasDemoService } from '../finanzas-demo.service';
import { clp, nombreMes, Pago } from '../finanzas.models';

/**
 * Confirma la validación de un pago mostrando qué cuotas paga y cómo se repartirá entre los fondos.
 * Al validar, cada parte se registra como un ingreso con su folio (HU-15).
 */
@Component({
  selector: 'app-validar-pago-dialogo',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  template: `
    <h2 mat-dialog-title>Validar pago de {{ familia }}</h2>
    <mat-dialog-content>
      <p class="m-0 mb-3">
        {{ pago.medio === 'efectivo' ? 'Pago en efectivo' : 'Transferencia' }} del {{ fecha(pago.fecha) }} por
        <strong>{{ clp(pago.monto) }}</strong>
        @if (pago.banco) {
          desde {{ pago.banco }}, operación {{ pago.operacion }}
        }
      </p>
      @if (pago.medio === 'efectivo') {
        <p class="aviso m-0 mb-3">
          <mat-icon aria-hidden="true">info</mat-icon>
          Valídalo cuando el dinero esté depositado en la cuenta del grupo (R-FIN-02).
        </p>
      }

      <h3 class="subtitulo">Cuotas que paga</h3>
      <ul>
        @for (a of aplicaciones; track a.cobroId) {
          <li>
            <span>{{ a.cobro.beneficiario }} · {{ a.cobro.concepto }}{{ a.cobro.mes ? ' de ' + nombreMes(a.cobro.mes) : '' }}</span>
            <strong>{{ clp(a.monto) }}</strong>
          </li>
        }
      </ul>

      <h3 class="subtitulo">Cómo se reparte</h3>
      <ul>
        @for (r of reparto; track r.fondoId + '-' + r.itemId) {
          <li>
            <span>{{ r.fondo }} · {{ datos.item(r.itemId).codigo }} {{ datos.item(r.itemId).nombre }}</span>
            <strong>{{ clp(r.monto) }}</strong>
          </li>
        }
      </ul>
      <p class="texto-secundario m-0 mt-2">
        Se registrarán {{ reparto.length }} {{ reparto.length === 1 ? 'ingreso' : 'ingresos' }} en el libro, cada uno con su
        folio, y las cuotas quedarán pagadas.
      </p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false">Cancelar</button>
      <button mat-flat-button [mat-dialog-close]="true">Validar pago</button>
    </mat-dialog-actions>
  `,
  styles: `
    .subtitulo {
      font: var(--mat-sys-title-small);
      margin: 12px 0 4px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      li {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 6px 0;
        border-bottom: 1px solid var(--mat-sys-outline-variant);
      }
      strong {
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }
    }
    .aviso {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 8px;
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
      mat-icon {
        flex-shrink: 0;
      }
    }
  `,
})
export class ValidarPagoDialogo {
  protected readonly datos = inject(FinanzasDemoService);
  protected readonly pago = inject<Pago>(MAT_DIALOG_DATA);
  protected readonly clp = clp;
  protected readonly fecha = formatearFecha;
  protected readonly nombreMes = nombreMes;
  protected readonly familia = this.datos.apoderado(this.pago.apoderadoId).nombre;
  protected readonly aplicaciones = this.datos.aplicacionesDe(this.pago.id);
  protected readonly reparto = this.datos.repartoPago(this.pago.id);
}
