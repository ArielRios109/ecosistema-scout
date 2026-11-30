import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { Auth } from '../../core/auth/auth';
import { Modulo, NOMBRE_ROL, puedeVerModulo } from '../../core/auth/permisos';
import { PaginadorEspanol } from '../../core/i18n/paginador-es';
import { Avatar } from '../../shared/avatar/avatar';
import { Icono } from '../../shared/icono/icono';
import { ResumenInicioService } from '../../features/inicio/resumen-inicio.service';
import { CentroNotificaciones } from '../../features/notificaciones/centro-notificaciones';
import { PanelNotificaciones } from '../../features/notificaciones/panel-notificaciones';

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
    PanelNotificaciones,
    MatBadgeModule,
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
  private readonly resumen = inject(ResumenInicioService);
  private readonly centro = inject(CentroNotificaciones);
  protected readonly sinLeer = this.centro.sinLeer;

  /** Nombre del grupo junto a la marca (se oculta en pantallas chicas). */
  protected readonly grupo = computed(() => this.resumen.resumen()?.grupo ?? null);

  constructor() {
    // Se actualizan al entrar y al cambiar de pantalla (por ejemplo, después de registrar algo).
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.centro.cargar());
  }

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
