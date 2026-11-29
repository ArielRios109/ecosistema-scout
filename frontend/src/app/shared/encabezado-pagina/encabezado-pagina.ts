import { Component, input } from '@angular/core';

/**
 * Encabezado común de las páginas: título, descripción y, a la derecha, las acciones principales
 * (se proyectan como contenido). En el celular las acciones pasan debajo.
 */
@Component({
  selector: 'app-encabezado-pagina',
  template: `
    <div class="textos">
      <h1 class="titulo-grande m-0">{{ titulo() }}</h1>
      @if (descripcion()) {
        <p class="texto-secundario m-0 mt-1">{{ descripcion() }}</p>
      }
    </div>
    <div class="acciones">
      <ng-content />
    </div>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      margin-bottom: 16px;
    }
    .acciones {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .acciones:empty {
      display: none;
    }
    @media (max-width: 599px) {
      :host {
        flex-direction: column;
        align-items: stretch;
      }
    }
  `,
})
export class EncabezadoPagina {
  readonly titulo = input.required<string>();
  readonly descripcion = input<string | null>(null);
}
