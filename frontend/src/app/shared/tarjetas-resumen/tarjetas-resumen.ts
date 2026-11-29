import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

export interface TarjetaResumen {
  cantidad: number;
  etiqueta: string;
  icono: string;
  enlace: string;
  parametros?: Record<string, string | number | null>;
  /** Se destaca cuando hay casos que atender. */
  alerta?: boolean;
}

/** Cifras sobre un listado; cada tarjeta lleva al listado ya filtrado. */
@Component({
  selector: 'app-tarjetas-resumen',
  imports: [RouterLink, MatIconModule],
  template: `
    @for (t of tarjetas(); track t.etiqueta) {
      <a
        class="tarjeta"
        [class.alerta]="t.alerta && t.cantidad > 0"
        [routerLink]="t.enlace"
        [queryParams]="t.parametros ?? {}"
      >
        <mat-icon aria-hidden="true">{{ t.icono }}</mat-icon>
        <span class="flex-col">
          <strong class="cantidad">{{ t.cantidad }}</strong>
          <span class="etiqueta">{{ t.etiqueta }}</span>
        </span>
      </a>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin-bottom: 8px;
    }
    .tarjeta {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
      background: var(--mat-sys-surface-container-low);
      color: var(--mat-sys-on-surface);
      text-decoration: none;
      &:hover {
        background: var(--mat-sys-surface-container);
      }
      &:focus-visible {
        outline: 2px solid var(--mat-sys-primary);
        outline-offset: 2px;
      }
      mat-icon {
        color: var(--mat-sys-primary);
      }
      &.alerta {
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
        mat-icon {
          color: inherit;
        }
      }
    }
    .cantidad {
      font: var(--mat-sys-title-large);
    }
    .etiqueta {
      font: var(--mat-sys-label-medium);
    }
  `,
})
export class TarjetasResumen {
  readonly tarjetas = input.required<TarjetaResumen[]>();
}
