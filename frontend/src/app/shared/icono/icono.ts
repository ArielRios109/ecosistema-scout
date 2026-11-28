import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Muestra un ícono de Material Symbols o uno propio de Talí (nombre con el prefijo `tali:`). */
@Component({
  selector: 'app-icono',
  imports: [MatIconModule],
  template: `
    @if (nombre().startsWith('tali:')) {
      <mat-icon [svgIcon]="nombre()" />
    } @else {
      <mat-icon>{{ nombre() }}</mat-icon>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
    }
  `,
})
export class Icono {
  readonly nombre = input.required<string>();
}
