import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, FormGroupDirective, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { startWith } from 'rxjs';
import { aFechaIso, formatearFecha, proveerFechas } from '../../../core/i18n/fechas';
import { ConfirmacionService, protegerDialogo } from '../../../shared/confirmacion/confirmacion';
import { Cargo, TipoCargo, Unidad, VoluntarioDetalle } from '../miembros.models';
import { UnidadesService, VoluntariosService } from '../miembros.service';

/** Cargos de un voluntario: los vigentes y su historial, asignar uno nuevo, terminarlo o eliminarlo si fue un error. */
@Component({
  selector: 'app-cargos-dialogo',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
  ],
  providers: [proveerFechas()],
  template: `
    <h2 mat-dialog-title>Cargos de {{ voluntario().nombres }} {{ voluntario().apellidos }}</h2>
    <mat-dialog-content>
      @if (voluntario().cargos.length === 0) {
        <p class="texto-secundario m-0">Aún no tiene cargos registrados.</p>
      } @else {
        <mat-list class="lista">
          @for (c of voluntario().cargos; track c.id) {
            <mat-list-item [class.terminado]="!c.vigente">
              <mat-icon matListItemIcon>{{ c.vigente ? 'badge' : 'history' }}</mat-icon>
              <span matListItemTitle
                >{{ c.cargo }}{{ c.detalle ? ' (' + c.detalle + ')' : ''
                }}{{ c.unidad ? ' · ' + c.unidad : '' }}</span
              >
              <span matListItemLine>
                Desde {{ fecha(c.fechaInicio)
                }}{{ c.fechaTermino ? ' hasta ' + fecha(c.fechaTermino) : '' }}
                {{ c.vigente ? '· Vigente' : '' }}
                {{ c.designadoPor ? '· Designó: ' + c.designadoPor : '' }}
                {{ c.actaReferencia ? '· Acta ' + c.actaReferencia : '' }}
              </span>
              <div matListItemMeta class="flex">
                @if (c.vigente) {
                  <button
                    mat-icon-button
                    (click)="terminar(c)"
                    matTooltip="Terminar cargo"
                    aria-label="Terminar cargo"
                  >
                    <mat-icon>event_busy</mat-icon>
                  </button>
                }
                <button
                  mat-icon-button
                  (click)="eliminar(c)"
                  matTooltip="Eliminar (registro erróneo)"
                  aria-label="Eliminar cargo"
                >
                  <mat-icon>delete</mat-icon>
                </button>
              </div>
            </mat-list-item>
          }
        </mat-list>
      }

      <h3 class="subtitulo mt-3 mb-2">Asignar cargo</h3>
      <form [formGroup]="formulario" id="form-cargo" class="grilla-form" (ngSubmit)="agregar()">
        <mat-form-field appearance="outline" class="completo">
          <mat-label>Cargo</mat-label>
          <mat-select formControlName="tipoCargoId">
            @for (t of tipos(); track t.id) {
              <mat-option [value]="t.id">{{ t.nombre }}</mat-option>
            }
          </mat-select>
          <mat-error>Elige el cargo.</mat-error>
        </mat-form-field>
        @if (tipoElegido()?.alcance !== 'grupo') {
          <mat-form-field appearance="outline">
            <mat-label>{{
              tipoElegido()?.alcance === 'unidad' ? 'Unidad' : 'Unidad (opcional)'
            }}</mat-label>
            <mat-select formControlName="unidadId">
              @if (tipoElegido()?.alcance !== 'unidad') {
                <mat-option [value]="null">Sin unidad</mat-option>
              }
              @for (u of unidades(); track u.id) {
                <mat-option [value]="u.id">{{ u.nombre }}</mat-option>
              }
            </mat-select>
            <mat-error>Este cargo es de una unidad: selecciónala.</mat-error>
          </mat-form-field>
        }
        <mat-form-field appearance="outline">
          <mat-label>Desde</mat-label>
          <input
            matInput
            formControlName="fechaInicio"
            [matDatepicker]="picker"
            [max]="hoy"
            placeholder="dd-mm-aaaa"
          />
          <mat-datepicker-toggle matIconSuffix [for]="picker" />
          <mat-datepicker #picker />
          <mat-error>Ingresa una fecha válida.</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Designado por (opcional)</mat-label>
          <input matInput formControlName="designadoPor" maxlength="120" />
          <mat-hint>Por ejemplo, Consejo de Grupo</mat-hint>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Acta (opcional)</mat-label>
          <input matInput formControlName="actaReferencia" maxlength="60" />
          <mat-hint>N° o fecha del acta del Consejo</mat-hint>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancelar()">Cerrar</button>
      <button mat-flat-button type="submit" form="form-cargo">Asignar cargo</button>
    </mat-dialog-actions>
  `,
  styles: `
    .lista {
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
    }
    .terminado {
      opacity: 0.7;
    }
    .subtitulo {
      font: var(--mat-sys-title-small);
    }
    .grilla-form {
      display: grid;
      grid-template-columns: 1fr 1fr;
      column-gap: 16px;
    }
    .completo {
      grid-column: 1 / -1;
    }
    @media (max-width: 599px) {
      .grilla-form {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class CargosDialogo {
  private readonly servicio = inject(VoluntariosService);
  private readonly ref = inject(MatDialogRef<CargosDialogo>);
  private readonly confirmacion = inject(ConfirmacionService);
  protected readonly voluntario = signal(inject<VoluntarioDetalle>(MAT_DIALOG_DATA));
  protected readonly unidades = signal<Unidad[]>([]);
  protected readonly hoy = new Date();
  protected readonly fecha = formatearFecha;
  private readonly directivaFormulario = viewChild.required(FormGroupDirective);

  protected readonly tipos = signal<TipoCargo[]>([]);

  protected readonly formulario = inject(FormBuilder).group({
    tipoCargoId: [null as number | null, Validators.required],
    unidadId: [null as number | null],
    fechaInicio: [new Date() as Date | null, Validators.required],
    designadoPor: ['', Validators.maxLength(120)],
    actaReferencia: ['', Validators.maxLength(60)],
  });
  protected readonly cancelar = protegerDialogo(this.ref, this.formulario);

  private readonly tipoCargoId = toSignal(
    this.formulario.controls.tipoCargoId.valueChanges.pipe(startWith(null)),
  );
  protected readonly tipoElegido = computed(() =>
    this.tipos().find((t) => t.id === this.tipoCargoId()),
  );

  constructor() {
    inject(UnidadesService)
      .listar()
      .subscribe((u) => this.unidades.set(u));
    this.servicio.tiposCargo().subscribe((t) => this.tipos.set(t));
    // La unidad es obligatoria solo en los cargos de unidad (RU, AU, representante de rama).
    this.formulario.controls.tipoCargoId.valueChanges.subscribe((id) => {
      const unidad = this.formulario.controls.unidadId;
      const alcance = this.tipos().find((t) => t.id === id)?.alcance;
      unidad.setValidators(alcance === 'unidad' ? Validators.required : null);
      if (alcance === 'grupo') unidad.setValue(null);
      unidad.updateValueAndValidity();
    });
  }

  protected agregar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valor = this.formulario.getRawValue();
    this.servicio
      .agregarCargo(this.voluntario().id, {
        tipoCargoId: valor.tipoCargoId!,
        unidadId: valor.unidadId,
        fechaInicio: aFechaIso(valor.fechaInicio!),
        fechaTermino: null,
        designadoPor: valor.designadoPor?.trim() || null,
        actaReferencia: valor.actaReferencia?.trim() || null,
      })
      .subscribe((v) => {
        this.voluntario.set(v);
        // resetForm también limpia el estado "enviado", para que no aparezcan errores en el formulario vacío.
        this.directivaFormulario().resetForm({
          tipoCargoId: null,
          unidadId: null,
          fechaInicio: new Date(),
          designadoPor: '',
          actaReferencia: '',
        });
      });
  }

  protected terminar(cargo: Cargo): void {
    this.confirmacion
      .ejecutar(
        {
          titulo: 'Terminar cargo',
          mensaje: `El cargo "${cargo.cargo}" quedará terminado con fecha de hoy y pasará al historial.`,
          confirmar: 'Terminar',
        },
        () => this.servicio.terminarCargo(this.voluntario().id, cargo.id, null),
      )
      .subscribe((v) => this.voluntario.set(v));
  }

  protected eliminar(cargo: Cargo): void {
    this.confirmacion
      .ejecutar(
        {
          tipo: 'eliminar',
          titulo: 'Eliminar cargo',
          mensaje: `Se eliminará el registro "${cargo.cargo}". Úsalo solo si fue un error; para cerrar un cargo, termínalo.`,
          confirmar: 'Eliminar',
        },
        () => this.servicio.eliminarCargo(this.voluntario().id, cargo.id),
      )
      .subscribe((v) => this.voluntario.set(v));
  }
}
