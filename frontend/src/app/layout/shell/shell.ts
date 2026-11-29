import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { Auth } from '../../core/auth/auth';
import { Modulo, NOMBRE_ROL, puedeVerModulo } from '../../core/auth/permisos';
import { PaginadorEspanol } from '../../core/i18n/paginador-es';
import { Icono } from '../../shared/icono/icono';
import { Avatar } from '../../shared/avatar/avatar';

interface EnlaceMenu {
  ruta: string;
  etiqueta: string;
  /** Ícono de Material Symbols, o uno propio con el prefijo `tali:`. */
  icono: string;
  /** Módulo protegido por rol; si no se indica, lo ven todos. */
  modulo?: Modulo;
}

const ENLACES: EnlaceMenu[] = [
  { ruta: '/inicio', etiqueta: 'Inicio', icono: 'tali:inicio' },
  { ruta: '/miembros', etiqueta: 'Miembros', icono: 'groups', modulo: 'miembros' },
  { ruta: '/inventario', etiqueta: 'Inventario', icono: 'tali:inventario', modulo: 'inventario' },
  { ruta: '/eventos', etiqueta: 'Eventos', icono: 'tali:eventos', modulo: 'eventos' },
  { ruta: '/finanzas', etiqueta: 'Finanzas', icono: 'tali:finanzas', modulo: 'finanzas' },
  { ruta: '/portal', etiqueta: 'Portal de pagos', icono: 'payments', modulo: 'portal' },
  { ruta: '/usuarios', etiqueta: 'Usuarios', icono: 'tali:usuarios', modulo: 'administracion' },
  {
    ruta: '/configuracion',
    etiqueta: 'Configuración',
    icono: 'settings',
    modulo: 'administracion',
  },
];

/** Estructura común de la aplicación: barra superior, menú lateral con los módulos y área de contenido. */
@Component({
  selector: 'app-shell',
  imports: [
    Avatar,
    Icono,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  // Textos del paginador en español para todas las pantallas de la app autenticada
  providers: [{ provide: MatPaginatorIntl, useClass: PaginadorEspanol }],
})
export class Shell {
  protected readonly auth = inject(Auth);

  protected readonly esMovil = toSignal(
    inject(BreakpointObserver)
      .observe([Breakpoints.XSmall, Breakpoints.Small])
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  protected readonly modoMenu = computed(() => (this.esMovil() ? 'over' : 'side'));

  /** Solo los módulos que el rol del usuario puede usar. */
  protected readonly enlaces = computed(() => {
    const roles = this.auth.usuario()?.roles ?? [];
    return ENLACES.filter((e) => !e.modulo || puedeVerModulo(roles, e.modulo));
  });

  /** Roles del usuario con nombre legible, por ejemplo "Tesorería". */
  protected readonly rolesLegibles = computed(() =>
    (this.auth.usuario()?.roles ?? []).map((r) => NOMBRE_ROL[r] ?? r).join(', '),
  );
}
