import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { aFechaIso, desdeFechaIso, proveerFechas } from '../../../core/i18n/fechas';
import { protegerDialogo } from '../../../shared/confirmacion/confirmacion';
import { FinanzasDemoService, HOY_DEMO, SolicitudCobros } from '../finanzas-demo.service';
import { clp, NOMBRE_TIPO_CONCEPTO, nombreMes } from '../finanzas.models';

/**
 * Genera de una vez la cuota de un concepto para los beneficiarios activos de las unidades elegidas,
 * aplicando las becas y descuentos vigentes. Muestra el resultado antes de confirmar y no repite cuotas.
 */
@Component({
  selector: 'app-generar-cobros-dialogo',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
  ],
  providers: [proveerFechas()],
  template: `
    <h2 mat-dialog-title>Generar cuotas</h2>
    <mat-dialog-content>
      <form [formGroup]="formulario" id="form-cobros" class="flex-col" (ngSubmit)="guardar()">
        <mat-form-field appearance="outline">
          <mat-label>Concepto</mat-label>
          <mat-select formControlName="conceptoId">
            @for (c of datos.conceptos(); track c.id) {
              <mat-option [value]="c.id">{{ c.nombre }} · {{ clp(c.monto) }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        @if (concepto(); as c) {
          <p class="texto-secundario m-0 mb-3">
            {{ tipos[c.tipo] }}.
            @if (c.porcentajeUnidad === 100) {
              Todo va al fondo de la unidad.
            } @else if (c.porcentajeUnidad > 0) {
              {{ c.porcentajeUnidad }} % para el fondo de la unidad y {{ 100 - c.porcentajeUnidad }} % para el del grupo.
            } @else {
              Todo va al fondo del grupo.
            }
          </p>
        }
        <div class="fila">
          @if (concepto()?.tipo === 'mensual') {
            <mat-form-field appearance="outline">
              <mat-label>Mes</mat-label>
              <mat-select formControlName="mes">
                @for (m of meses; track m) {
                  <mat-option [value]="m">{{ nombreMes(m) }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }
          <mat-form-field appearance="outline">
            <mat-label>Vence el</mat-label>
            <input matInput [matDatepicker]="selector" formControlName="vence" [min]="hoy" />
            <mat-datepicker-toggle matIconSuffix [for]="selector" />
            <mat-datepicker #selector />
            <mat-error>Elige la fecha de vencimiento.</mat-error>
          </mat-form-field>
        </div>
        <fieldset class="unidades">
          <legend>Unidades</legend>
          @for (u of datos.unidades; track u.id) {
            <mat-checkbox [checked]="unidadIds().includes(u.id)" (change)="alternar(u.id, $event.checked)">
              {{ u.nombre }}
            </mat-checkbox>
          }
        </fieldset>
      </form>

      @if (vista(); as v) {
        <div class="vista-previa mt-3" aria-live="polite">
          @if (v.cobros.length) {
            <strong>Se crearán {{ v.cobros.length }} cuotas por {{ clp(v.total) }}.</strong>
            @if (v.conDescuento) {
              <span>{{ v.conDescuento }} con beca o descuento aplicado.</span>
            }
          } @else {
            <strong>No hay cuotas nuevas que crear.</strong>
          }
          @if (v.omitidos) {
            <span>{{ v.omitidos }} ya tenían esta cuota y no se repiten.</span>
          }
        </div>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button type="submit" form="form-cobros" [disabled]="!vista()?.cobros?.length">
        Generar
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .fila {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0 12px;
    }
    .unidades {
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 8px;
      padding: 8px 12px;
      margin: 0;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      legend {
        font: var(--mat-sys-label-medium);
        padding: 0 4px;
      }
    }
    .vista-previa {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 12px;
      border-radius: 8px;
      background: var(--mat-sys-surface-container);
    }
  `,
})
export class GenerarCobrosDialogo {
  protected readonly datos = inject(FinanzasDemoService);
  private readonly ref = inject(MatDialogRef<GenerarCobrosDialogo, SolicitudCobros>);
  protected readonly clp = clp;
  protected readonly nombreMes = nombreMes;
  protected readonly tipos = NOMBRE_TIPO_CONCEPTO;
  protected readonly hoy = desdeFechaIso(HOY_DEMO);
  protected readonly meses = ['2026-12', '2027-01', '2027-02', '2027-03'];

  protected readonly formulario = inject(FormBuilder).group({
    conceptoId: [2, Validators.required],
    mes: ['2026-12' as string | null],
    vence: [desdeFechaIso('2026-12-10') as Date | null, Validators.required],
    unidadIds: [this.datos.unidades.map((u) => u.id)],
  });
  protected readonly cancelar = protegerDialogo(this.ref, this.formulario);

  private readonly valores = toSignal(this.formulario.valueChanges, { initialValue: this.formulario.getRawValue() });
  protected readonly unidadIds = computed(() => this.valores().unidadIds ?? []);
  protected readonly concepto = computed(() => {
    const id = this.valores().conceptoId;
    return id ? this.datos.concepto(id) : null;
  });
  protected readonly vista = computed(() => {
    const s = this.solicitud();
    return s ? this.datos.previsualizarCobros(s) : null;
  });

  protected alternar(id: number, marcado: boolean): void {
    const actuales = this.formulario.controls.unidadIds.value ?? [];
    this.formulario.controls.unidadIds.setValue(marcado ? [...actuales, id] : actuales.filter((x) => x !== id));
    this.formulario.markAsDirty();
  }

  protected guardar(): void {
    const s = this.solicitud();
    if (!s || this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    this.ref.close(s);
  }

  private solicitud(): SolicitudCobros | null {
    const v = this.valores();
    if (!v.conceptoId || !v.vence || !v.unidadIds?.length) return null;
    const mensual = this.datos.concepto(v.conceptoId).tipo === 'mensual';
    return {
      conceptoId: v.conceptoId,
      unidadIds: v.unidadIds,
      mes: mensual ? (v.mes ?? null) : null,
      vence: aFechaIso(v.vence),
    };
  }
}
