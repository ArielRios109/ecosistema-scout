import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute } from '@angular/router';
import { formatearFecha } from '../../../core/i18n/fechas';
import { Notificaciones } from '../../../core/notificaciones/notificaciones';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { FinanzasDemoService, SolicitudCobros } from '../finanzas-demo.service';
import { clp, CobroVista, NOMBRE_BENEFICIO, NOMBRE_ESTADO_COBRO, nombreMes } from '../finanzas.models';
import { PermisosFinanzas } from '../permisos-finanzas';
import { GenerarCobrosDialogo } from './generar-cobros-dialogo';

type FiltroEstado = 'por-pagar' | 'vencidos' | 'pagados' | null;

/** Cuotas de cada beneficiario: lo cobrado, lo pagado y lo que falta. RU y AU las usan para avisar a las familias (HU-08). */
@Component({
  selector: 'app-cobros',
  imports: [
    FormsModule,
    EstadoVacio,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatTooltipModule,
  ],
  template: `
    <div class="filtros flex items-center gap-2 mb-2">
      <mat-form-field appearance="outline" class="flex-1 buscador" subscriptSizing="dynamic">
        <mat-label>Buscar por beneficiaria o beneficiario</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input matInput [ngModel]="buscar()" (ngModelChange)="buscar.set($event); pagina.set(0)" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="selector">
        <mat-label>Unidad</mat-label>
        <mat-select [ngModel]="unidadId()" (ngModelChange)="unidadId.set($event); pagina.set(0)">
          <mat-option [value]="null">Todas</mat-option>
          @for (u of datos.unidades; track u.id) {
            <mat-option [value]="u.id">{{ u.nombre }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="selector">
        <mat-label>Concepto</mat-label>
        <mat-select [ngModel]="clave()" (ngModelChange)="clave.set($event); pagina.set(0)">
          <mat-option [value]="null">Todos</mat-option>
          @for (o of opcionesConcepto(); track o.clave) {
            <mat-option [value]="o.clave">{{ o.nombre }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      @if (permisos.gestionar) {
        <button mat-flat-button (click)="generar()">
          <mat-icon>playlist_add</mat-icon>
          Generar cuotas
        </button>
      }
    </div>
    <mat-button-toggle-group
      class="mb-3"
      [ngModel]="estado()"
      (ngModelChange)="estado.set($event); pagina.set(0)"
      aria-label="Estado de la cuota"
    >
      <mat-button-toggle value="por-pagar">Por pagar</mat-button-toggle>
      <mat-button-toggle value="vencidos">Vencidas</mat-button-toggle>
      <mat-button-toggle value="pagados">Pagadas</mat-button-toggle>
      <mat-button-toggle [value]="null">Todas</mat-button-toggle>
    </mat-button-toggle-group>

    <div class="tabla-contenedor">
      <table mat-table [dataSource]="paginaActual()" class="ancho-completo">
        <ng-container matColumnDef="beneficiario">
          <th mat-header-cell *matHeaderCellDef>Beneficiaria o beneficiario</th>
          <td mat-cell *matCellDef="let c">
            {{ c.beneficiario }}
            <small class="texto-secundario bloque">{{ c.unidad }}</small>
          </td>
        </ng-container>
        <ng-container matColumnDef="concepto">
          <th mat-header-cell *matHeaderCellDef>Concepto</th>
          <td mat-cell *matCellDef="let c">
            {{ c.concepto }}
            @if (c.mes) {
              <small class="texto-secundario bloque">{{ nombreMes(c.mes) }}</small>
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="monto">
          <th mat-header-cell *matHeaderCellDef class="numero">Monto</th>
          <td mat-cell *matCellDef="let c" class="numero">
            {{ clp(c.monto) }}
            @if (c.descuento) {
              <small class="texto-secundario bloque" [matTooltip]="'Base ' + clp(c.montoBase)">
                −{{ clp(c.descuento) }} {{ beneficio(c) }}
              </small>
            }
          </td>
        </ng-container>
        <ng-container matColumnDef="saldo">
          <th mat-header-cell *matHeaderCellDef class="numero">Falta</th>
          <td mat-cell *matCellDef="let c" class="numero">{{ c.saldo ? clp(c.saldo) : '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="vence">
          <th mat-header-cell *matHeaderCellDef>Vence</th>
          <td mat-cell *matCellDef="let c" [class.vencido]="c.vencido">{{ fecha(c.vence) }}</td>
        </ng-container>
        <ng-container matColumnDef="estado">
          <th mat-header-cell *matHeaderCellDef>Estado</th>
          <td mat-cell *matCellDef="let c">
            <span class="chip" [class]="'chip ' + c.estado" [class.vencido]="c.vencido">
              {{ c.vencido ? 'Vencida' : estados[c.estado] }}
            </span>
            @if (c.enRevision) {
              <small class="texto-secundario bloque">Pago informado, en revisión</small>
            }
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columnas"></tr>
        <tr mat-row *matRowDef="let fila; columns: columnas"></tr>
        <tr class="mat-row" *matNoDataRow>
          <td class="mat-cell" [attr.colspan]="columnas.length">
            <app-estado-vacio ilustracion="sin-resultados" titulo="No hay cuotas que coincidan." />
          </td>
        </tr>
      </table>
    </div>
    <div class="pie flex items-center justify-between gap-2">
      <span class="texto-secundario">{{ filas().length }} cuotas · falta cobrar {{ clp(faltaTotal()) }}</span>
      <mat-paginator
        [length]="filas().length"
        [pageIndex]="pagina()"
        [pageSize]="tamano()"
        [pageSizeOptions]="[10, 25, 50]"
        (page)="alPaginar($event)"
        aria-label="Páginas de cuotas"
      />
    </div>
  `,
  styleUrl: '../../../shared/estilos/listado.scss',
  styles: `
    .selector {
      width: 200px;
    }
    .bloque {
      display: block;
    }
    .numero {
      text-align: end;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    td.vencido {
      color: var(--mat-sys-error);
      font-weight: 600;
    }
    .chip {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      font: var(--mat-sys-label-medium);
      white-space: nowrap;
      background: var(--mat-sys-surface-container-high);
      &.pagado {
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
      }
      &.parcial {
        background: var(--mat-sys-tertiary-container);
        color: var(--mat-sys-on-tertiary-container);
      }
      &.vencido {
        background: var(--mat-sys-error-container);
        color: var(--mat-sys-on-error-container);
      }
    }
    .pie {
      flex-wrap: wrap;
    }
  `,
})
export class Cobros implements OnInit {
  protected readonly datos = inject(FinanzasDemoService);
  protected readonly permisos = inject(PermisosFinanzas);
  private readonly dialogo = inject(MatDialog);
  private readonly notificaciones = inject(Notificaciones);
  private readonly ruta = inject(ActivatedRoute);

  protected readonly clp = clp;
  protected readonly fecha = formatearFecha;
  protected readonly nombreMes = nombreMes;
  protected readonly estados: Record<string, string> = NOMBRE_ESTADO_COBRO;
  protected readonly columnas = ['beneficiario', 'concepto', 'monto', 'saldo', 'vence', 'estado'];

  protected readonly buscar = signal('');
  protected readonly unidadId = signal<number | null>(null);
  /** "concepto-mes", por ejemplo "2-2026-11", o solo el id del concepto. */
  protected readonly clave = signal<string | null>(null);
  protected readonly estado = signal<FiltroEstado>('por-pagar');
  protected readonly pagina = signal(0);
  protected readonly tamano = signal(10);

  protected readonly opcionesConcepto = computed(() => {
    const vistos = new Map<string, string>();
    for (const c of [...this.datos.cobros()].reverse()) {
      const clave = c.mes ? `${c.conceptoId}-${c.mes}` : `${c.conceptoId}`;
      if (!vistos.has(clave)) {
        const nombre = this.datos.concepto(c.conceptoId).nombre;
        vistos.set(clave, c.mes ? `${nombre} de ${nombreMes(c.mes)}` : nombre);
      }
    }
    return [...vistos].map(([clave, nombre]) => ({ clave, nombre }));
  });

  protected readonly filas = computed(() => {
    const texto = this.buscar().trim().toLowerCase();
    const clave = this.clave();
    return this.datos
      .cobrosVista()
      .filter((c) => this.unidadId() === null || c.unidadId === this.unidadId())
      .filter((c) => !clave || (c.mes ? `${c.conceptoId}-${c.mes}` : `${c.conceptoId}`) === clave)
      .filter((c) => !texto || c.beneficiario.toLowerCase().includes(texto))
      .filter((c) => this.coincideEstado(c))
      .sort((a, b) => a.vence.localeCompare(b.vence) || a.beneficiario.localeCompare(b.beneficiario));
  });

  protected readonly paginaActual = computed(() =>
    this.filas().slice(this.pagina() * this.tamano(), (this.pagina() + 1) * this.tamano()),
  );
  protected readonly faltaTotal = computed(() => this.filas().reduce((t, c) => t + c.saldo, 0));

  ngOnInit(): void {
    const params = this.ruta.snapshot.queryParamMap;
    if (params.get('estado') === 'vencidos') this.estado.set('vencidos');
    const mes = params.get('mes');
    if (mes) {
      this.clave.set(`2-${mes}`);
      this.estado.set(null);
    }
  }

  protected alPaginar(e: PageEvent): void {
    this.pagina.set(e.pageIndex);
    this.tamano.set(e.pageSize);
  }

  protected generar(): void {
    this.dialogo
      .open<GenerarCobrosDialogo, void, SolicitudCobros>(GenerarCobrosDialogo, { width: '560px' })
      .afterClosed()
      .subscribe((s) => {
        if (!s) return;
        const r = this.datos.generarCobros(s);
        this.clave.set(s.mes ? `${s.conceptoId}-${s.mes}` : `${s.conceptoId}`);
        this.estado.set(null);
        this.pagina.set(0);
        this.notificaciones.exito(`Se generaron ${r.cobros.length} cuotas por ${clp(r.total)}.`);
      });
  }

  protected beneficio(c: CobroVista): string {
    const b = this.datos.beneficios().find((x) => x.id === c.beneficioId);
    return b ? NOMBRE_BENEFICIO[b.tipo].toLowerCase() : 'descuento';
  }

  private coincideEstado(c: CobroVista): boolean {
    switch (this.estado()) {
      case 'por-pagar':
        return c.estado === 'pendiente' || c.estado === 'parcial';
      case 'vencidos':
        return c.vencido;
      case 'pagados':
        return c.estado === 'pagado';
      default:
        return true;
    }
  }
}
