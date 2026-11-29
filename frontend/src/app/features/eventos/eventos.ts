import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { map } from 'rxjs';
import { Auth } from '../../core/auth/auth';
import { ROLES } from '../../core/auth/permisos';
import { Notificaciones } from '../../core/notificaciones/notificaciones';
import {
  continua,
  DIAS_SEMANA,
  eventosDelDia,
  hora,
  inicioSemana,
  mismoDia,
  semanasDelMes,
  sumarDias,
  tituloDia,
  tituloMes,
  tituloSemana,
} from './calendario';
import { DatosEventoDialogo, EventoDialogo } from './evento-dialogo';
import { Evento, TIPOS_EVENTO, tipoEvento } from './eventos.models';
import { EventosService } from './eventos.service';
import { EncabezadoPagina } from '../../shared/encabezado-pagina/encabezado-pagina';

type Vista = 'mes' | 'semana';

/**
 * Calendario de actividades del grupo, propio (sin librerías): vista de mes y de semana, de lunes a domingo, con
 * filtro por tipo. En el celular se muestra como una lista agrupada por día.
 */
@Component({
  selector: 'app-eventos',
  imports: [
    EncabezadoPagina,
    MatButtonModule,
    MatButtonToggleModule,
    MatChipsModule,
    MatIconModule,
  ],
  templateUrl: './eventos.html',
  styleUrl: './eventos.scss',
})
export class Eventos {
  private readonly servicio = inject(EventosService);
  private readonly dialogo = inject(MatDialog);
  private readonly notificaciones = inject(Notificaciones);
  private readonly auth = inject(Auth);

  protected readonly esMovil = toSignal(
    inject(BreakpointObserver)
      .observe([Breakpoints.XSmall])
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  protected readonly tipos = TIPOS_EVENTO;
  protected readonly diasSemana = DIAS_SEMANA;
  protected readonly tipo = tipoEvento;
  protected readonly hora = hora;
  protected readonly continua = continua;
  protected readonly tituloDia = tituloDia;

  protected readonly vista = signal<Vista>('mes');
  /** Un día dentro del mes o la semana que se está viendo. */
  protected readonly referencia = signal(new Date(new Date().setHours(0, 0, 0, 0)));
  protected readonly tiposVisibles = signal<string[]>(TIPOS_EVENTO.map((t) => t.valor));
  private readonly eventos = signal<Evento[]>([]);
  protected readonly hoy = new Date(new Date().setHours(0, 0, 0, 0));

  /** El RG, AG, RU, AU y administración crean eventos (la API revisa el alcance de cada uno). */
  protected readonly puedeCrear = computed(
    () => this.auth.tieneRol(ROLES.administrador) || this.auth.tieneRol(ROLES.dirigente),
  );

  /** Semanas visibles: las del mes, o solo la semana actual. */
  protected readonly semanas = computed(() => {
    const r = this.referencia();
    if (this.vista() === 'semana') {
      const lunes = inicioSemana(r);
      return [Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))];
    }
    return semanasDelMes(r.getFullYear(), r.getMonth());
  });

  protected readonly titulo = computed(() =>
    this.vista() === 'mes'
      ? tituloMes(this.referencia())
      : tituloSemana(inicioSemana(this.referencia())),
  );

  protected readonly filtrados = computed(() =>
    this.eventos().filter((e) => this.tiposVisibles().includes(e.tipo)),
  );

  /** Para el celular: solo los días con eventos, en orden. */
  protected readonly agenda = computed(() =>
    this.semanas()
      .flat()
      .filter((d) => this.vista() === 'semana' || d.getMonth() === this.referencia().getMonth())
      .map((dia) => ({ dia, eventos: eventosDelDia(this.filtrados(), dia) }))
      .filter((d) => d.eventos.length > 0),
  );

  constructor() {
    effect(() => this.cargar());
  }

  private cargar(): void {
    const semanas = this.semanas();
    const desde = semanas[0][0];
    const hasta = semanas[semanas.length - 1][6];
    this.servicio.listar(desde, hasta).subscribe((e) => this.eventos.set(e));
  }

  protected delDia(dia: Date): Evento[] {
    return eventosDelDia(this.filtrados(), dia);
  }

  protected esHoy(dia: Date): boolean {
    return mismoDia(dia, this.hoy);
  }

  protected fueraDelMes(dia: Date): boolean {
    return this.vista() === 'mes' && dia.getMonth() !== this.referencia().getMonth();
  }

  protected mover(paso: number): void {
    const r = this.referencia();
    this.referencia.set(
      this.vista() === 'mes'
        ? new Date(r.getFullYear(), r.getMonth() + paso, 1)
        : sumarDias(r, 7 * paso),
    );
  }

  protected irAHoy(): void {
    this.referencia.set(this.hoy);
  }

  protected cambiarVista(vista: Vista): void {
    this.vista.set(vista);
  }

  protected alternarTipo(valor: string): void {
    this.tiposVisibles.update((t) =>
      t.includes(valor) ? t.filter((x) => x !== valor) : [...t, valor],
    );
  }

  protected crear(dia?: Date): void {
    if (!this.puedeCrear()) return;
    this.abrir({ dia: dia ?? this.hoy });
  }

  protected ver(evento: Evento, clic?: Event): void {
    clic?.stopPropagation();
    this.abrir({ evento });
  }

  private abrir(datos: DatosEventoDialogo): void {
    this.dialogo
      .open(EventoDialogo, { data: datos, width: '560px', autoFocus: 'first-tabbable' })
      .afterClosed()
      .subscribe((guardado?: Evento) => {
        if (!guardado) return;
        const texto = datos.evento ? 'Evento actualizado.' : 'Evento creado.';
        if (guardado.aviso) this.notificaciones.aviso(`${texto} ${guardado.aviso}`);
        else this.notificaciones.exito(texto);
        this.cargar();
      });
  }
}
