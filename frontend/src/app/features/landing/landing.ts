import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth/auth';

interface Tarjeta {
  titulo: string;
  texto: string;
  /** Ícono propio de Talí (iconos/linea/...) o, si no hay, uno de Material Symbols. */
  ilustracion?: string;
  icono?: string;
  proximamente?: boolean;
}

/** Página pública de Talí: qué es, qué resuelve y cómo pedir una demo. */
@Component({
  selector: 'app-landing',
  imports: [RouterLink, MatButtonModule, MatCardModule, MatIconModule],
  templateUrl: './landing.html',
  styleUrl: './landing.scss',
})
export class Landing {
  private readonly auth = inject(Auth);

  /** Con una sesión abierta, "Ingresar" lleva directo al inicio. */
  protected readonly destinoIngresar = computed(() =>
    this.auth.autenticado() ? '/inicio' : '/ingresar',
  );

  /** Correo de demo sin destinatario fijo ni datos personales: el grupo lo envía desde su propio correo. */
  protected readonly correoDemo =
    'mailto:?subject=' +
    encodeURIComponent('Quiero conocer Talí') +
    '&body=' +
    encodeURIComponent('Hola, somos del grupo scout ___ y nos gustaría ver una demo de Talí.');

  protected readonly anio = new Date().getFullYear();

  protected readonly problemas: Tarjeta[] = [
    {
      icono: 'table_view',
      titulo: 'Planillas que nadie actualiza',
      texto:
        'Cada unidad lleva sus datos a su manera y al final nadie sabe cuál es la versión correcta.',
    },
    {
      icono: 'forum',
      titulo: 'Avisos perdidos en el chat',
      texto:
        'Cuotas, salidas y autorizaciones se anuncian por mensajería y dependen de que alguien se acuerde.',
    },
    {
      icono: 'folder_off',
      titulo: 'Papeles que se extravían',
      texto:
        'Fichas médicas y permisos impresos o en PDF sueltos, sin saber quién los tiene ni si están al día.',
    },
  ];

  protected readonly modulos: Tarjeta[] = [
    {
      ilustracion: 'unidades',
      titulo: 'Miembros',
      texto:
        'Beneficiarios, unidades y subgrupos, apoderados y voluntarios con sus cargos, en una sola base.',
    },
    {
      ilustracion: 'ficha-medica',
      titulo: 'Ficha médica',
      texto: 'Cifrada, con aviso cuando pasa su vigencia y visible solo para quien corresponde.',
    },
    {
      ilustracion: 'inventario',
      titulo: 'Inventario',
      texto:
        'Ítems del grupo y de cada unidad, préstamos con devolución y exportación del formulario oficial.',
    },
    {
      ilustracion: 'eventos',
      titulo: 'Eventos',
      texto:
        'Calendario de actividades del grupo y de cada unidad, con el aviso de salidas al distrito del Art. 65.',
    },
    {
      ilustracion: 'finanzas',
      titulo: 'Finanzas',
      texto: 'Cuotas, ingresos y egresos, presupuesto y rendiciones.',
      proximamente: true,
    },
    {
      icono: 'family_restroom',
      titulo: 'Portal de apoderados',
      texto: 'Lo que corresponde a cada hijo o hija: cuotas, autorizaciones y su ficha.',
      proximamente: true,
    },
  ];

  protected readonly agsch: Tarjeta[] = [
    {
      icono: 'badge',
      titulo: 'RUT y ramas',
      texto:
        'RUT validado, las seis ramas con sus colonias, seisenas, patrullas, comunidades y equipos.',
    },
    {
      icono: 'account_tree',
      titulo: 'Cargos y alcances',
      texto: 'RG, AG, RU, AU y Comité según el Reglamento: cada cargo ve solo lo que le toca.',
    },
    {
      icono: 'notifications_active',
      titulo: 'Reglas que avisan',
      texto: 'Cupos, edades y vigencias configurables que avisan sin impedir registrar.',
    },
    {
      icono: 'description',
      titulo: 'Formularios DAF-FOR',
      texto: 'El inventario sale con las columnas del DAF-FOR-04, listo para el distrito.',
    },
  ];

  protected readonly proteccion: Tarjeta[] = [
    {
      icono: 'lock',
      titulo: 'Ficha cifrada',
      texto: 'Los datos de salud se guardan cifrados en la base de datos.',
    },
    {
      icono: 'visibility_lock',
      titulo: 'Mínimo acceso',
      texto: 'La ficha la ven los dirigentes de la unidad y el apoderado, nadie más.',
    },
    {
      icono: 'history',
      titulo: 'Bitácora',
      texto: 'Cada lectura y cada cambio queda registrado con quién y cuándo.',
    },
  ];

  protected readonly pasos: Tarjeta[] = [
    {
      icono: 'dns',
      titulo: 'Se instala con Docker',
      texto: 'En un servidor del grupo o de su institución, con un solo comando.',
    },
    {
      icono: 'shield_person',
      titulo: 'Los datos son del grupo',
      texto: 'La base de datos es propia: nadie más la ve ni la usa.',
    },
    {
      icono: 'login',
      titulo: 'Cada uno con su cuenta',
      texto: 'Dirigentes, tesorería y apoderados entran y ven solo lo suyo.',
    },
  ];
}
