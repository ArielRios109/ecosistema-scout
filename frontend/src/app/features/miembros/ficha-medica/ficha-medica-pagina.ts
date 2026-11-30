import { Component, input, numberAttribute, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { FichaMedicaBeneficiario } from './ficha-medica-beneficiario';
import { ConCambiosSinGuardar } from '../../../shared/confirmacion/cambios-sin-guardar.guard';
import { EncabezadoPagina } from '../../../shared/encabezado-pagina/encabezado-pagina';

/**
 * Ficha médica en su propia página, para que el apoderado la llene y la actualice desde su inicio sin entrar a
 * Miembros. Quién puede verla lo decide la API.
 */
@Component({
  selector: 'app-ficha-medica-pagina',
  imports: [EncabezadoPagina, RouterLink, MatButtonModule, MatIconModule, FichaMedicaBeneficiario],
  template: `
    <a mat-button routerLink="/inicio" class="mb-2">
      <mat-icon>arrow_back</mat-icon>
      Volver al inicio
    </a>
    <app-encabezado-pagina
      titulo="Ficha médica y de necesidades emocionales"
      descripcion="Formato oficial de la AGSCH. Mantenla al día: el equipo de dirigentes la usa en las actividades."
    />
    <app-ficha-medica-beneficiario [beneficiarioId]="id()" />
  `,
})
export class FichaMedicaPagina implements ConCambiosSinGuardar {
  readonly id = input.required({ transform: numberAttribute });
  private readonly ficha = viewChild(FichaMedicaBeneficiario);

  tieneCambiosSinGuardar(): boolean {
    return this.ficha()?.tieneCambiosSinGuardar() ?? false;
  }
}
