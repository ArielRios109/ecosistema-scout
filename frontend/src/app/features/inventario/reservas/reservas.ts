import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { formatearFecha } from '../../../core/i18n/fechas';
import { ConfirmacionService } from '../../../shared/confirmacion/confirmacion';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { AccionesInventario } from '../acciones-inventario';
import { Reserva } from '../inventario.models';
import { InventarioService } from '../inventario.service';
import { PermisosInventario } from '../permisos-inventario';

/** Reservas activas de material: se pueden convertir en préstamo cuando sale el material, o cancelar. */
@Component({
  selector: 'app-reservas',
  imports: [RouterLink, MatListModule, MatButtonModule, MatIconModule, EstadoVacio],
  template: `
    @if (reservas().length) {
      <mat-list class="lista">
        @for (r of reservas(); track r.id) {
          <mat-list-item>
            <mat-icon matListItemIcon>event_available</mat-icon>
            <span matListItemTitle>
              {{ r.cantidad }} ×
              <a [routerLink]="['/inventario/bienes', r.bienId]">{{ r.bien }}</a> ·
              {{ r.actividad }}
            </span>
            <span matListItemLine>
              Del {{ fecha(r.fechaDesde) }} al {{ fecha(r.fechaHasta)
              }}{{ r.reservadoPor ? ' · Reservó ' + r.reservadoPor : '' }}
            </span>
            @if (permisos.prestar) {
              <div matListItemMeta class="flex gap-1">
                <button mat-stroked-button (click)="prestar(r)">Prestar</button>
                <button mat-button (click)="cancelar(r)">Cancelar</button>
              </div>
            }
          </mat-list-item>
        }
      </mat-list>
    } @else {
      <app-estado-vacio
        titulo="No hay reservas activas."
        texto="Reserva material desde la ficha de un bien para apartarlo para una salida o evento."
      />
    }
  `,
  styles: `
    .lista {
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
    }
    a {
      color: var(--mat-sys-primary);
    }
  `,
})
export class Reservas implements OnInit {
  private readonly servicio = inject(InventarioService);
  private readonly acciones = inject(AccionesInventario);
  private readonly confirmacion = inject(ConfirmacionService);
  protected readonly permisos = inject(PermisosInventario);

  protected readonly reservas = signal<Reserva[]>([]);
  protected readonly fecha = formatearFecha;

  ngOnInit(): void {
    this.cargar();
  }

  /** Sale el material reservado: se registra el préstamo y la reserva queda como usada. */
  protected prestar(reserva: Reserva): void {
    this.acciones
      .prestar(
        { id: reserva.bienId, nombre: reserva.bien, disponible: reserva.cantidad },
        reserva.id,
      )
      .subscribe(() => this.cargar());
  }

  protected cancelar(reserva: Reserva): void {
    this.confirmacion
      .ejecutar(
        {
          titulo: 'Cancelar reserva',
          mensaje: `Se liberarán ${reserva.cantidad} × ${reserva.bien} para otros préstamos.`,
          confirmar: 'Cancelar reserva',
          cancelar: 'Volver',
        },
        () => this.servicio.cancelarReserva(reserva.id),
      )
      .subscribe(() => this.cargar());
  }

  private cargar(): void {
    this.servicio.reservas().subscribe((r) => this.reservas.set(r));
  }
}
