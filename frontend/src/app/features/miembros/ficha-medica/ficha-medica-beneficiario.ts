import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatStepperModule } from '@angular/material/stepper';
import { HojaFicha, Valor } from './hoja-ficha';
import { FichaAgsch, FichaMedica } from '../miembros.models';
import { FichaMedicaService } from '../miembros.service';
import {
  BLOQUES_FICHA,
  CampoFicha,
  muestraDetalle,
  RESPUESTAS_SI_NO,
  todosLosCampos,
} from './ficha-agsch';

/**
 * Ficha Médica y de Necesidades Emocionales con el formato oficial de la AGSCH. Se lee por bloques y se edita en un
 * stepper; las preguntas Sí/No piden el detalle solo cuando la respuesta es Sí. La usan los dirigentes (pestaña del
 * beneficiario) y el apoderado desde su inicio, que al guardar da su consentimiento. Los datos se guardan cifrados.
 */
@Component({
  selector: 'app-ficha-medica-beneficiario',
  imports: [
    DatePipe,
    NgTemplateOutlet,
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatChipsModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatStepperModule,
    HojaFicha,
  ],
  templateUrl: './ficha-medica-beneficiario.html',
  styleUrl: './ficha-medica-beneficiario.scss',
})
export class FichaMedicaBeneficiario {
  readonly beneficiarioId = input.required<number>();

  private readonly servicio = inject(FichaMedicaService);
  protected readonly ficha = signal<FichaMedica | null>(null);
  protected readonly editando = signal(false);
  /** Hoja con el formato oficial en computador; pasos en el celular. */
  protected readonly vista = signal<'documento' | 'pasos'>(
    typeof matchMedia === 'function' && matchMedia('(min-width: 768px)').matches
      ? 'documento'
      : 'pasos',
  );
  protected readonly bloques = BLOQUES_FICHA;
  protected readonly respuestas = RESPUESTAS_SI_NO;
  protected readonly muestraDetalle = muestraDetalle;

  private readonly campos = todosLosCampos();
  protected readonly formulario = new FormRecord<FormControl<Valor>>(
    Object.fromEntries(
      this.campos.map((c) => [
        c.clave,
        new FormControl<Valor>(c.tipo === 'enfermedades' ? [] : null),
      ]),
    ),
  );
  protected readonly consentimiento = new FormControl(false, { nonNullable: true });
  protected readonly valores = toSignal(this.formulario.valueChanges, {
    initialValue: this.formulario.getRawValue(),
  });
  private readonly conConsentimiento = toSignal(this.consentimiento.valueChanges, {
    initialValue: false,
  });

  /** El apoderado solo puede guardar si confirma que la información es real y autoriza su uso. */
  protected readonly puedeGuardar = computed(
    () => !this.ficha()?.esApoderado || this.conConsentimiento(),
  );

  constructor() {
    effect(() => this.servicio.obtener(this.beneficiarioId()).subscribe((f) => this.ficha.set(f)));
  }

  protected valor(clave: string): Valor {
    return (this.valores()[clave] as Valor) ?? null;
  }

  protected editar(): void {
    const actual = this.ficha()?.formulario ?? {};
    this.formulario.reset(
      Object.fromEntries(
        this.campos.map((c) => [
          c.clave,
          (actual[c.clave] as Valor) ?? (c.tipo === 'enfermedades' ? [] : null),
        ]),
      ),
    );
    this.consentimiento.reset(false);
    this.editando.set(true);
  }

  protected guardar(): void {
    // Lo que quedó escondido (detalles de preguntas respondidas No) no se envía.
    const datos = this.formulario.getRawValue();
    const formulario: FichaAgsch = {};
    const recorrer = (campos: CampoFicha[]) => {
      for (const c of campos) {
        const v = datos[c.clave];
        formulario[c.clave] = typeof v === 'string' ? v.trim() || null : v;
        if (c.detalle && muestraDetalle(c, v)) recorrer(c.detalle);
      }
    };
    recorrer(this.bloques.flatMap((b) => b.campos));
    formulario.enfermedades ??= [];

    this.servicio
      .guardar(this.beneficiarioId(), formulario, this.consentimiento.value)
      .subscribe((f) => {
        this.ficha.set(f);
        this.editando.set(false);
      });
  }

  /** Hay cambios en la ficha que aún no se guardan. */
  tieneCambiosSinGuardar(): boolean {
    return this.editando() && this.formulario.dirty;
  }

  /** Imprime solo la hoja (o la guarda como PDF desde el diálogo de impresión). */
  protected imprimir(): void {
    window.print();
  }

  protected revisar(): void {
    this.servicio.revisar(this.beneficiarioId()).subscribe((f) => this.ficha.set(f));
  }
}
