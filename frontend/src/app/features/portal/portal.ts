import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Auth } from '../../core/auth/auth';
import { ROLES } from '../../core/auth/permisos';
import { formatearFecha } from '../../core/i18n/fechas';
import { Notificaciones } from '../../core/notificaciones/notificaciones';
import { AvisoDemo } from '../../shared/aviso-demo/aviso-demo';
import { EncabezadoPagina } from '../../shared/encabezado-pagina/encabezado-pagina';
import { EstadoVacio } from '../../shared/estado-vacio/estado-vacio';
import { FinanzasDemoService, SolicitudPago } from '../finanzas/finanzas-demo.service';
import { clp, CobroVista, NOMBRE_BENEFICIO, NOMBRE_ESTADO_PAGO, nombreMes } from '../finanzas/finanzas.models';
import { DatosInformarPago, InformarPagoDialogo } from './informar-pago-dialogo';

/**
 * Portal de pagos de la familia: las cuotas de todas sus hijas e hijos juntas, para pagar varias con una sola
 * transferencia e informarla con el comprobante (HU-02). Pensado primero para el celular.
 */
@Component({
  selector: 'app-portal',
  imports: [
    EncabezadoPagina,
    AvisoDemo,
    EstadoVacio,
    MatCardModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
  ],
  template: `
    <app-encabezado-pagina
      titulo="Portal de pagos"
      [descripcion]="'Cuotas de ' + nombresHijos() + '.'"
    />
    <app-aviso-demo
      [texto]="
        esApoderado
          ? 'Demostración con datos ficticios: los pagos que informes se pierden al recargar la página.'
          : 'Vista previa como ' + familia.nombre + ', familia de demostración. Los cambios se pierden al recargar la página.'
      "
    />

    <div class="cifras">
      <div class="cifra" [class.alerta]="pendiente() > 0">
        <span class="etiqueta">Por pagar</span>
        <strong>{{ clp(pendiente()) }}</strong>
        <span>{{ porPagar().length }} {{ porPagar().length === 1 ? 'cuota' : 'cuotas' }}{{ vencidas() ? ', ' + vencidas() + ' vencidas' : '' }}</span>
      </div>
      <div class="cifra">
        <span class="etiqueta">En revisión</span>
        <strong>{{ clp(enRevision()) }}</strong>
        <span>Pagos informados que la Tesorería aún no valida</span>
      </div>
    </div>

    <div class="columnas mt-3">
      <section class="flex-col gap-3">
        @for (h of porHijo(); track h.id) {
          <mat-card appearance="outlined">
            <mat-card-header>
              <mat-icon matCardAvatar class="avatar">child_care</mat-icon>
              <mat-card-title>{{ h.nombre }}</mat-card-title>
              <mat-card-subtitle>{{ h.unidad }}</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              <ul class="cuotas">
                @for (c of h.cuotas; track c.id) {
                  <li [class.vencida]="c.vencido && !c.enRevision">
                    <mat-checkbox
                      [checked]="seleccion().has(c.id)"
                      [disabled]="c.enRevision"
                      (change)="alternar(c.id, $event.checked)"
                      [aria-label]="'Pagar ' + c.concepto"
                    />
                    <span class="detalle">
                      {{ c.concepto }}{{ c.mes ? ' de ' + nombreMes(c.mes) : '' }}
                      <small>
                        @if (c.enRevision) {
                          Pago informado, en revisión
                        } @else {
                          {{ c.vencido ? 'Venció' : 'Vence' }} el {{ fecha(c.vence) }}
                        }
                        @if (c.descuento) {
                          · incluye {{ beneficio(c) }} de {{ clp(c.descuento) }}
                        }
                      </small>
                    </span>
                    <strong>{{ clp(c.saldo) }}</strong>
                  </li>
                } @empty {
                  <li class="al-dia">
                    <mat-icon aria-hidden="true">check_circle</mat-icon>
                    Al día: no tiene cuotas pendientes.
                  </li>
                }
              </ul>
            </mat-card-content>
          </mat-card>
        }
      </section>

      <aside class="flex-col gap-3">
        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>Cómo pagar</mat-card-title>
            <mat-card-subtitle>Transfiere a la cuenta del grupo y luego informa el pago aquí.</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            <dl class="cuenta">
              <dt>Banco</dt><dd>BancoEstado</dd>
              <dt>Cuenta</dt><dd>Cuenta Vista N° 123 456 789 01</dd>
              <dt>Titular</dt><dd>Alejandra Zúñiga Campos (Tesorería)</dd>
              <dt>RUT</dt><dd>14.567.398-K</dd>
              <dt>Correo</dt><dd>tesoreria&#64;demo.cl</dd>
            </dl>
            <p class="texto-secundario m-0 mt-2">Datos ficticios de demostración.</p>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-header>
            <mat-card-title>Mis pagos</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <ul class="pagos">
              @for (p of misPagos(); track p.id) {
                <li>
                  <span class="flex-col">
                    <span>{{ p.medio === 'efectivo' ? 'Efectivo' : 'Transferencia' }} del {{ fecha(p.fecha) }}</span>
                    @if (p.estado === 'rechazado') {
                      <small class="texto-error">{{ p.motivoRechazo }}</small>
                    }
                  </span>
                  <span class="flex-col fin">
                    <strong>{{ clp(p.monto) }}</strong>
                    <span class="chip" [class]="'chip ' + p.estado">{{ estadosPago[p.estado] }}</span>
                  </span>
                </li>
              } @empty {
                <app-estado-vacio titulo="Aún no has informado pagos." />
              }
            </ul>
          </mat-card-content>
        </mat-card>
      </aside>
    </div>

    @if (seleccion().size) {
      <div class="barra-pago" role="region" aria-label="Pago seleccionado">
        <span>
          <strong>{{ clp(totalSeleccion()) }}</strong>
          · {{ seleccion().size }} {{ seleccion().size === 1 ? 'cuota' : 'cuotas' }}
        </span>
        <button mat-flat-button (click)="informar()">
          <mat-icon>send</mat-icon>
          Informar pago
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      padding-bottom: 72px;
    }
    .cifras {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .cifra {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 12px 16px;
      border-radius: 12px;
      border: 1px solid var(--mat-sys-outline-variant);
      strong {
        font: var(--mat-sys-headline-small);
        font-variant-numeric: tabular-nums;
      }
      &.alerta {
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
        border-color: transparent;
      }
    }
    .etiqueta {
      font: var(--mat-sys-label-medium);
    }
    .columnas {
      display: grid;
      grid-template-columns: minmax(0, 1.6fr) minmax(280px, 1fr);
      gap: 16px;
      align-items: start;
    }
    .avatar {
      display: grid;
      place-items: center;
      color: var(--mat-sys-primary);
      background: var(--mat-sys-primary-container);
      border-radius: 50%;
    }
    ul {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
    }
    .cuotas li {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 8px;
      padding: 6px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      &:last-child {
        border-bottom: 0;
      }
      strong {
        font-variant-numeric: tabular-nums;
      }
      &.vencida small {
        color: var(--mat-sys-error);
      }
    }
    .detalle {
      display: flex;
      flex-direction: column;
      small {
        color: var(--mat-sys-on-surface-variant);
      }
    }
    .al-dia {
      display: flex !important;
      align-items: center;
      gap: 8px;
      color: var(--mat-sys-primary);
    }
    .cuenta {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 12px;
      margin: 8px 0 0;
      dt {
        color: var(--mat-sys-on-surface-variant);
      }
      dd {
        margin: 0;
        user-select: all;
      }
    }
    .pagos li {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 8px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);
      &:last-child {
        border-bottom: 0;
      }
    }
    .fin {
      align-items: flex-end;
      strong {
        font-variant-numeric: tabular-nums;
      }
    }
    .chip {
      display: inline-block;
      margin-top: 2px;
      padding: 1px 8px;
      border-radius: 999px;
      font: var(--mat-sys-label-small);
      background: var(--mat-sys-surface-container-high);
      &.validado {
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
      }
      &.declarado {
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
      }
      &.rechazado {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }
    }
    .barra-pago {
      position: sticky;
      bottom: 12px;
      margin-top: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 16px;
      background: var(--mat-sys-inverse-surface);
      color: var(--mat-sys-inverse-on-surface);
      box-shadow: var(--mat-sys-level3);
      strong {
        font: var(--mat-sys-title-medium);
      }
    }
    @media (max-width: 899px) {
      .columnas {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Portal {
  private readonly datos = inject(FinanzasDemoService);
  private readonly auth = inject(Auth);
  private readonly dialogo = inject(MatDialog);
  private readonly notificaciones = inject(Notificaciones);

  protected readonly clp = clp;
  protected readonly fecha = formatearFecha;
  protected readonly nombreMes = nombreMes;
  protected readonly estadosPago = NOMBRE_ESTADO_PAGO;
  protected readonly esApoderado = this.auth.tieneRol(ROLES.apoderado);
  /** En la demo, la familia es la de la cuenta apoderado@demo.cl (Carolina Muñoz, con Benjamín y Antonia). */
  protected readonly familia = this.datos.apoderadoPorEmail(this.auth.usuario()?.email);
  private readonly hijos = this.datos.hijosDe(this.familia.id);

  protected readonly seleccion = signal(new Set<number>());

  protected readonly nombresHijos = computed(() =>
    this.hijos.map((h) => h.nombre.split(' ')[0]).join(' y '),
  );

  private readonly cuotas = computed(() =>
    this.datos
      .cobrosVista()
      .filter((c) => this.hijos.some((h) => h.id === c.beneficiarioId))
      .filter((c) => c.estado === 'pendiente' || c.estado === 'parcial'),
  );

  protected readonly porHijo = computed(() =>
    this.hijos.map((h) => ({
      id: h.id,
      nombre: h.nombre,
      unidad: this.datos.unidad(h.unidadId).nombre,
      cuotas: this.cuotas()
        .filter((c) => c.beneficiarioId === h.id)
        .sort((a, b) => a.vence.localeCompare(b.vence)),
    })),
  );

  protected readonly porPagar = computed(() => this.cuotas().filter((c) => !c.enRevision));
  protected readonly pendiente = computed(() => this.porPagar().reduce((t, c) => t + c.saldo, 0));
  protected readonly vencidas = computed(() => this.porPagar().filter((c) => c.vencido).length);
  protected readonly enRevision = computed(() =>
    this.datos
      .pagos()
      .filter((p) => p.apoderadoId === this.familia.id && p.estado === 'declarado')
      .reduce((t, p) => t + p.monto, 0),
  );
  protected readonly totalSeleccion = computed(() =>
    this.cuotas()
      .filter((c) => this.seleccion().has(c.id))
      .reduce((t, c) => t + c.saldo, 0),
  );
  protected readonly misPagos = computed(() =>
    this.datos
      .pagos()
      .filter((p) => p.apoderadoId === this.familia.id)
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
      .slice(0, 8),
  );

  protected beneficio(c: CobroVista): string {
    const b = this.datos.beneficios().find((x) => x.id === c.beneficioId);
    return b ? NOMBRE_BENEFICIO[b.tipo].toLowerCase() : 'descuento';
  }

  protected alternar(id: number, marcado: boolean): void {
    const nueva = new Set(this.seleccion());
    if (marcado) nueva.add(id);
    else nueva.delete(id);
    this.seleccion.set(nueva);
  }

  protected informar(): void {
    const cobros = this.cuotas().filter((c) => this.seleccion().has(c.id));
    this.dialogo
      .open<InformarPagoDialogo, DatosInformarPago, SolicitudPago>(InformarPagoDialogo, {
        data: { apoderadoId: this.familia.id, cobros },
        width: '520px',
        maxWidth: '95vw',
      })
      .afterClosed()
      .subscribe((s) => {
        if (!s) return;
        this.datos.informarPago(s);
        this.seleccion.set(new Set());
        this.notificaciones.exito('Pago informado. La Tesorería lo revisará y verás aquí cuando quede validado.');
      });
  }
}
