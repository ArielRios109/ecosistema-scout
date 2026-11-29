import { Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { aFechaIso, proveerFechas } from '../../../core/i18n/fechas';
import { protegerDialogo } from '../../../shared/confirmacion/confirmacion';
import { SolicitudReserva } from '../inventario.models';

/** Aparta unidades de un bien para una salida o evento en un rango de fechas. */
@Component({
  selector: 'app-reserva-dialogo',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatDatepickerModule,
  ],
  providers: [proveerFechas()],
  template: `
    <h2 mat-dialog-title>Reservar {{ datos.nombre }}</h2>
    <mat-dialog-content>
      <p class="texto-secundario m-0 mb-2">
        Mientras esté activa, la reserva descuenta estas unidades de lo disponible en esas fechas.
      </p>
      <form [formGroup]="formulario" id="form-reserva" class="flex-col" (ngSubmit)="guardar()">
        <mat-form-field appearance="outline">
          <mat-label>Cantidad</mat-label>
          <input matInput type="number" formControlName="cantidad" min="1" [max]="datos.cantidad" />
          <mat-error>Ingresa una cantidad entre 1 y {{ datos.cantidad }}.</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Actividad</mat-label>
          <input
            matInput
            formControlName="actividad"
            maxlength="120"
            placeholder="Ej.: Salida de patrulla"
          />
          <mat-error>Indica la actividad.</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Fechas</mat-label>
          <mat-date-range-input [rangePicker]="rango" [min]="hoy">
            <input matStartDate formControlName="desde" placeholder="Desde" />
            <input matEndDate formControlName="hasta" placeholder="Hasta" />
          </mat-date-range-input>
          <mat-datepicker-toggle matIconSuffix [for]="rango" />
          <mat-date-range-picker #rango />
          <mat-error>Elige el rango de fechas.</mat-error>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button type="submit" form="form-reserva">Reservar</button>
    </mat-dialog-actions>
  `,
})
export class ReservaDialogo {
  protected readonly datos = inject<{ nombre: string; cantidad: number }>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<ReservaDialogo, SolicitudReserva>);
  protected readonly hoy = new Date();

  protected readonly formulario = inject(FormBuilder).group({
    cantidad: [1, [Validators.required, Validators.min(1), Validators.max(this.datos.cantidad)]],
    actividad: ['', [Validators.required, Validators.maxLength(120)]],
    desde: [null as Date | null, Validators.required],
    hasta: [null as Date | null, Validators.required],
  });
  protected readonly cancelar = protegerDialogo(this.ref, this.formulario);

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    this.ref.close({
      cantidad: v.cantidad!,
      actividad: v.actividad!.trim(),
      fechaDesde: aFechaIso(v.desde!),
      fechaHasta: aFechaIso(v.hasta!),
    });
  }
}
