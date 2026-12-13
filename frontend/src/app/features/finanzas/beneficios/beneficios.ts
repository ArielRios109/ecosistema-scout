import { Component, computed, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { aFechaIso, desdeFechaIso, formatearFecha, proveerFechas } from '../../../core/i18n/fechas';
import { Notificaciones } from '../../../core/notificaciones/notificaciones';
import { protegerDialogo } from '../../../shared/confirmacion/confirmacion';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { FinanzasDemoService, HOY_DEMO } from '../finanzas-demo.service';
import { Beneficio, NOMBRE_BENEFICIO } from '../finanzas.models';
import { PermisosFinanzas } from '../permisos-finanzas';

/** Registra una beca o un descuento acordado por el Consejo, con su acta (R-FIN-06). */
@Component({
  selector: 'app-beneficio-dialogo',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
  ],
  providers: [proveerFechas()],
  template: `
    <h2 mat-dialog-title>Registrar beca o descuento</h2>
    <mat-dialog-content>
      <p class="texto-secundario m-0 mb-3">
        Lo acuerda el Consejo de Grupo y la Tesorería lo registra con el acta. Se aplica a las cuotas que se generen
        desde la fecha de inicio.
      </p>
      <form [formGroup]="formulario" id="form-beneficio" class="flex-col" (ngSubmit)="guardar()">
        <mat-form-field appearance="outline">
          <mat-label>Beneficiaria o beneficiario</mat-label>
          <mat-select formControlName="beneficiarioId">
            @for (b of beneficiarios; track b.id) {
              <mat-option [value]="b.id">{{ b.nombre }} · {{ datos.unidad(b.unidadId).nombre }}</mat-option>
            }
          </mat-select>
          <mat-error>Elige a quién se aplica.</mat-error>
        </mat-form-field>
        <div class="fila">
          <mat-form-field appearance="outline">
            <mat-label>Tipo</mat-label>
            <mat-select formControlName="tipo">
              <mat-option value="beca">Beca</mat-option>
              <mat-option value="hermanos">Descuento por hermanos</mat-option>
              <mat-option value="otro">Otro descuento</mat-option>
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Porcentaje</mat-label>
            <input matInput type="number" formControlName="porcentaje" min="1" max="100" />
            <span matTextSuffix>&nbsp;%</span>
            <mat-error>Entre 1 y 100.</mat-error>
          </mat-form-field>
        </div>
        <mat-form-field appearance="outline">
          <mat-label>Se aplica a</mat-label>
          <mat-select formControlName="conceptoId">
            <mat-option [value]="null">Todas las cuotas</mat-option>
            @for (c of datos.conceptos(); track c.id) {
              <mat-option [value]="c.id">{{ c.nombre }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Vigencia</mat-label>
          <mat-date-range-input [rangePicker]="rango">
            <input matStartDate formControlName="desde" placeholder="Desde" />
            <input matEndDate formControlName="hasta" placeholder="Hasta (opcional)" />
          </mat-date-range-input>
          <mat-datepicker-toggle matIconSuffix [for]="rango" />
          <mat-date-range-picker #rango />
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Acta del Consejo</mat-label>
          <input matInput formControlName="acta" maxlength="80" placeholder="Ej.: Acta del Consejo N° 7, 02-12-2026" />
          <mat-error>Indica el acta que respalda el acuerdo.</mat-error>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cancelar</button>
      <button mat-flat-button type="submit" form="form-beneficio">Registrar</button>
    </mat-dialog-actions>
  `,
  styles: `
    .fila {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 0 12px;
    }
  `,
})
export class BeneficioDialogo {
  protected readonly datos = inject(FinanzasDemoService);
  private readonly ref = inject(MatDialogRef<BeneficioDialogo, Omit<Beneficio, 'id'>>);
  protected readonly beneficiarios = [...this.datos.beneficiarios].sort((a, b) => a.nombre.localeCompare(b.nombre));

  protected readonly formulario = inject(FormBuilder).group({
    beneficiarioId: [null as number | null, Validators.required],
    tipo: ['beca' as Beneficio['tipo'], Validators.required],
    porcentaje: [50, [Validators.required, Validators.min(1), Validators.max(100)]],
    conceptoId: [null as number | null],
    desde: [desdeFechaIso(HOY_DEMO) as Date | null, Validators.required],
    hasta: [null as Date | null],
    acta: ['', [Validators.required, Validators.maxLength(80)]],
  });
  protected readonly cancelar = protegerDialogo(this.ref, this.formulario);

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    this.ref.close({
      beneficiarioId: v.beneficiarioId!,
      tipo: v.tipo!,
      porcentaje: v.porcentaje!,
      conceptoId: v.conceptoId,
      desde: aFechaIso(v.desde!),
      hasta: v.hasta ? aFechaIso(v.hasta) : null,
      acta: v.acta!.trim(),
    });
  }
}

/** Becas y descuentos vigentes y pasados. */
@Component({
  selector: 'app-beneficios',
  imports: [EstadoVacio, MatTableModule, MatButtonModule, MatIconModule],
  template: `
    <div class="flex items-center justify-between gap-2 mb-3 encabezado">
      <p class="texto-secundario m-0">
        El descuento se calcula al generar cada cuota y queda a la vista de la familia en el Portal.
      </p>
      @if (permisos.gestionar) {
        <button mat-flat-button (click)="registrar()">
          <mat-icon>add</mat-icon>
          Registrar beca o descuento
        </button>
      }
    </div>
    <div class="tabla-contenedor">
      <table mat-table [dataSource]="filas()" class="ancho-completo">
        <ng-container matColumnDef="beneficiario">
          <th mat-header-cell *matHeaderCellDef>Beneficiaria o beneficiario</th>
          <td mat-cell *matCellDef="let b">
            {{ b.nombre }}
            <small class="texto-secundario bloque">{{ b.unidad }}</small>
          </td>
        </ng-container>
        <ng-container matColumnDef="tipo">
          <th mat-header-cell *matHeaderCellDef>Beneficio</th>
          <td mat-cell *matCellDef="let b">{{ tipos[b.tipo] }} del {{ b.porcentaje }} %</td>
        </ng-container>
        <ng-container matColumnDef="concepto">
          <th mat-header-cell *matHeaderCellDef>Se aplica a</th>
          <td mat-cell *matCellDef="let b">{{ b.concepto }}</td>
        </ng-container>
        <ng-container matColumnDef="vigencia">
          <th mat-header-cell *matHeaderCellDef>Vigencia</th>
          <td mat-cell *matCellDef="let b">
            Desde el {{ fecha(b.desde) }}{{ b.hasta ? ' hasta el ' + fecha(b.hasta) : '' }}
          </td>
        </ng-container>
        <ng-container matColumnDef="acta">
          <th mat-header-cell *matHeaderCellDef>Respaldo</th>
          <td mat-cell *matCellDef="let b">{{ b.acta }}</td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let fila; columns: columnas"></tr>
        <tr class="mat-row" *matNoDataRow>
          <td class="mat-cell" [attr.colspan]="columnas.length">
            <app-estado-vacio titulo="No hay becas ni descuentos registrados." />
          </td>
        </tr>
      </table>
    </div>
  `,
  styleUrl: '../../../shared/estilos/listado.scss',
  styles: `
    .bloque {
      display: block;
    }
    .encabezado {
      flex-wrap: wrap;
    }
  `,
})
export class Beneficios {
  protected readonly datos = inject(FinanzasDemoService);
  protected readonly permisos = inject(PermisosFinanzas);
  private readonly dialogo = inject(MatDialog);
  private readonly notificaciones = inject(Notificaciones);
  protected readonly fecha = formatearFecha;
  protected readonly tipos: Record<string, string> = NOMBRE_BENEFICIO;
  protected readonly columnas = ['beneficiario', 'tipo', 'concepto', 'vigencia', 'acta'];

  protected readonly filas = computed(() =>
    this.datos.beneficios().map((b) => {
      const beneficiario = this.datos.beneficiario(b.beneficiarioId);
      return {
        ...b,
        nombre: beneficiario.nombre,
        unidad: this.datos.unidad(beneficiario.unidadId).nombre,
        concepto: b.conceptoId ? this.datos.concepto(b.conceptoId).nombre : 'Todas las cuotas',
      };
    }),
  );

  protected registrar(): void {
    this.dialogo
      .open<BeneficioDialogo, void, Omit<Beneficio, 'id'>>(BeneficioDialogo, { width: '520px' })
      .afterClosed()
      .subscribe((b) => {
        if (!b) return;
        this.datos.registrarBeneficio(b);
        this.notificaciones.exito('Beneficio registrado. Se aplicará a las próximas cuotas.');
      });
  }
}
