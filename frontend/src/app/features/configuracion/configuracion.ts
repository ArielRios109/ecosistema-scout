import { HttpClient, HttpContext } from '@angular/common/http';
import { Component, inject, OnInit } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MOSTRAR_MENSAJE_EXITO } from '../../core/api/respuesta-interceptor';
import { ConCambiosSinGuardar } from '../../shared/confirmacion/cambios-sin-guardar.guard';
import { etiquetaRama } from '../miembros/miembros.models';
import { EncabezadoPagina } from '../../shared/encabezado-pagina/encabezado-pagina';

export interface ConfiguracionGrupo {
  nombreGrupo: string;
  numeroGrupo: string | null;
  distrito: string | null;
  zona: string | null;
  limites: LimiteRama[];
  mesesVigenciaFicha: number;
  edadEgreso: number;
  edadMaxima: number;
  mesesVigenciaImagen: number;
  semanasInscripcionImpaga: number;
}

/** Tamaño sugerido de la unidad y de sus subgrupos (de los manuales de rama). */
export interface LimiteRama {
  rama: string;
  unidad: number;
  subgrupo: number;
}

/** Nombre del subgrupo de cada rama, igual que en la API. */
const SUBGRUPO: Record<string, string> = {
  golondrinas: 'colonia',
  lobatos: 'seisena',
  guias: 'patrulla',
  scouts: 'patrulla',
  pioneros: 'comunidad',
  caminantes: 'equipo',
};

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
    EncabezadoPagina,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
  ],
  template: `
    <app-encabezado-pagina
      titulo="Configuración del grupo"
      descripcion="Datos del grupo y reglas del PGS. Cuando una regla no se cumple, Talí avisa, pero no impide registrar."
    />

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
        <mat-card-header>
          <mat-card-title>Tamaño de las unidades</mat-card-title>
          <mat-card-subtitle>
            Valores sugeridos por los manuales de rama. Si se superan, Talí avisa al inscribir.
          </mat-card-subtitle>
        </mat-card-header>
        <mat-card-content class="mt-2" formArrayName="limites">
          @for (fila of limites.controls; track $index) {
            <div class="fila-rama" [formGroupName]="$index">
              <span class="rama">{{ etiquetaRama(fila.getRawValue().rama) }}</span>
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Por unidad</mat-label>
                <input matInput type="number" formControlName="unidad" min="1" max="200" />
              </mat-form-field>
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>Por {{ subgrupo[fila.getRawValue().rama] }}</mat-label>
                <input matInput type="number" formControlName="subgrupo" min="1" max="50" />
              </mat-form-field>
            </div>
          }
        </mat-card-content>
      </mat-card>

      <mat-card appearance="outlined">
        <mat-card-header><mat-card-title>Edades y vigencias</mat-card-title></mat-card-header>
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
    .fila-rama {
      display: grid;
      grid-template-columns: minmax(160px, 1fr) minmax(110px, 160px) minmax(110px, 160px);
      align-items: center;
      gap: 12px;
      padding-block: 6px;
    }
    .rama {
      font: var(--mat-sys-title-small);
    }
    @media (max-width: 599px) {
      .fila-rama {
        grid-template-columns: 1fr 1fr;
      }
      .rama {
        grid-column: 1 / -1;
      }
    }
  `,
})
export class Configuracion implements OnInit, ConCambiosSinGuardar {
  private readonly http = inject(HttpClient);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly reglas = REGLAS;
  protected readonly etiquetaRama = etiquetaRama;
  protected readonly subgrupo = SUBGRUPO;
  protected readonly formulario = this.fb.group({
    nombreGrupo: ['', [Validators.required, Validators.maxLength(120)]],
    numeroGrupo: [''],
    distrito: [''],
    zona: [''],
    limites: this.fb.array<ReturnType<typeof this.filaLimite>>([]),
    ...Object.fromEntries(
      REGLAS.map((r) => [
        r.campo,
        [0, [Validators.required, Validators.min(r.min), Validators.max(r.max)]],
      ]),
    ),
  });

  protected get limites(): FormArray {
    return this.formulario.controls.limites as FormArray;
  }

  ngOnInit(): void {
    this.http.get<ConfiguracionGrupo>(URL).subscribe((c) => this.cargar(c));
  }

  private filaLimite(l: LimiteRama) {
    return this.fb.group({
      rama: [l.rama],
      unidad: [l.unidad, [Validators.required, Validators.min(1), Validators.max(200)]],
      subgrupo: [l.subgrupo, [Validators.required, Validators.min(1), Validators.max(50)]],
    });
  }

  /** Arma una fila por rama y luego carga el resto de los valores. */
  private cargar(c: ConfiguracionGrupo): void {
    this.limites.clear();
    c.limites.forEach((l) => this.limites.push(this.filaLimite(l)));
    this.formulario.reset(c as never);
  }

  tieneCambiosSinGuardar(): boolean {
    return this.formulario.dirty;
  }

  protected guardar(): void {
    if (this.formulario.invalid) return;
    const contexto = new HttpContext().set(MOSTRAR_MENSAJE_EXITO, true);
    this.http
      .put<ConfiguracionGrupo>(URL, this.formulario.getRawValue(), { context: contexto })
      .subscribe((c) => this.cargar(c));
  }
}
