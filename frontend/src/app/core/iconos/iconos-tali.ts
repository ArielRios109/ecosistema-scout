import { inject, provideEnvironmentInitializer } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';

/** Íconos propios de Talí dibujados en el estilo del logo. */
export const ICONOS_TALI = [
  'inicio',
  'unidades',
  'ficha-medica',
  'inventario',
  'prestamos',
  'finanzas',
  'eventos',
  'documentos',
  'usuarios',
  'historial',
] as const;

export type IconoTali = (typeof ICONOS_TALI)[number];

/**
 * Registra la versión de una tinta como `<mat-icon svgIcon="tali:nombre">`. Usa currentColor,
 * así que hereda el color del token donde se ponga, igual que un ícono de Material Symbols.
 */
export function provideIconosTali() {
  return provideEnvironmentInitializer(() => {
    const registro = inject(MatIconRegistry);
    const sanitizer = inject(DomSanitizer);
    for (const nombre of ICONOS_TALI) {
      registro.addSvgIconInNamespace(
        'tali',
        nombre,
        sanitizer.bypassSecurityTrustResourceUrl(`iconos/una-tinta/${nombre}.svg`),
      );
    }
  });
}
