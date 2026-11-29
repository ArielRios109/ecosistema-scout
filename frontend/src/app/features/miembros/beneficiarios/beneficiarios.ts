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
import { MatTableModule } from '@angular/material/table';
import { MatChipsModule } from '@angular/material/chips';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, map, Subject } from 'rxjs';
import { BeneficiarioResumen, EstadoBeneficiario, Unidad } from '../miembros.models';
import { BeneficiariosService, UnidadesService } from '../miembros.service';
import { AccionesBeneficiario } from './acciones-beneficiario';
import { AvisosBeneficiario } from './avisos-beneficiario';
import { EstadoVacio } from '../../../shared/estado-vacio/estado-vacio';
import { Avatar } from '../../../shared/avatar/avatar';

/** Listado de beneficiarios con búsqueda, filtros por unidad y estado, y paginación (tarjetas en el móvil). */
@Component({
  selector: 'app-beneficiarios',
  imports: [
    Avatar,
    EstadoVacio,
    FormsModule,
    NgTemplateOutlet,
    MatTableModule,
    MatPaginatorModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    AvisosBeneficiario,
    MatChipsModule,
    MatMenuModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  providers: [AccionesBeneficiario],
  templateUrl: './beneficiarios.html',
  styleUrls: ['../../../shared/estilos/listado.scss', './beneficiarios.scss'],
})
export class Beneficiarios implements OnInit {
  private readonly servicio = inject(BeneficiariosService);
  private readonly unidadesServicio = inject(UnidadesService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  protected readonly acciones = inject(AccionesBeneficiario);

  protected readonly beneficiarios = signal<BeneficiarioResumen[]>([]);
  protected readonly total = signal(0);
  protected readonly unidades = signal<Unidad[]>([]);

  private readonly destruir = inject(DestroyRef);
  protected pagina = 1;
  protected tamano = 10;
  protected buscar = '';
  protected unidadId: number | null = null;
  protected estado: EstadoBeneficiario | null = 'activo';
  /** Filtro por aviso que llega desde el inicio (?aviso=egreso, ?aviso=ficha-desactualizada...). */
  protected aviso: string | null = null;
  protected readonly etiquetasAviso: Record<string, string> = {
    egreso: 'En edad de egreso (18+)',
    'edad-maxima': 'Superan la edad máxima (21+)',
    'ficha-desactualizada': 'Ficha médica con más de 3 meses',
    'sin-ficha': 'Sin ficha médica',
    'imagen-pendiente': 'Sin autorización de imagen vigente',
  };
  private readonly busqueda$ = new Subject<string>();

  protected readonly esMovil = toSignal(
    inject(BreakpointObserver)
      .observe([Breakpoints.XSmall])
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );
  protected readonly columnas = ['nombre', 'rut', 'edad', 'unidad', 'estado', 'acciones'];

  ngOnInit(): void {
    this.unidadesServicio.listar(true).subscribe((unidades) => this.unidades.set(unidades));
    this.busqueda$.pipe(debounceTime(350)).subscribe(() => {
      this.pagina = 1;
      this.cargar();
    });
    // Desde el inicio o las tarjetas del módulo se llega con ?aviso=... (y la unidad del dirigente).
    this.ruta.queryParamMap.pipe(takeUntilDestroyed(this.destruir)).subscribe((parametros) => {
      this.aviso = parametros.get('aviso');
      if (parametros.has('unidadId')) this.unidadId = Number(parametros.get('unidadId'));
      this.pagina = 1;
      this.cargar();
    });
  }

  protected alBuscar(texto: string): void {
    this.busqueda$.next(texto);
  }

  protected alFiltrar(): void {
    this.pagina = 1;
    this.cargar();
  }

  protected alPaginar(evento: PageEvent): void {
    this.pagina = evento.pageIndex + 1;
    this.tamano = evento.pageSize;
    this.cargar();
  }

  protected ver(beneficiario: BeneficiarioResumen): void {
    this.router.navigate(['/miembros/beneficiarios', beneficiario.id]);
  }

  protected nuevo(): void {
    this.router.navigate(['/miembros/beneficiarios/nuevo']);
  }

  protected editar(beneficiario: BeneficiarioResumen): void {
    this.router.navigate(['/miembros/beneficiarios', beneficiario.id, 'editar']);
  }

  protected quitarAviso(): void {
    this.aviso = null;
    this.router.navigate([], {
      queryParams: { aviso: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected retirarOReingresar(beneficiario: BeneficiarioResumen): void {
    this.acciones.cambiarEstado(beneficiario).subscribe(() => this.cargar());
  }

  private cargar(): void {
    this.servicio
      .listar({
        pagina: this.pagina,
        tamano: this.tamano,
        buscar: this.buscar,
        unidadId: this.unidadId,
        estado: this.estado,
        aviso: this.aviso,
      })
      .subscribe((pagina) => {
        this.beneficiarios.set(pagina.elementos);
        this.total.set(pagina.total);
      });
  }
}
