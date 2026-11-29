import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, Router } from '@angular/router';
import { MatChipsModule } from '@angular/material/chips';
import { debounceTime, map, Subject } from 'rxjs';
import { AccionesInventario } from '../acciones-inventario';
import {
  BienResumen,
  Categoria,
  ESTADOS_BIEN,
  opciones,
  TIPOS_RECURSO,
} from '../inventario.models';
import { FiltroBienes, InventarioService } from '../inventario.service';
import { PermisosInventario } from '../permisos-inventario';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';

/** Listado de bienes con búsqueda, filtros, paginación y exportación a Excel (tarjetas en el celular). */
@Component({
  selector: 'app-bienes',
  imports: [
    MatChipsModule,
    EstadoVacio,
    FormsModule,
    NgTemplateOutlet,
    MatTableModule,
    MatPaginatorModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
  ],
  templateUrl: './bienes.html',
  styleUrls: ['../../../shared/estilos/listado.scss', './bienes.scss'],
})
export class Bienes implements OnInit {
  private readonly servicio = inject(InventarioService);
  private readonly acciones = inject(AccionesInventario);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  protected readonly permisos = inject(PermisosInventario);

  protected readonly bienes = signal<BienResumen[]>([]);
  protected readonly total = signal(0);
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly estados = opciones(ESTADOS_BIEN);
  protected readonly nombreEstado = ESTADOS_BIEN;

  protected filtro: Required<Pick<FiltroBienes, 'pagina' | 'tamano'>> & FiltroBienes = {
    pagina: 1,
    tamano: 10,
    buscar: '',
    categoriaId: null,
    estado: null,
    ubicacion: '',
    incluirBajas: false,
    tipoRecurso: null,
    alerta: null,
  };
  protected readonly tipos = opciones(TIPOS_RECURSO);
  /** El corte es al 31 de marzo: se ofrece el último cerrado y los dos anteriores. */
  protected readonly aniosCorte = (() => {
    const hoy = new Date();
    const ultimo =
      hoy.getMonth() > 2 || (hoy.getMonth() === 2 && hoy.getDate() === 31)
        ? hoy.getFullYear()
        : hoy.getFullYear() - 1;
    return [ultimo, ultimo - 1, ultimo - 2];
  })();
  private readonly escritura$ = new Subject<void>();

  protected readonly esMovil = toSignal(
    inject(BreakpointObserver)
      .observe([Breakpoints.XSmall])
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  protected readonly columnas = [
    'codigo',
    'nombre',
    'categoria',
    'disponible',
    'estado',
    'ubicacion',
    'acciones',
  ];

  private readonly destruir = inject(DestroyRef);

  ngOnInit(): void {
    this.servicio.categorias().subscribe((c) => this.categorias.set(c));
    // Los campos de texto esperan a que se deje de escribir; los selectores filtran al tiro.
    this.escritura$.pipe(debounceTime(350)).subscribe(() => this.alFiltrar());
    // Desde las alertas del inicio o las tarjetas se llega con ?alerta=vencimiento o ?alerta=stock.
    this.ruta.queryParamMap.pipe(takeUntilDestroyed(this.destruir)).subscribe((parametros) => {
      const alerta = parametros.get('alerta');
      this.filtro.alerta = alerta === 'vencimiento' || alerta === 'stock' ? alerta : null;
      this.alFiltrar();
    });
  }

  protected alEscribir(): void {
    this.escritura$.next();
  }

  protected alFiltrar(): void {
    this.filtro.pagina = 1;
    this.cargar();
  }

  protected alPaginar(evento: PageEvent): void {
    this.filtro.pagina = evento.pageIndex + 1;
    this.filtro.tamano = evento.pageSize;
    this.cargar();
  }

  protected ver(bien: BienResumen): void {
    this.router.navigate(['/inventario/bienes', bien.id]);
  }

  protected nuevo(): void {
    this.router.navigate(['/inventario/bienes/nuevo']);
  }

  protected editar(bien: BienResumen): void {
    this.router.navigate(['/inventario/bienes', bien.id, 'editar']);
  }

  protected prestar(bien: BienResumen): void {
    this.acciones.prestar(bien).subscribe(() => this.cargar());
  }

  protected darDeBaja(bien: BienResumen): void {
    this.acciones.darDeBaja(bien).subscribe(() => this.cargar());
  }

  protected quitarAlerta(): void {
    this.filtro.alerta = null;
    this.router.navigate([], {
      queryParams: { alerta: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  /** Descarga el corte anual (DAF-FOR-04) para entregar al distrito. */
  protected corteAnual(anio: number): void {
    this.servicio
      .corteAnual(anio)
      .subscribe((archivo) => this.descargar(archivo, `inventario-corte-${anio}.xlsx`));
  }

  private descargar(archivo: Blob, nombre: string): void {
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  /** Descarga el Excel con los mismos filtros del listado (sin paginar). */
  protected exportar(): void {
    const { pagina: _pagina, tamano: _tamano, ...filtros } = this.filtro;
    this.servicio
      .exportar(filtros)
      .subscribe((archivo) =>
        this.descargar(archivo, `inventario-${new Date().toISOString().slice(0, 10)}.xlsx`),
      );
  }

  private cargar(): void {
    this.servicio.bienes(this.filtro).subscribe((pagina) => {
      this.bienes.set(pagina.elementos);
      this.total.set(pagina.total);
    });
  }
}
