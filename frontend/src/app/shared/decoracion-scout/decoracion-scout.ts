import { booleanAttribute, Component, computed, input } from '@angular/core';

interface Pieza {
  icono: string;
  arriba: number;
  izquierda: number;
  tamano: number;
  giro: number;
  retraso: number;
}

const ICONOS = [
  'eventos',
  'inventario',
  'unidades',
  'ficha-medica',
  'prestamos',
  'documentos',
  'inicio',
  'historial',
];

/** Posiciones repartidas por los bordes, para no tapar el contenido central. */
const POSICIONES: Omit<Pieza, 'icono'>[] = [
  { arriba: 8, izquierda: 4, tamano: 56, giro: -12, retraso: 0 },
  { arriba: 70, izquierda: 8, tamano: 44, giro: 10, retraso: 1.2 },
  { arriba: 18, izquierda: 88, tamano: 52, giro: 14, retraso: 0.6 },
  { arriba: 78, izquierda: 84, tamano: 60, giro: -8, retraso: 1.8 },
  { arriba: 42, izquierda: 2, tamano: 36, giro: 6, retraso: 2.4 },
  { arriba: 48, izquierda: 94, tamano: 34, giro: -16, retraso: 3 },
  { arriba: 4, izquierda: 52, tamano: 30, giro: 8, retraso: 2 },
  { arriba: 90, izquierda: 46, tamano: 32, giro: -6, retraso: 0.9 },
];

/**
 * Decoración scout de fondo: los íconos de línea de Talí repartidos por los bordes, flotando despacio, y una
 * silueta de montañas abajo. Es solo decorativa (oculta para lectores de pantalla) y se queda quieta si el
 * sistema pide reducir el movimiento.
 */
@Component({
  selector: 'app-decoracion-scout',
  template: `
    @for (p of piezas(); track $index) {
      <img
        class="pieza"
        [src]="'iconos/linea/' + p.icono + '.svg'"
        alt=""
        [style.top.%]="p.arriba"
        [style.left.%]="p.izquierda"
        [style.width.px]="p.tamano"
        [style.--giro]="p.giro + 'deg'"
        [style.animation-delay.s]="p.retraso"
      />
    }
    @if (montanas()) {
      <svg class="montanas" viewBox="0 0 1200 120" preserveAspectRatio="none">
        <path
          d="M0 120 L0 92 L120 48 L210 86 L330 18 L450 80 L560 40 L680 96 L800 30 L930 84 L1040 52 L1200 96 L1200 120 Z"
        />
      </svg>
    }
  `,
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
      z-index: 0;
    }
    .pieza {
      position: absolute;
      height: auto;
      opacity: var(--opacidad-decoracion, 0.16);
      transform: rotate(var(--giro));
      animation: flotar 9s ease-in-out infinite alternate;
    }
    .montanas {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      height: 80px;
      fill: color-mix(in srgb, var(--mat-sys-primary) 8%, transparent);
    }
    @keyframes flotar {
      from {
        transform: translateY(0) rotate(var(--giro));
      }
      to {
        transform: translateY(-14px) rotate(calc(var(--giro) * -1));
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .pieza {
        animation: none;
      }
    }
    @media (max-width: 599px) {
      .pieza:nth-child(n + 5) {
        display: none;
      }
    }
  `,
})
export class DecoracionScout {
  /** Cuántos íconos mostrar (hasta 8). */
  readonly cantidad = input(6);
  /** Desplaza qué íconos salen, para que dos secciones no se vean iguales. */
  readonly desfase = input(0);
  readonly montanas = input(false, { transform: booleanAttribute });

  protected readonly piezas = computed<Pieza[]>(() =>
    POSICIONES.slice(0, this.cantidad()).map((p, i) => ({
      ...p,
      icono: ICONOS[(i + this.desfase()) % ICONOS.length],
    })),
  );
}
