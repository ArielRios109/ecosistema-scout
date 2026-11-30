import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { aFechaIso, desdeFechaIso, proveerFechas } from '../../../core/i18n/fechas';
import { protegerDialogo } from '../../../shared/confirmacion/confirmacion';
import { FinanzasDemoService, HOY_DEMO, SolicitudMovimiento } from '../finanzas-demo.service';

/** Registra un ingreso o egreso en el libro. El folio lo asigna el sistema; los egresos esperan el visto bueno de RG. */
@Component({
  selector: 'app-movimiento-dialogo',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
  ],
  providers: [proveerFechas()],
  template: `
    <h2 mat-dialog-title>Registrar movimiento</h2>
    <mat-dialog-content>
      <form [formGroup]="formulario" id="form-movimiento" class="flex-col" (ngSubmit)="guardar()">
        <mat-button-toggle-group formControlName="tipo" aria-label="Tipo de movimiento" class="mb-3">
          <mat-button-toggle value="ingreso">Ingreso</mat-button-toggle>
          <mat-button-toggle value="egreso">Egreso</mat-button-toggle>
        </mat-button-toggle-group>
        <mat-form-field appearance="outline">
          <mat-label>Descripción</mat-label>
          <input matInput formControlName="descripcion" maxlength="120" placeholder="Ej.: Materiales para la salida de la Tropa" />
          <mat-error>Describe el movimiento.</mat-error>
        </mat-form-field>
        <div class="fila">
          <mat-form-field appearance="outline">
            <mat-label>Monto</mat-label>
            <span matTextPrefix>$&nbsp;</span>
            <input matInput type="number" formControlName="monto" min="1" />
            <mat-error>Ingresa un monto mayor que cero.</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Fecha</mat-label>
            <input matInput [matDatepicker]="selector" formControlName="fecha" [min]="inicio" [max]="hoy" />
            <mat-datepicker-toggle matIconSuffix [for]="selector" />
            <mat-datepicker #selector />
            <mat-error>Elige una fecha dentro del período.</mat-error>
          </mat-form-field>
        </div>
        <mat-form-field appearance="outline">
          <mat-label>Fondo</mat-label>
          <mat-select formControlName="fondoId">
            @for (f of datos.fondos; track f.id) {
              <mat-option [value]="f.id">{{ f.nombre }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <div class="fila">
          <mat-form-field appearance="outline">
            <mat-label>Ítem del presupuesto</mat-label>
            <mat-select formControlName="itemId">
              @for (i of items(); track i.id) {
                <mat-option [value]="i.id">{{ i.codigo }} · {{ i.nombre }}</mat-option>
              }
            </mat-select>
            <mat-error>Elige el ítem.</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Medio</mat-label>
            <mat-select formControlName="medio">
              <mat-option value="transferencia">Transferencia</mat-option>
              <mat-option value="efectivo">Efectivo</mat-option>
              <mat-option value="otro">Otro</mat-option>
            </mat-select>
          </mat-form-field>
        </div>
        @if (tipo() === 'egreso') {
          <p class="texto-secundario m-0">
            El egreso queda en el libro con su folio y espera el visto bueno de la o el Responsable de Grupo (R-FIN-09).
          </p>
        }
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button type="submit" form="form-movimiento">Registrar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .fila {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0 12px;
    }
  `,
})
export class MovimientoDialogo {
  protected readonly datos = inject(FinanzasDemoService);
  private readonly ref = inject(MatDialogRef<MovimientoDialogo, SolicitudMovimiento>);
  protected readonly hoy = desdeFechaIso(HOY_DEMO);
  protected readonly inicio = desdeFechaIso(this.datos.periodo.inicio);

  protected readonly formulario = inject(FormBuilder).group({
    tipo: ['egreso' as 'ingreso' | 'egreso', Validators.required],
    descripcion: ['', [Validators.required, Validators.maxLength(120)]],
    monto: [null as number | null, [Validators.required, Validators.min(1)]],
    fecha: [this.hoy as Date | null, Validators.required],
    fondoId: [1, Validators.required],
    itemId: [null as number | null, Validators.required],
    medio: ['transferencia' as 'transferencia' | 'efectivo' | 'otro', Validators.required],
  });
  protected readonly cancelar = protegerDialogo(this.ref, this.formulario);
  protected readonly tipo = toSignal(this.formulario.controls.tipo.valueChanges, { initialValue: 'egreso' as const });
  protected readonly items = computed(() => this.datos.items.filter((i) => i.tipo === this.tipo()));

  constructor() {
    this.formulario.controls.tipo.valueChanges.subscribe(() => this.formulario.controls.itemId.setValue(null));
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    this.ref.close({
      tipo: v.tipo!,
      descripcion: v.descripcion!.trim(),
      monto: Math.round(v.monto!),
      fecha: aFechaIso(v.fecha!),
      fondoId: v.fondoId!,
      itemId: v.itemId!,
      medio: v.medio!,
    });
  }
}
