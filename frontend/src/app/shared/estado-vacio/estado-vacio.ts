import { Component, input } from '@angular/core';

export type IlustracionVacio = 'lista-vacia' | 'sin-resultados' | 'todo-al-dia' | 'sin-acceso';

/**
 * Estado vacío con la ilustración de la línea de montañas, una frase útil y una acción opcional
 * (lo que se proyecte dentro del componente, por ejemplo un botón).
 */
@Component({
  selector: 'app-estado-vacio',
  template: `
    <img
      [src]="'iconos/estados-vacios/' + ilustracion() + '.svg'"
      alt=""
      width="200"
      height="133"
    />
    <p class="titulo m-0">{{ titulo() }}</p>
    @if (texto()) {
      <p class="texto-secundario m-0">{{ texto() }}</p>
    }
    <div class="accion"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 24px 16px;
      text-align: center;
    }
    img {
      max-width: 60%;
      height: auto;
      margin-bottom: 8px;
    }
    .titulo {
      font: var(--mat-sys-title-medium);
      color: var(--mat-sys-on-surface);
    }
    .accion:not(:empty) {
      margin-top: 8px;
    }
  `,
})
export class EstadoVacio {
  readonly ilustracion = input<IlustracionVacio>('lista-vacia');
  readonly titulo = input.required<string>();
  readonly texto = input('');
}
