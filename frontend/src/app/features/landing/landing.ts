import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { DecoracionScout } from '../../shared/decoracion-scout/decoracion-scout';
import { FondoPaisajes } from '../../shared/fondo-paisajes/fondo-paisajes';

interface Tarjeta {
  titulo: string;
  texto: string;
  /** Ícono propio de Talí (iconos/linea/...) o, si no hay, uno de Material Symbols. */
  ilustracion?: string;
  icono?: string;
  proximamente?: boolean;
}

interface Funcion {
  icono: string;
  titulo: string;
  texto: string;
  imagen: string;
  alt: string;
  puntos: string[];
}

interface Rol {
  id: string;
  nombre: string;
  icono: string;
  puntos: string[];
}

/**
 * Página pública de Talí: qué es, cómo se ve, a quién sirve, cómo protege los datos y cómo pedir una demo.
 * Las imágenes del producto son capturas con datos de demostración.
 */
@Component({
  selector: 'app-landing',
  imports: [
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatExpansionModule,
    MatIconModule,
    FondoPaisajes,
    DecoracionScout,
  ],
  templateUrl: './landing.html',
  styleUrls: ['./landing.scss', './landing-secciones.scss'],
})
export class Landing {
  private readonly auth = inject(Auth);

  /** Con una sesión abierta, "Acceder" lleva directo al inicio. */
  protected readonly destinoAcceder = computed(() =>
    this.auth.autenticado() ? '/inicio' : '/acceder',
  );

  /** Correo de demo sin destinatario fijo ni datos personales: el grupo lo envía desde su propio correo. */
  protected readonly correoDemo =
    'mailto:?subject=' +
    encodeURIComponent('Quiero conocer Talí') +
    '&body=' +
    encodeURIComponent('Hola, somos del grupo scout ___ y nos gustaría ver una demo de Talí.');

  protected readonly anio = new Date().getFullYear();
  /** La barra es transparente sobre la portada y toma color al bajar. */
  protected readonly sobrePortada = signal(true);

  /** Paisajes de Chile (Pexels) para las franjas con parallax. */
  protected readonly paisajes = [
    { imagen: 'fondos/login/atacama.webp', lugar: 'Desierto de Atacama' },
    { imagen: 'fondos/login/volcan-osorno.webp', lugar: 'Volcán Osorno' },
    { imagen: 'fondos/login/costa-algarrobo.webp', lugar: 'Costa de Algarrobo' },
  ];

  protected readonly cifras = [
    { valor: 6, texto: 'ramas con sus subgrupos', icono: 'diversity_3' },
    { valor: 15, texto: 'bloques de la ficha AGSCH', icono: 'medical_information' },
    { valor: 13, texto: 'cargos del Reglamento', icono: 'badge' },
    { valor: 5, texto: 'roles con su propio acceso', icono: 'shield_person' },
  ];

  protected readonly navegacion = [
    { id: 'producto', texto: 'Producto' },
    { id: 'para-quien', texto: 'Para quién' },
    { id: 'seguridad', texto: 'Seguridad' },
    { id: 'preguntas', texto: 'Preguntas' },
  ];

  protected readonly problemas: Tarjeta[] = [
    {
      icono: 'table_view',
      titulo: 'Planillas que nadie actualiza',
      texto: 'Cada dirigente tiene su versión y nadie sabe cuál es la buena.',
    },
    {
      icono: 'forum',
      titulo: 'Avisos perdidos en el chat',
      texto: 'Fichas, autorizaciones y salidas se piden y se pierden en WhatsApp.',
    },
    {
      icono: 'folder_off',
      titulo: 'Papeles que se extravían',
      texto: 'Fichas médicas en carpetas o en celulares personales, sin respaldo ni control.',
    },
  ];

  protected readonly funciones: Funcion[] = [
    {
      icono: 'medical_information',
      titulo: 'La ficha médica oficial, completa y protegida',
      texto: 'El formato de la AGSCH, por pasos, que el apoderado llena desde su celular.',
      imagen: 'img/landing/ficha.webp',
      alt: 'Formulario por pasos de la ficha médica con preguntas Sí, No, S/I y N/A',
      puntos: [
        'Los 15 bloques del formato AGSCH, con el "Especifique" solo cuando corresponde.',
        'El apoderado da su consentimiento y la unidad la revisa, con nombre y fecha.',
        'Cifrada y visible solo para el apoderado y los dirigentes que corresponde.',
      ],
    },
    {
      icono: 'calendar_month',
      titulo: 'Las actividades del grupo en un calendario',
      texto: 'Días de actividades, salidas, excursiones y campamentos del grupo y de cada unidad.',
      imagen: 'img/landing/eventos.webp',
      alt: 'Calendario mensual de eventos con colores por tipo de actividad',
      puntos: [
        'Vista de mes y de semana, y lista por día en el celular.',
        'Recuerda informar las salidas al distrito con 15 días consecutivos de anticipación (Art. 71).',
        'Cada familia ve las actividades de su hijo o hija y las del grupo.',
      ],
    },
    {
      icono: 'inventory_2',
      titulo: 'El material del grupo, siempre ubicable',
      texto: 'Ítems del grupo y de cada unidad, préstamos, reservas y bajas.',
      imagen: 'img/landing/inventario.webp',
      alt: 'Listado de préstamos de material con un préstamo vencido destacado',
      puntos: [
        'Préstamos con fecha de devolución y aviso cuando se vencen.',
        'Perecibles con vencimiento y consumibles con stock mínimo.',
        'Exporta el inventario con el formato del DAF-FOR-04.',
      ],
    },
  ];

  protected readonly roles: Rol[] = [
    {
      id: 'dirigentes',
      nombre: 'Dirigentes',
      icono: 'hiking',
      puntos: [
        'Ven su unidad: beneficiarios, fichas, apoderados y material.',
        'Planifican las actividades y reciben los avisos del PGS.',
        'Al terminar su cargo, el acceso se cierra solo.',
      ],
    },
    {
      id: 'comite',
      nombre: 'Tesorería y Comité',
      icono: 'account_balance',
      puntos: [
        'Inventario con préstamos, bajas y el formato DAF-FOR-04.',
        'Consultan el calendario y las cifras del grupo.',
        'Próximamente: cuotas, ingresos y egresos y el libro mensual.',
      ],
    },
    {
      id: 'apoderados',
      nombre: 'Apoderados',
      icono: 'family_restroom',
      puntos: [
        'Llenan y actualizan la ficha médica desde el celular.',
        'Ven las actividades de sus hijos y del grupo.',
        'Reciben avisos cuando falta algo, sin depender del chat.',
      ],
    },
    {
      id: 'administracion',
      nombre: 'Administración',
      icono: 'admin_panel_settings',
      puntos: [
        'Cuentas con roles y cargos de la AGSCH.',
        'Reglas del PGS configurables: cupos, edades y vigencias.',
        'Bitácora de cada cambio y de cada lectura de una ficha.',
      ],
    },
  ];
  protected readonly rolActivo = signal(this.roles[0].id);
  protected readonly rol = computed(() => this.roles.find((r) => r.id === this.rolActivo())!);

  protected readonly insignias = [
    { icono: 'gavel', texto: 'Reglas del PGS' },
    { icono: 'description', texto: 'Formularios DAF-FOR' },
    { icono: 'medical_information', texto: 'Ficha oficial AGSCH' },
    { icono: 'lock', texto: 'Datos de menores cifrados' },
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
      texto: 'Cada cargo ve solo lo que le corresponde según el Reglamento.',
    },
    {
      icono: 'history',
      titulo: 'Bitácora',
      texto: 'Cada lectura y cada cambio queda registrado con quién y cuándo.',
    },
  ];

  protected readonly comparacion = [
    {
      tema: 'Ficha médica',
      antes: 'Foto en un celular o papel en una carpeta',
      tali: 'Formato AGSCH cifrado, con vigencia y revisión',
    },
    {
      tema: 'Autorizaciones y avisos',
      antes: 'Mensajes que se pierden en el grupo',
      tali: 'Alertas en el inicio, con acceso directo',
    },
    {
      tema: 'Salidas al distrito',
      antes: 'Se recuerdan a última hora',
      tali: 'Aviso automático 15 días antes (Art. 71)',
    },
    {
      tema: 'Material del grupo',
      antes: 'Nadie sabe quién tiene la carpa',
      tali: 'Préstamos con devolución y vencimientos',
    },
    {
      tema: 'Acceso a los datos',
      antes: 'Cualquiera con el enlace de la planilla',
      tali: 'Cada cargo ve solo lo suyo, con bitácora',
    },
  ];

  protected readonly modulos: Tarjeta[] = [
    {
      ilustracion: 'unidades',
      titulo: 'Miembros',
      texto: 'Beneficiarios, unidades, apoderados y voluntarios con sus cargos.',
    },
    {
      ilustracion: 'ficha-medica',
      titulo: 'Ficha médica',
      texto: 'Formato oficial, cifrada y con aviso cuando vence.',
    },
    {
      ilustracion: 'inventario',
      titulo: 'Inventario',
      texto: 'Ítems, préstamos, reservas y el formulario oficial.',
    },
    {
      ilustracion: 'eventos',
      titulo: 'Eventos',
      texto: 'Calendario del grupo y de cada unidad, con el aviso de salidas del Art. 71.',
    },
    {
      ilustracion: 'finanzas',
      titulo: 'Finanzas',
      texto: 'Cuotas, ingresos y egresos y libro de control mensual.',
      proximamente: true,
    },
    {
      icono: 'payments',
      titulo: 'Portal de familias',
      texto: 'Estado de cuenta e informe de transferencias.',
      proximamente: true,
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
      texto: 'Cada grupo tiene su propia base de datos: nadie más la ve ni la usa.',
    },
    {
      icono: 'login',
      titulo: 'Cada uno con su cuenta',
      texto: 'Dirigentes, tesorería y apoderados entran y ven solo lo suyo.',
    },
  ];

  protected readonly preguntas = [
    {
      pregunta: '¿Dónde quedan los datos del grupo?',
      respuesta:
        'En la base de datos del propio grupo, instalada en un servidor que el grupo elige. Talí no comparte ni usa esos datos, y la información de salud se guarda cifrada.',
    },
    {
      pregunta: '¿Sirve para cualquier grupo de la AGSCH?',
      respuesta:
        'Sí. Trae las seis ramas con sus subgrupos y el catálogo de cargos del Reglamento, y los límites del PGS (cupos, edades, vigencias) se ajustan a cada grupo.',
    },
    {
      pregunta: '¿Funciona en el celular?',
      respuesta:
        'Sí. Está pensado primero para el celular: los apoderados llenan la ficha y revisan las actividades desde el teléfono, sin instalar nada.',
    },
    {
      pregunta: '¿Cuánto cuesta?',
      respuesta:
        'Estamos en etapa piloto con grupos de la AGSCH. Escríbenos y conversamos cómo implementarlo en tu grupo.',
    },
    {
      pregunta: '¿Cómo pido una demo?',
      respuesta:
        'Con el botón "Solicitar demo" se abre un correo desde tu propia cuenta. Te mostramos Talí funcionando con datos de demostración.',
    },
  ];

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;

      // Barra transparente mientras se ve la portada.
      const alBajar = () => this.sobrePortada.set(window.scrollY < 80);
      window.addEventListener('scroll', alBajar, { passive: true });
      destroyRef.onDestroy(() => window.removeEventListener('scroll', alBajar));

      const elementos = host.querySelectorAll<HTMLElement>('.aparece');
      const contadores = host.querySelectorAll<HTMLElement>('.contador');
      if (reducir || !('IntersectionObserver' in window)) {
        elementos.forEach((e) => e.classList.add('visible'));
        return;
      }
      contadores.forEach((c) => (c.textContent = '0'));

      // Las secciones y tarjetas aparecen escalonadas al bajar; las cifras cuentan desde cero.
      const observador = new IntersectionObserver(
        (entradas) =>
          entradas
            .filter((e) => e.isIntersecting)
            .forEach((e) => {
              const elemento = e.target as HTMLElement;
              elemento.classList.add('visible');
              elemento.querySelectorAll<HTMLElement>('.contador').forEach((c) => this.contar(c));
              observador.unobserve(elemento);
            }),
        { threshold: 0.15 },
      );
      elementos.forEach((e) => observador.observe(e));
      destroyRef.onDestroy(() => observador.disconnect());
    });
  }

  /** Sube el número de 0 a su valor en poco menos de un segundo. */
  private contar(elemento: HTMLElement): void {
    const final = Number(elemento.dataset['valor']);
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const avance = Math.min(1, (ahora - inicio) / 900);
      elemento.textContent = String(Math.round(final * (1 - Math.pow(1 - avance, 3))));
      if (avance < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }

  protected irA(id: string, evento: Event): void {
    evento.preventDefault();
    const suave = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: suave ? 'smooth' : 'auto', block: 'start' });
  }
}
