import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Observable } from 'rxjs';
import { proveerFechas } from '../../core/i18n/fechas';
import { protegerDialogo } from '../../shared/confirmacion/confirmacion';
import { Unidad, VoluntarioResumen } from '../miembros/miembros.models';
import { UnidadesService, VoluntariosService } from '../miembros/miembros.service';
import { aFechaHoraLocal, hora, tituloDia } from './calendario';
import {
  ESTADOS_EVENTO,
  etiquetaEstado,
  Evento,
  SolicitudEvento,
  TIPOS_EVENTO,
  tipoEvento,
} from './eventos.models';
import { EventosService } from './eventos.service';

export interface DatosEventoDialogo {
  evento?: Evento;
  /** Día elegido en el calendario al crear. */
  dia?: Date;
}

/** Crea o edita un evento; si quien lo abre no puede editarlo, muestra el detalle en solo lectura. */
@Component({
  selector: 'app-evento-dialogo',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  providers: [proveerFechas()],
  template: `
    @if (soloLectura) {
      @let e = datos.evento!;
      <h2 mat-dialog-title>{{ e.titulo }}</h2>
      <mat-dialog-content>
        <p class="m-0 mb-3">
          <span
            class="tipo"
            [style.background-color]="tipo(e.tipo).fondo"
            [style.color]="tipo(e.tipo).texto"
          >
            {{ tipo(e.tipo).etiqueta }}
          </span>
          · {{ estado(e.estado) }}
        </p>
        <dl class="m-0">
          <dt>Cuándo</dt>
          <dd>{{ cuando(e) }}</dd>
          @if (e.lugar) {
            <dt>Lugar</dt>
            <dd>{{ e.lugar }}</dd>
          }
          <dt>Participan</dt>
          <dd>{{ e.deTodoElGrupo ? 'Todo el grupo' : nombresUnidades(e) }}</dd>
          @if (e.responsable) {
            <dt>Responsable</dt>
            <dd>{{ e.responsable }}</dd>
          }
          @if (e.descripcion) {
            <dt>Descripción</dt>
            <dd class="parrafo">{{ e.descripcion }}</dd>
          }
        </dl>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-flat-button mat-dialog-close>Cerrar</button>
      </mat-dialog-actions>
    } @else {
      <h2 mat-dialog-title>{{ datos.evento ? 'Editar evento' : 'Crear evento' }}</h2>
      <mat-dialog-content>
        <form [formGroup]="formulario" id="form-evento" class="flex-col" (ngSubmit)="guardar()">
          <mat-form-field appearance="outline">
            <mat-label>Título</mat-label>
            <input matInput formControlName="titulo" maxlength="120" />
            <mat-error>Ingresa el título.</mat-error>
          </mat-form-field>
          <div class="flex gap-2 fila">
            <mat-form-field appearance="outline" class="flex-1">
              <mat-label>Tipo</mat-label>
              <mat-select formControlName="tipo">
                @for (t of tipos; track t.valor) {
                  <mat-option [value]="t.valor">{{ t.etiqueta }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline" class="flex-1">
              <mat-label>Estado</mat-label>
              <mat-select formControlName="estado">
                @for (e of estados; track e.valor) {
                  <mat-option [value]="e.valor">{{ e.etiqueta }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
          <div class="flex gap-2 fila">
            <mat-form-field appearance="outline" class="flex-1">
              <mat-label>Inicio</mat-label>
              <input matInput [matDatepicker]="pickerInicio" formControlName="fechaInicio" />
              <mat-datepicker-toggle matIconSuffix [for]="pickerInicio" />
              <mat-datepicker #pickerInicio />
              <mat-error>Elige la fecha de inicio.</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="hora">
              <mat-label>Hora</mat-label>
              <input matInput type="time" formControlName="horaInicio" />
            </mat-form-field>
          </div>
          <div class="flex gap-2 fila">
            <mat-form-field appearance="outline" class="flex-1">
              <mat-label>Término</mat-label>
              <input
                matInput
                [matDatepicker]="pickerFin"
                formControlName="fechaFin"
                [min]="formulario.value.fechaInicio"
              />
              <mat-datepicker-toggle matIconSuffix [for]="pickerFin" />
              <mat-datepicker #pickerFin />
              <mat-error>Elige la fecha de término.</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="hora">
              <mat-label>Hora</mat-label>
              <input matInput type="time" formControlName="horaFin" />
            </mat-form-field>
          </div>
          <mat-form-field appearance="outline">
            <mat-label>Lugar</mat-label>
            <input matInput formControlName="lugar" maxlength="160" />
          </mat-form-field>
          <mat-checkbox formControlName="deTodoElGrupo" class="mb-2"
            >Es de todo el grupo</mat-checkbox
          >
          @if (!formulario.value.deTodoElGrupo) {
            <mat-form-field appearance="outline">
              <mat-label>Unidades</mat-label>
              <mat-select formControlName="unidades" multiple>
                @for (u of unidades(); track u.id) {
                  <mat-option [value]="u.id">{{ u.nombre }}</mat-option>
                }
              </mat-select>
              <mat-error>Elige al menos una unidad.</mat-error>
            </mat-form-field>
          }
          <mat-form-field appearance="outline">
            <mat-label>Responsable</mat-label>
            <mat-select formControlName="responsableId">
              <mat-option [value]="null">Sin asignar</mat-option>
              @for (v of voluntarios(); track v.id) {
                <mat-option [value]="v.id">{{ v.nombres }} {{ v.apellidos }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Descripción</mat-label>
            <textarea matInput formControlName="descripcion" rows="3" maxlength="2000"></textarea>
          </mat-form-field>
          @if (avisoSalida()) {
            <p class="aviso flex items-center gap-2 m-0 p-3">
              <mat-icon>campaign</mat-icon>
              Recuerda informar la salida al distrito con 15 días consecutivos de anticipación{{
                formulario.getRawValue().tipo === 'salida'
                  ? ''
                  : ' y avisar a Bomberos, CONAF y al servicio de salud'
              }}
              (Art. 71).
            </p>
          }
        </form>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="cancelar()">Cancelar</button>
        <button mat-flat-button type="submit" form="form-evento">
          {{ datos.evento ? 'Guardar cambios' : 'Crear evento' }}
        </button>
      </mat-dialog-actions>
    }
  `,
  styles: `
    .hora {
      width: 130px;
    }
    .tipo {
      padding: 2px 10px;
      border-radius: 8px;
      font: var(--mat-sys-label-large);
    }
    .aviso {
      border-radius: 12px;
      background-color: var(--mat-sys-tertiary-container);
      color: var(--mat-sys-on-tertiary-container);
    }
    dt {
      font: var(--mat-sys-label-large);
      color: var(--mat-sys-on-surface-variant);
    }
    dd {
      margin: 0 0 12px;
    }
    .parrafo {
      white-space: pre-line;
    }
    @media (max-width: 599px) {
      .fila {
        flex-direction: column;
        gap: 0;
      }
      .hora {
        width: auto;
      }
    }
  `,
})
export class EventoDialogo {
  protected readonly datos = inject<DatosEventoDialogo>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<EventoDialogo, Evento>);
  private readonly servicio = inject(EventosService);
  protected readonly soloLectura = !!this.datos.evento && !this.datos.evento.puedeEditar;
  protected readonly tipos = TIPOS_EVENTO;
  protected readonly estados = ESTADOS_EVENTO;
  protected readonly tipo = tipoEvento;
  protected readonly estado = etiquetaEstado;
  protected readonly hora = hora;
  protected readonly unidades = signal<Unidad[]>([]);
  protected readonly voluntarios = signal<VoluntarioResumen[]>([]);

  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    titulo: ['', [Validators.required, Validators.maxLength(120)]],
    tipo: ['dia-actividades'],
    estado: ['preparacion'],
    fechaInicio: [null as Date | null, Validators.required],
    horaInicio: ['10:00', Validators.required],
    fechaFin: [null as Date | null, Validators.required],
    horaFin: ['13:00', Validators.required],
    lugar: [''],
    deTodoElGrupo: [false],
    unidades: [[] as number[]],
    responsableId: [null as number | null],
    descripcion: [''],
  });
  protected readonly cancelar = protegerDialogo(this.ref, this.formulario);

  constructor() {
    if (this.soloLectura) return;
    const e = this.datos.evento;
    if (e) {
      this.formulario.patchValue({
        titulo: e.titulo,
        tipo: e.tipo,
        estado: e.estado,
        fechaInicio: new Date(e.inicio),
        horaInicio: hora(e.inicio),
        fechaFin: new Date(e.fin),
        horaFin: hora(e.fin),
        lugar: e.lugar ?? '',
        deTodoElGrupo: e.deTodoElGrupo,
        unidades: e.unidades.map((u) => u.id),
        responsableId: e.responsableId,
        descripcion: e.descripcion ?? '',
      });
    } else if (this.datos.dia) {
      this.formulario.patchValue({ fechaInicio: this.datos.dia, fechaFin: this.datos.dia });
    }
    inject(UnidadesService)
      .listar()
      .subscribe((u) => this.unidades.set(u));
    inject(VoluntariosService)
      .listar({ tamano: 100, conCargo: true })
      .subscribe((p) => this.voluntarios.set(p.elementos));
  }

  /** Salida o excursión que empieza en menos de 15 días. */
  protected avisoSalida(): boolean {
    const { tipo, fechaInicio, estado } = this.formulario.getRawValue();
    if (!fechaInicio || !['salida', 'excursion', 'campamento'].includes(tipo)) return false;
    if (!['preparacion', 'confirmado'].includes(estado)) return false;
    const dias = (fechaInicio.getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000;
    return dias >= 0 && dias < 15;
  }

  /** "sábado 5 de diciembre, 09:00 – 17:00" o, si dura varios días, con ambas fechas. */
  protected cuando(e: Evento): string {
    const inicio = `${tituloDia(new Date(e.inicio))}, ${hora(e.inicio)}`;
    const fin =
      e.inicio.slice(0, 10) === e.fin.slice(0, 10)
        ? hora(e.fin)
        : `${tituloDia(new Date(e.fin))}, ${hora(e.fin)}`;
    return `${inicio} – ${fin}`;
  }

  protected nombresUnidades(e: Evento): string {
    return e.unidades.map((u) => u.nombre).join(', ');
  }

  protected guardar(): void {
    const v = this.formulario.getRawValue();
    if (this.formulario.invalid || (!v.deTodoElGrupo && v.unidades.length === 0)) {
      this.formulario.markAllAsTouched();
      if (!v.deTodoElGrupo && v.unidades.length === 0) {
        this.formulario.controls.unidades.setErrors({ required: true });
      }
      return;
    }
    const solicitud: SolicitudEvento = {
      titulo: v.titulo.trim(),
      tipo: v.tipo,
      estado: v.estado,
      inicio: aFechaHoraLocal(v.fechaInicio!, v.horaInicio),
      fin: aFechaHoraLocal(v.fechaFin!, v.horaFin),
      lugar: v.lugar.trim() || null,
      deTodoElGrupo: v.deTodoElGrupo,
      unidades: v.deTodoElGrupo ? [] : v.unidades,
      responsableId: v.responsableId,
      descripcion: v.descripcion.trim() || null,
    };
    const peticion: Observable<Evento> = this.datos.evento
      ? this.servicio.editar(this.datos.evento.id, solicitud)
      : this.servicio.crear(solicitud);
    peticion.subscribe((evento) => this.ref.close(evento));
  }
}
