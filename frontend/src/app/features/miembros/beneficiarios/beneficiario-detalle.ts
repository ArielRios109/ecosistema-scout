import { Component, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { formatearFecha } from '../../../core/i18n/fechas';
import { ApoderadosBeneficiario } from '../apoderados/apoderados-beneficiario';
import { ContactosBeneficiario } from '../contactos/contactos-beneficiario';
import { FichaMedicaBeneficiario } from '../ficha-medica/ficha-medica-beneficiario';
import {
  BeneficiarioDetalle as Detalle,
  etiquetaRama,
  MovimientoHistorial,
  TIPOS_MOVIMIENTO,
} from '../miembros.models';
import { BeneficiariosService } from '../miembros.service';
import { AccionesBeneficiario } from './acciones-beneficiario';
import { AvisosBeneficiario } from './avisos-beneficiario';
import { ConfirmacionService } from '../../../shared/confirmacion/confirmacion';
import { Avatar } from '../../../shared/avatar/avatar';

/** Ficha del beneficiario: datos, apoderados, contactos, ficha médica e historial de movimientos. */
@Component({
  selector: 'app-beneficiario-detalle',
  imports: [
    Avatar,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatTabsModule,
    ApoderadosBeneficiario,
    ContactosBeneficiario,
    FichaMedicaBeneficiario,
    AvisosBeneficiario,
  ],
  providers: [AccionesBeneficiario],
  templateUrl: './beneficiario-detalle.html',
  styleUrl: './beneficiario-detalle.scss',
})
export class BeneficiarioDetalle {
  /** Id de la ruta /miembros/beneficiarios/:id. */
  readonly id = input.required<string>();

  private readonly servicio = inject(BeneficiariosService);
  private readonly acciones = inject(AccionesBeneficiario);
  private readonly router = inject(Router);
  private readonly confirmacion = inject(ConfirmacionService);

  protected readonly beneficiario = signal<Detalle | null>(null);
  protected readonly historial = signal<MovimientoHistorial[]>([]);
  protected readonly fecha = formatearFecha;
  protected readonly etiquetaRama = etiquetaRama;
  protected readonly tipos = TIPOS_MOVIMIENTO;

  constructor() {
    effect(() => this.cargar(Number(this.id())));
  }

  protected editar(): void {
    const actual = this.beneficiario();
    if (actual) this.router.navigate(['/miembros/beneficiarios', actual.id, 'editar']);
  }

  protected cambiarEstado(): void {
    const actual = this.beneficiario();
    if (actual) this.acciones.cambiarEstado(actual).subscribe(() => this.cargar(actual.id));
  }

  /** El apoderado entregó la autorización firmada (rige 12 meses por defecto). */
  protected registrarImagen(): void {
    const actual = this.beneficiario();
    if (!actual) return;
    this.confirmacion
      .ejecutar(
        {
          titulo: 'Registrar autorización',
          mensaje: `Se registrará la Autorización de Uso de Imagen y Voz de ${actual.nombres}, firmada hoy por su apoderado.`,
          confirmar: 'Registrar',
        },
        () => this.servicio.registrarAutorizacionImagen(actual.id),
      )
      .subscribe((b) => this.beneficiario.set(b));
  }

  protected revocarImagen(): void {
    const actual = this.beneficiario();
    if (!actual) return;
    this.confirmacion
      .ejecutar(
        {
          titulo: 'Revocar autorización',
          mensaje:
            'Desde hoy no se podrán usar imágenes ni la voz del beneficiario. Queda registrado en la bitácora.',
          confirmar: 'Revocar',
          peligroso: true,
        },
        () => this.servicio.revocarAutorizacionImagen(actual.id),
      )
      .subscribe((b) => this.beneficiario.set(b));
  }

  private cargar(id: number): void {
    this.servicio.obtener(id).subscribe((b) => this.beneficiario.set(b));
    this.servicio.historial(id).subscribe((h) => this.historial.set(h));
  }
}
