import { Component, computed, inject, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { EstadoVacio } from '../../shared/estado-vacio/estado-vacio';
import {
  CentroNotificaciones,
  Notificacion,
  TipoNotificacion,
  TIPOS_NOTIFICACION,
} from './centro-notificaciones';

const DIA = 86_400_000;
const relativo = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

/** "hace 2 h", "en 3 días", "mañana"... o "Pendiente" si no tiene fecha. */
export function tiempoRelativo(fecha: Date | null, ahora = new Date()): string {
  if (!fecha) return 'Pendiente';
  const diferencia = fecha.getTime() - ahora.getTime();
  const horas = Math.round(diferencia / 3_600_000);
  if (Math.abs(horas) < 1) return 'ahora';
  if (Math.abs(horas) < 24) return relativo.format(horas, 'hour');
  return relativo.format(Math.round(diferencia / DIA), 'day');
}

/** Grupo según la fecha: lo de hoy (y lo pendiente), los próximos o últimos 7 días, y lo anterior. */
export function grupoDe(
  fecha: Date | null,
  ahora = new Date(),
): 'Hoy' | 'Esta semana' | 'Anteriores' {
  if (!fecha) return 'Hoy';
  const inicioHoy = new Date(ahora).setHours(0, 0, 0, 0);
  const dia = new Date(fecha).setHours(0, 0, 0, 0);
  if (dia === inicioHoy) return 'Hoy';
  return Math.abs(dia - inicioHoy) <= 7 * DIA ? 'Esta semana' : 'Anteriores';
}

/** Panel de la campana: notificaciones agrupadas, con filtros por tipo y marca de leídas. */
@Component({
  selector: 'app-panel-notificaciones',
  imports: [RouterLink, MatButtonModule, MatChipsModule, MatIconModule, EstadoVacio],
  template: `
    <div class="panel" (click)="$event.stopPropagation()" (keydown)="$event.stopPropagation()">
      <header class="cabecera">
        <div class="flex items-center gap-2">
          <h2 class="m-0">Notificaciones</h2>
          @if (centro.sinLeer()) {
            <span class="contador">{{ centro.sinLeer() }}</span>
          }
        </div>
        <button
          mat-button
          type="button"
          [disabled]="!centro.sinLeer()"
          (click)="centro.marcarTodas()"
        >
          Marcar todo como leído
        </button>
      </header>

      @if (tiposPresentes().length > 1) {
        <mat-chip-listbox
          class="filtros"
          aria-label="Filtrar por tipo"
          [value]="filtro()"
          (change)="filtro.set($event.value ?? null)"
        >
          @for (t of tiposPresentes(); track t) {
            <mat-chip-option [value]="t">{{ tipos[t].etiqueta }}</mat-chip-option>
          }
        </mat-chip-listbox>
      }

      <div class="lista">
        @for (g of grupos(); track g.nombre) {
          <p class="grupo m-0">{{ g.nombre }}</p>
          @for (n of g.items; track n.id) {
            <a
              class="item"
              [class.sin-leer]="!centro.leida(n)"
              [routerLink]="n.enlace"
              [queryParams]="n.parametros ?? {}"
              (click)="abrir(n)"
            >
              <span
                class="icono"
                [class.urgente]="n.urgente"
                [style.background-color]="n.urgente ? null : tipos[n.tipo].fondo"
                [style.color]="n.urgente ? null : tipos[n.tipo].texto"
              >
                <mat-icon>{{ n.icono }}</mat-icon>
              </span>
              <span class="textos">
                <strong>{{ n.titulo }}</strong>
                <span class="detalle">{{ n.detalle }}</span>
                <span class="tiempo">{{ tiempo(n.fecha) }}</span>
              </span>
              @if (!centro.leida(n)) {
                <span class="punto" aria-label="Sin leer"></span>
              }
            </a>
          }
        } @empty {
          <app-estado-vacio
            ilustracion="todo-al-dia"
            titulo="Todo al día"
            texto="No hay notificaciones por ahora."
          />
        }
      </div>
    </div>
  `,
  styles: `
    .panel {
      display: flex;
      flex-direction: column;
      width: min(420px, 92vw);
      max-height: min(640px, 80vh);
    }
    .cabecera {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 8px 8px 16px;
      h2 {
        font: var(--mat-sys-title-medium);
      }
    }
    .contador {
      min-width: 22px;
      padding: 1px 7px;
      border-radius: 11px;
      text-align: center;
      font: var(--mat-sys-label-medium);
      background-color: var(--mat-sys-error);
      color: var(--mat-sys-on-error);
    }
    .filtros {
      display: block;
      padding: 0 12px 8px;
      --mat-chip-container-height: 28px;
    }
    .lista {
      overflow-y: auto;
      padding-bottom: 8px;
    }
    .grupo {
      padding: 10px 16px 4px;
      font: var(--mat-sys-label-medium);
      color: var(--mat-sys-on-surface-variant);
      text-transform: uppercase;
      letter-spacing: 0.06em;
    }
    .item {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 10px 16px;
      color: var(--mat-sys-on-surface);
      text-decoration: none;
      transition: background-color 150ms ease;
      &:hover,
      &:focus-visible {
        background-color: var(--mat-sys-surface-container-high);
      }
      &.sin-leer {
        background-color: color-mix(in srgb, var(--mat-sys-primary-container) 35%, transparent);
      }
    }
    .icono {
      flex: none;
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 12px;
      mat-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
      }
      &.urgente {
        background-color: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }
    }
    .textos {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      strong {
        font: var(--mat-sys-title-small);
      }
    }
    .detalle {
      font: var(--mat-sys-body-small);
      color: var(--mat-sys-on-surface-variant);
    }
    .tiempo {
      font: var(--mat-sys-label-small);
      color: var(--mat-sys-primary);
    }
    .punto {
      flex: none;
      width: 8px;
      height: 8px;
      margin-top: 6px;
      border-radius: 50%;
      background-color: var(--mat-sys-primary);
    }
  `,
})
export class PanelNotificaciones {
  protected readonly centro = inject(CentroNotificaciones);
  /** Avisa al menú que se eligió una notificación (para cerrarlo). */
  readonly elegida = output<void>();

  protected readonly tipos = TIPOS_NOTIFICACION;
  protected readonly filtro = signal<TipoNotificacion | null>(null);
  protected readonly tiempo = (fecha: Date | null) => tiempoRelativo(fecha);

  protected readonly tiposPresentes = computed(() =>
    (Object.keys(TIPOS_NOTIFICACION) as TipoNotificacion[]).filter((t) =>
      this.centro.todas().some((n) => n.tipo === t),
    ),
  );

  protected readonly grupos = computed(() => {
    const filtro = this.filtro();
    const lista = this.centro
      .todas()
      .filter((n) => !filtro || n.tipo === filtro)
      .sort((a, b) => Number(!!b.urgente) - Number(!!a.urgente));
    return (['Hoy', 'Esta semana', 'Anteriores'] as const)
      .map((nombre) => ({ nombre, items: lista.filter((n) => grupoDe(n.fecha) === nombre) }))
      .filter((g) => g.items.length > 0);
  });

  protected abrir(n: Notificacion): void {
    this.centro.marcarLeida(n);
    this.elegida.emit();
  }
}
