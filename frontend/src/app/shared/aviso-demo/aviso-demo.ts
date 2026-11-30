import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Franja que avisa que la pantalla usa datos de demostración que no se guardan. */
@Component({
  selector: 'app-aviso-demo',
  imports: [MatIconModule],
  template: `
    <mat-icon aria-hidden="true">science</mat-icon>
    <span>{{ texto() }}</span>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      margin-bottom: 16px;
      border-radius: 8px;
      background: var(--mat-sys-secondary-container);
      color: var(--mat-sys-on-secondary-container);
      font: var(--mat-sys-body-small);
    }
  `,
})
export class AvisoDemo {
  readonly texto = input(
    'Demostración con datos ficticios: puedes probar las acciones, pero los cambios se pierden al recargar la página.',
  );
}
