import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { formatearFecha } from '../../../core/i18n/fechas';
import { FinanzasDemoService } from '../finanzas-demo.service';
import { clp, folio, nombreMes } from '../finanzas.models';

/**
 * Vista general para la Tesorería: saldo de cada fondo (calculado desde los movimientos vigentes),
 * lo cobrado del mes por unidad y los últimos movimientos del libro (HU-16, sin el presupuesto, que es etapa 5).
 */
@Component({
  selector: 'app-resumen-finanzas',
  imports: [MatCardModule, MatButtonModule, MatProgressBarModule, RouterLink],
  template: `
    <div class="cifras">
      <div class="cifra principal">
        <span class="etiqueta">Saldo total de la cuenta</span>
        <strong>{{ clp(saldoTotal()) }}</strong>
        <span class="texto-secundario">Suma de los {{ datos.fondos.length }} fondos</span>
      </div>
      <div class="cifra">
        <span class="etiqueta">Ingresos del período</span>
        <strong class="ingreso">{{ clp(totales().ingresos) }}</strong>
      </div>
      <div class="cifra">
        <span class="etiqueta">Egresos del período</span>
        <strong class="egreso">{{ clp(totales().egresos) }}</strong>
      </div>
      <div class="cifra">
        <span class="etiqueta">Cuotas por cobrar</span>
        <strong>{{ clp(datos.porCobrar()) }}</strong>
      </div>
    </div>

    <div class="columnas mt-3">
      <mat-card appearance="outlined">
        <mat-card-header>
          <mat-card-title>Saldo por fondo</mat-card-title>
          <mat-card-subtitle>El dinero está en una sola cuenta; los fondos lo separan por unidad.</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <ul class="lista-fondos">
            @for (f of fondos(); track f.id) {
              <li>
                <span>{{ f.nombre }}</span>
                <span class="barra" aria-hidden="true"><span [style.width.%]="f.proporcion"></span></span>
                <strong>{{ clp(f.saldo) }}</strong>
              </li>
            }
          </ul>
        </mat-card-content>
      </mat-card>

      <mat-card appearance="outlined">
        <mat-card-header>
          <mat-card-title>Cuota de {{ mesActual }}</mat-card-title>
          <mat-card-subtitle>Cuánto se ha pagado de lo cobrado en cada unidad.</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <ul class="lista-cobranza">
            @for (u of cobranza(); track u.unidad) {
              <li>
                <div class="flex justify-between gap-2">
                  <span>{{ u.unidad }}</span>
                  <span class="texto-secundario">{{ u.pagados }} de {{ u.total }} pagadas</span>
                </div>
                <mat-progress-bar mode="determinate" [value]="u.porcentaje" [attr.aria-label]="'Cobranza de ' + u.unidad" />
              </li>
            }
          </ul>
        </mat-card-content>
        <mat-card-actions>
          <a mat-button routerLink="/finanzas/cobros" [queryParams]="{ mes: '2026-11' }">Ver las cuotas del mes</a>
        </mat-card-actions>
      </mat-card>
    </div>

    <mat-card appearance="outlined" class="mt-3">
      <mat-card-header>
        <mat-card-title>Últimos movimientos</mat-card-title>
      </mat-card-header>
      <mat-card-content>
        <ul class="lista-movimientos">
          @for (m of ultimos(); track m.id) {
            <li [class.anulado]="m.estado === 'anulado'">
              <span class="mono">{{ folio(m) }}</span>
              <span class="texto-secundario">{{ fecha(m.fecha) }}</span>
              <span class="descripcion">{{ m.descripcion }}</span>
              <strong [class.ingreso]="m.tipo === 'ingreso'" [class.egreso]="m.tipo === 'egreso'">
                {{ m.tipo === 'ingreso' ? '+' : '−' }}{{ clp(m.monto) }}
              </strong>
            </li>
          }
        </ul>
      </mat-card-content>
      <mat-card-actions><a mat-button routerLink="/finanzas/libro">Ver el libro completo</a></mat-card-actions>
    </mat-card>
  `,
  styles: `
    .cifras {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
    }
    .cifra {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 12px 16px;
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 12px;
      strong {
        font: var(--mat-sys-title-large);
        font-variant-numeric: tabular-nums;
      }
      &.principal {
        background: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
        border-color: transparent;
        .texto-secundario {
          color: inherit;
          opacity: 0.8;
        }
      }
    }
    .etiqueta {
      font: var(--mat-sys-label-medium);
    }
    .ingreso {
      color: var(--mat-sys-primary);
    }
    .egreso {
      color: var(--mat-sys-error);
    }
    .columnas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 16px;
      > * {
        min-width: 0;
      }
    }
    ul {
      list-style: none;
      margin: 8px 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .lista-fondos li {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(60px, 1fr) auto;
      align-items: center;
      gap: 12px;
      strong {
        font-variant-numeric: tabular-nums;
        text-align: end;
      }
    }
    .barra {
      height: 8px;
      border-radius: 4px;
      background: var(--mat-sys-surface-container-high);
      overflow: hidden;
      span {
        display: block;
        height: 100%;
        background: var(--mat-sys-primary);
      }
    }
    .lista-cobranza li {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .lista-movimientos li {
      display: grid;
      grid-template-columns: 64px 88px minmax(0, 1fr) auto;
      gap: 12px;
      align-items: baseline;
      strong {
        font-variant-numeric: tabular-nums;
      }
      &.anulado {
        text-decoration: line-through;
        opacity: 0.6;
      }
    }
    .mono {
      font-family: ui-monospace, Consolas, monospace;
      font-size: 13px;
    }
    @media (max-width: 599px) {
      .lista-movimientos li {
        grid-template-columns: 56px minmax(0, 1fr) auto;
        .texto-secundario {
          display: none;
        }
      }
    }
  `,
})
export class ResumenFinanzas {
  protected readonly datos = inject(FinanzasDemoService);
  protected readonly clp = clp;
  protected readonly folio = folio;
  protected readonly fecha = formatearFecha;
  protected readonly mesActual = nombreMes('2026-11');

  protected readonly fondos = computed(() => {
    const saldos = this.datos.saldos();
    const lista = this.datos.fondos.map((f) => ({ ...f, saldo: saldos.get(f.id) ?? 0 }));
    const maximo = Math.max(...lista.map((f) => f.saldo), 1);
    return lista.map((f) => ({ ...f, proporcion: Math.max((f.saldo / maximo) * 100, 0) }));
  });

  protected readonly saldoTotal = computed(() => this.fondos().reduce((t, f) => t + f.saldo, 0));

  protected readonly totales = computed(() => {
    let ingresos = 0;
    let egresos = 0;
    for (const m of this.datos.movimientos()) {
      if (m.estado === 'anulado') continue;
      if (m.tipo === 'ingreso') ingresos += m.monto;
      else egresos += m.monto;
    }
    return { ingresos, egresos };
  });

  protected readonly cobranza = computed(() =>
    this.datos.unidades.map((u) => {
      const delMes = this.datos
        .cobrosVista()
        .filter((c) => c.unidadId === u.id && c.conceptoId === 2 && c.mes === '2026-11' && c.estado !== 'anulado');
      const pagados = delMes.filter((c) => c.estado === 'pagado').length;
      return {
        unidad: u.nombre,
        total: delMes.length,
        pagados,
        porcentaje: delMes.length ? Math.round((pagados / delMes.length) * 100) : 0,
      };
    }),
  );

  protected readonly ultimos = computed(() =>
    [...this.datos.movimientos()]
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
      .slice(0, 6),
  );
}
