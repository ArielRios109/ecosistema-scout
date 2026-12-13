import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { aFechaIso, desdeFechaIso, proveerFechas } from '../../core/i18n/fechas';
import { protegerDialogo } from '../../shared/confirmacion/confirmacion';
import { HOY_DEMO, SolicitudPago } from '../finanzas/finanzas-demo.service';
import { clp, CobroVista, nombreMes } from '../finanzas/finanzas.models';

export interface DatosInformarPago {
  apoderadoId: number;
  cobros: CobroVista[];
}

/**
 * La familia informa que pagó: por transferencia (con el comprobante) o en efectivo a la o el AU contraparte
 * de la Tesorería. El pago queda «por validar» hasta que la Tesorería lo revise (HU-02, R-FIN-02).
 */
@Component({
  selector: 'app-informar-pago-dialogo',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
    MatIconModule,
  ],
  providers: [proveerFechas()],
  template: `
    <h2 mat-dialog-title>Informar pago de {{ clp(total) }}</h2>
    <mat-dialog-content>
      <ul class="cuotas">
        @for (c of datos.cobros; track c.id) {
          <li>
            <span>{{ c.beneficiario.split(' ')[0] }} · {{ c.concepto }}{{ c.mes ? ' de ' + nombreMes(c.mes) : '' }}</span>
            <strong>{{ clp(c.saldo) }}</strong>
          </li>
        }
      </ul>

      <form [formGroup]="formulario" id="form-pago" class="flex-col mt-3" (ngSubmit)="guardar()">
        <mat-button-toggle-group formControlName="medio" aria-label="Cómo pagaste" class="mb-3">
          <mat-button-toggle value="transferencia">Transferencia</mat-button-toggle>
          <mat-button-toggle value="efectivo">Efectivo</mat-button-toggle>
        </mat-button-toggle-group>

        <mat-form-field appearance="outline">
          <mat-label>{{ medio() === 'efectivo' ? 'Fecha en que entregaste el dinero' : 'Fecha de la transferencia' }}</mat-label>
          <input matInput [matDatepicker]="selector" formControlName="fecha" [max]="hoy" />
          <mat-datepicker-toggle matIconSuffix [for]="selector" />
          <mat-datepicker #selector />
          <mat-error>Indica la fecha.</mat-error>
        </mat-form-field>

        @if (medio() === 'transferencia') {
          <div class="fila">
            <mat-form-field appearance="outline">
              <mat-label>Banco desde el que transferiste</mat-label>
              <input matInput formControlName="banco" maxlength="60" />
              <mat-error>Indica el banco.</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>N° de operación</mat-label>
              <input matInput formControlName="operacion" maxlength="30" />
              <mat-error>Indica el número de operación.</mat-error>
            </mat-form-field>
          </div>
          <div class="adjuntar">
            <input #archivo type="file" accept="image/*,application/pdf" hidden (change)="elegir(archivo.files)" />
            <button mat-stroked-button type="button" (click)="archivo.click()">
              <mat-icon>attach_file</mat-icon>
              {{ comprobante() ? 'Cambiar comprobante' : 'Adjuntar comprobante' }}
            </button>
            <span [class.texto-error]="faltaComprobante()" [class.texto-secundario]="!faltaComprobante()">
              {{ comprobante() ?? (faltaComprobante() ? 'Adjunta el comprobante de la transferencia.' : 'Foto o PDF del comprobante') }}
            </span>
          </div>
        } @else {
          <p class="aviso m-0">
            <mat-icon aria-hidden="true">info</mat-icon>
            <span>
              Entrega el dinero solo a la o el Asistente de Unidad designado como contraparte de la Tesorería, después de
              consultarlo con la Tesorería. El pago quedará por validar hasta que se deposite en la cuenta del grupo.
            </span>
          </p>
        }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button type="submit" form="form-pago">Informar pago</button>
    </mat-dialog-actions>
  `,
  styles: `
    .cuotas {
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
      }
    }
    .fila {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0 12px;
    }
    .adjuntar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }
    .aviso {
      display: flex;
      gap: 8px;
      padding: 12px;
      border-radius: 8px;
      background: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
      mat-icon {
        flex-shrink: 0;
      }
    }
  `,
})
export class InformarPagoDialogo {
  protected readonly datos = inject<DatosInformarPago>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<InformarPagoDialogo, SolicitudPago>);
  protected readonly clp = clp;
  protected readonly nombreMes = nombreMes;
  protected readonly hoy = desdeFechaIso(HOY_DEMO);
  protected readonly total = this.datos.cobros.reduce((t, c) => t + c.saldo, 0);
  protected readonly comprobante = signal<string | null>(null);
  protected readonly faltaComprobante = signal(false);

  protected readonly formulario = inject(FormBuilder).group({
    medio: ['transferencia' as 'transferencia' | 'efectivo', Validators.required],
    fecha: [this.hoy as Date | null, Validators.required],
    banco: ['', Validators.required],
    operacion: ['', Validators.required],
  });
  protected readonly cancelar = protegerDialogo(this.ref, this.formulario);
  protected readonly medio = toSignal(this.formulario.controls.medio.valueChanges, {
    initialValue: 'transferencia' as const,
  });

  constructor() {
    this.formulario.controls.medio.valueChanges.subscribe((medio) => {
      for (const control of [this.formulario.controls.banco, this.formulario.controls.operacion]) {
        if (medio === 'efectivo') control.disable();
        else control.enable();
      }
    });
  }

  protected elegir(archivos: FileList | null): void {
    const archivo = archivos?.item(0);
    if (!archivo) return;
    this.comprobante.set(archivo.name);
    this.faltaComprobante.set(false);
    this.formulario.markAsDirty();
  }

  protected guardar(): void {
    const v = this.formulario.getRawValue();
    const transferencia = v.medio === 'transferencia';
    this.faltaComprobante.set(transferencia && !this.comprobante());
    if (this.formulario.invalid || this.faltaComprobante()) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.ref.close({
      apoderadoId: this.datos.apoderadoId,
      cobroIds: this.datos.cobros.map((c) => c.id),
      medio: v.medio!,
      fecha: aFechaIso(v.fecha!),
      banco: transferencia ? v.banco!.trim() : null,
      operacion: transferencia ? v.operacion!.trim() : null,
      comprobante: transferencia ? this.comprobante() : null,
    });
  }
}
