import { HttpClient, HttpContext } from '@angular/common/http';
import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MOSTRAR_MENSAJE_EXITO } from '../../core/api/respuesta-interceptor';
import { ConCambiosSinGuardar } from '../../shared/confirmacion/cambios-sin-guardar.guard';

export interface ConfiguracionGrupo {
  nombreGrupo: string;
  numeroGrupo: string | null;
  distrito: string | null;
  zona: string | null;
  maximoPorUnidad: number;
  maximoSeisena: number;
  maximoPatrulla: number;
  mesesVigenciaFicha: number;
  edadEgreso: number;
  edadMaxima: number;
  mesesVigenciaImagen: number;
  semanasInscripcionImpaga: number;
}

const URL = '/api/base/configuracion';

/** Reglas numéricas del PGS: etiqueta, rango y ayuda de cada campo. */
const REGLAS: {
  campo: keyof ConfiguracionGrupo;
  etiqueta: string;
  min: number;
  max: number;
  ayuda: string;
}[] = [
  {
    campo: 'maximoPorUnidad',
    etiqueta: 'Máximo por unidad',
    min: 1,
    max: 200,
    ayuda: 'Beneficiarios activos (PGS: 32)',
  },
  {
    campo: 'maximoSeisena',
    etiqueta: 'Máximo por seisena',
    min: 1,
    max: 50,
    ayuda: 'Golondrinas y lobatos (PGS: 6)',
  },
  {
    campo: 'maximoPatrulla',
    etiqueta: 'Máximo por patrulla, comunidad o equipo',
    min: 1,
    max: 50,
    ayuda: 'PGS: 8',
  },
  {
    campo: 'edadEgreso',
    etiqueta: 'Edad de egreso',
    min: 5,
    max: 30,
    ayuda: 'Desde aquí se avisa el egreso (PGS: 18)',
  },
  {
    campo: 'edadMaxima',
    etiqueta: 'Edad máxima',
    min: 5,
    max: 30,
    ayuda: 'Desde aquí se avisa que ya no participa (PGS: 21)',
  },
  {
    campo: 'mesesVigenciaFicha',
    etiqueta: 'Vigencia de la ficha médica',
    min: 1,
    max: 24,
    ayuda: 'Meses (PGS: 3)',
  },
  {
    campo: 'mesesVigenciaImagen',
    etiqueta: 'Vigencia de la autorización de imagen y voz',
    min: 1,
    max: 60,
    ayuda: 'Meses (PGS: 12)',
  },
  {
    campo: 'semanasInscripcionImpaga',
    etiqueta: 'Aviso de inscripción impaga',
    min: 1,
    max: 52,
    ayuda: 'Semanas (PGS: 2)',
  },
];

/** Datos del grupo y reglas del PGS que cada grupo ajusta. Las reglas no bloquean: se usan para avisar. */
@Component({
  selector: 'app-configuracion',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  template: `
    <h1 class="titulo-grande m-0">Configuración del grupo</h1>
    <p class="texto-secundario m-0 mt-1">
      Datos del grupo y reglas del PGS. Cuando una regla no se cumple, Talí avisa, pero no impide
      registrar.
    </p>

    <form [formGroup]="formulario" (ngSubmit)="guardar()" class="mt-3 flex-col gap-3">
      <mat-card appearance="outlined">
        <mat-card-header><mat-card-title>Datos del grupo</mat-card-title></mat-card-header>
        <mat-card-content class="grilla mt-2">
          <mat-form-field appearance="outline">
            <mat-label>Nombre del grupo</mat-label>
            <input matInput formControlName="nombreGrupo" maxlength="120" />
            @if (formulario.controls.nombreGrupo.hasError('required')) {
              <mat-error>Ingresa el nombre del grupo.</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Número</mat-label>
            <input matInput formControlName="numeroGrupo" maxlength="20" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Distrito</mat-label>
            <input matInput formControlName="distrito" maxlength="80" />
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Zona</mat-label>
            <input matInput formControlName="zona" maxlength="80" />
          </mat-form-field>
        </mat-card-content>
      </mat-card>

      <mat-card appearance="outlined">
        <mat-card-header><mat-card-title>Reglas del PGS</mat-card-title></mat-card-header>
        <mat-card-content class="grilla mt-2">
          @for (regla of reglas; track regla.campo) {
            <mat-form-field appearance="outline">
              <mat-label>{{ regla.etiqueta }}</mat-label>
              <input
                matInput
                type="number"
                [formControlName]="regla.campo"
                [min]="regla.min"
                [max]="regla.max"
              />
              <mat-hint>{{ regla.ayuda }}</mat-hint>
              <mat-error>Ingresa un valor entre {{ regla.min }} y {{ regla.max }}.</mat-error>
            </mat-form-field>
          }
        </mat-card-content>
      </mat-card>

      <div class="flex justify-end">
        <button
          mat-flat-button
          type="submit"
          [disabled]="formulario.invalid || formulario.pristine"
        >
          Guardar
        </button>
      </div>
    </form>
  `,
  styles: `
    .grilla {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 16px;
    }
  `,
})
export class Configuracion implements OnInit, ConCambiosSinGuardar {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly reglas = REGLAS;
  protected readonly formulario = this.fb.group({
    nombreGrupo: ['', [Validators.required, Validators.maxLength(120)]],
    numeroGrupo: [''],
    distrito: [''],
    zona: [''],
    ...Object.fromEntries(
      REGLAS.map((r) => [
        r.campo,
        [0, [Validators.required, Validators.min(r.min), Validators.max(r.max)]],
      ]),
    ),
  });

  ngOnInit(): void {
    this.http.get<ConfiguracionGrupo>(URL).subscribe((c) => this.formulario.reset(c as never));
  }

  tieneCambiosSinGuardar(): boolean {
    return this.formulario.dirty;
  }

  protected guardar(): void {
    if (this.formulario.invalid) return;
    const contexto = new HttpContext().set(MOSTRAR_MENSAJE_EXITO, true);
    this.http
      .put<ConfiguracionGrupo>(URL, this.formulario.getRawValue(), { context: contexto })
      .subscribe((c) => this.formulario.reset(c as never));
  }
}
