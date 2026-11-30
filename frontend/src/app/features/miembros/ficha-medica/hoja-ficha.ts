import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { FormControl, FormRecord, ReactiveFormsModule } from '@angular/forms';
import { TextFieldModule } from '@angular/cdk/text-field';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { formatearFecha } from '../../../core/i18n/fechas';
import { FichaAgsch, FichaMedica } from '../miembros.models';
import {
  BLOQUES_FICHA,
  CampoFicha,
  muestraDetalle,
  RESPUESTAS_SI_NO,
  TEXTO_RESPUESTA,
} from './ficha-agsch';

export type Valor = string | string[] | null;

/** Respuesta en texto para la hoja en modo lectura (null si no se respondió). */
export function textoRespuesta(campo: CampoFicha, formulario: FichaAgsch): string | null {
  const valor = formulario[campo.clave];
  if (valor == null || valor === '' || (Array.isArray(valor) && !valor.length)) return null;
  if (Array.isArray(valor)) {
    return valor.map((v) => campo.opciones?.find((o) => o.valor === v)?.etiqueta ?? v).join(', ');
  }
  if (campo.tipo === 'sino') return TEXTO_RESPUESTA[valor] ?? valor;
  return campo.opciones?.find((o) => o.valor === valor)?.etiqueta ?? valor;
}

/**
 * La ficha con la apariencia del formato oficial de la AGSCH: una hoja con sus bloques numerados y tablas de
 * pregunta y respuesta, que se llena en el mismo lugar. Sin formulario, se muestra en modo lectura (y es lo que
 * se imprime). Usa la misma definición de campos que la vista por pasos.
 */
@Component({
  selector: 'app-hoja-ficha',
  imports: [
    DatePipe,
    NgTemplateOutlet,
    ReactiveFormsModule,
    TextFieldModule,
    MatCheckboxModule,
    MatInputModule,
    MatRadioModule,
  ],
  templateUrl: './hoja-ficha.html',
  styleUrl: './hoja-ficha.scss',
})
export class HojaFicha {
  readonly ficha = input.required<FichaMedica>();
  /** Con formulario, la hoja se edita; sin él, se lee. */
  readonly formulario = input<FormRecord<FormControl<Valor>> | null>(null);
  /** Valores actuales del formulario (para mostrar los "Especifique" al marcar Sí). */
  readonly valores = input<Partial<Record<string, Valor>>>({});
  /** Consentimiento del apoderado (solo al editar como apoderado). */
  readonly consentimiento = input<FormControl<boolean> | null>(null);

  protected readonly respuestas = RESPUESTAS_SI_NO;
  protected readonly hoy = new Date();

  /** Bloques del formato: el 1 incluye los datos personales de Miembros; el 2 y el 3 son del grupo y contactos. */
  protected readonly bloques = BLOQUES_FICHA.map((b, i) => ({ ...b, numero: i === 0 ? 1 : i + 3 }));

  protected readonly respuestasGuardadas = computed<FichaAgsch>(
    () => this.ficha().formulario ?? {},
  );

  protected readonly fechaLlenado = computed(
    () => formatearFecha(this.respuestasGuardadas()['fechaLlenado'] as string | undefined) || '—',
  );

  protected controlDe(clave: string): FormControl<Valor> {
    return this.formulario()!.controls[clave];
  }

  protected valorDe(clave: string): Valor {
    return this.formulario()
      ? (this.valores()[clave] ?? null)
      : ((this.respuestasGuardadas()[clave] as Valor) ?? null);
  }

  protected muestraDetalle(campo: CampoFicha): boolean {
    return muestraDetalle(campo, this.valorDe(campo.clave));
  }

  protected texto(campo: CampoFicha): string {
    return textoRespuesta(campo, this.respuestasGuardadas()) ?? '—';
  }

  protected marcada(clave: string, opcion: string): boolean {
    const v = this.valorDe(clave);
    return Array.isArray(v) && v.includes(opcion);
  }

  /** Marca o desmarca una enfermedad de la lista. */
  protected alternar(clave: string, opcion: string, marcada: boolean): void {
    const control = this.controlDe(clave);
    const actual = (control.value as string[] | null) ?? [];
    control.setValue(marcada ? [...actual, opcion] : actual.filter((o) => o !== opcion));
    control.markAsDirty();
  }
}
