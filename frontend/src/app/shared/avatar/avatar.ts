import { booleanAttribute, Component, computed, input } from '@angular/core';

/** Pares de fondo y texto del tema; cada persona queda siempre con el mismo. */
const COLORES = [
  ['--mat-sys-primary-container', '--mat-sys-on-primary-container'],
  ['--mat-sys-secondary-container', '--mat-sys-on-secondary-container'],
  ['--mat-sys-tertiary-container', '--mat-sys-on-tertiary-container'],
  ['--mat-sys-surface-container-highest', '--mat-sys-on-surface-variant'],
];

/** Palabras que no cuentan para las iniciales ("María de la Luz" → ML). */
const CONECTORES = new Set(['de', 'del', 'la', 'las', 'los', 'y']);

/** Avatar con las iniciales de la persona y un color estable según su nombre. */
@Component({
  selector: 'app-avatar',
  template: `{{ iniciales() }}`,
  host: {
    '[attr.role]': "decorativo() ? null : 'img'",
    '[attr.aria-label]': 'decorativo() ? null : (etiqueta() ?? nombre())',
    '[attr.aria-hidden]': 'decorativo() || null',
    '[style.width.px]': 'tamano()',
    '[style.height.px]': 'tamano()',
    '[style.font-size.px]': 'tamano() * 0.4',
    '[style.background-color]': 'color()[0]',
    '[style.color]': 'color()[1]',
  },
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      align-items: center;
      justify-content: center;
      border-radius: 50%;
      font-weight: 500;
      letter-spacing: 0.02em;
      user-select: none;
    }
  `,
})
export class Avatar {
  readonly nombre = input.required<string>();
  readonly tamano = input(40);
  /** Texto para lectores de pantalla; por defecto, el nombre. */
  readonly etiqueta = input<string | null>(null);
  /** Junto al nombre escrito (listas) no se anuncia dos veces. */
  readonly decorativo = input(false, { transform: booleanAttribute });

  protected readonly iniciales = computed(() =>
    this.nombre()
      .split(/[\s,]+/)
      .filter((p) => p && !CONECTORES.has(p.toLowerCase()))
      .slice(0, 2)
      .map((p) => p[0].toLocaleUpperCase('es'))
      .join(''),
  );

  protected readonly color = computed(() => {
    let hash = 0;
    for (const c of this.nombre().toLowerCase()) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
    return COLORES[hash % COLORES.length].map((t) => `var(${t})`);
  });
}
