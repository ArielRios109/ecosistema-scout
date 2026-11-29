import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { FichaMedica } from '../miembros/miembros.models';
import { FichaMedicaService } from '../miembros/miembros.service';

/** Campos de la ficha en el orden en que se muestran. */
const CAMPOS: { campo: keyof FichaMedica; etiqueta: string }[] = [
  { campo: 'prevision', etiqueta: 'Previsión' },
  { campo: 'grupoSanguineo', etiqueta: 'Grupo sanguíneo' },
  { campo: 'alergias', etiqueta: 'Alergias' },
  { campo: 'enfermedades', etiqueta: 'Enfermedades' },
  { campo: 'medicamentos', etiqueta: 'Medicamentos' },
  { campo: 'restriccionesAlimentarias', etiqueta: 'Restricciones alimentarias' },
  { campo: 'necesidadesEmocionales', etiqueta: 'Necesidades emocionales' },
];

/** Ficha médica en solo lectura, para que el apoderado revise la de su hijo o hija desde el inicio. */
@Component({
  selector: 'app-ficha-medica-lectura',
  imports: [MatDialogModule, MatButtonModule, DatePipe],
  template: `
    <h2 mat-dialog-title>Ficha médica de {{ datos.nombre }}</h2>
    <mat-dialog-content>
      @if (ficha(); as f) {
        @if (f.existe) {
          <dl class="m-0">
            @for (c of campos; track c.campo) {
              <dt>{{ c.etiqueta }}</dt>
              <dd>{{ f[c.campo] || '—' }}</dd>
            }
          </dl>
          <p class="texto-secundario mb-0">
            Actualizada el {{ f.actualizadaEl | date: 'dd-MM-yyyy' }}.
            @if (f.desactualizada) {
              Tiene más tiempo del permitido: pide a su dirigente actualizarla.
            }
          </p>
        } @else {
          <p class="m-0">Aún no tiene ficha médica. Pide a su dirigente completarla.</p>
        }
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button mat-dialog-close>Cerrar</button>
    </mat-dialog-actions>
  `,
  styles: `
    dt {
      font: var(--mat-sys-label-large);
      color: var(--mat-sys-on-surface-variant);
    }
    dd {
      margin: 0 0 12px;
    }
  `,
})
export class FichaMedicaLectura {
  protected readonly datos = inject<{ id: number; nombre: string }>(MAT_DIALOG_DATA);
  protected readonly campos = CAMPOS;
  protected readonly ficha = signal<FichaMedica | null>(null);

  constructor() {
    inject(FichaMedicaService)
      .obtener(this.datos.id)
      .subscribe((f) => this.ficha.set(f));
  }
}
