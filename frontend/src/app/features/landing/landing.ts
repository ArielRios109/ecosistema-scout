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
    { valor: 5, texto: 'perfiles con su propio acceso', icono: 'shield_person' },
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
      titulo: 'Avisos que se pierden en el chat',
      texto: 'Fichas, autorizaciones y salidas se piden por WhatsApp y quedan perdidas.',
    },
    {
      icono: 'folder_off',
      titulo: 'Papeles que se extravían',
      texto: 'Fichas médicas en carpetas o en celulares personales, sin respaldo ni orden.',
    },
  ];

  protected readonly funciones: Funcion[] = [
    {
      icono: 'medical_information',
      titulo: 'La ficha médica oficial, completa y protegida',
      texto:
        'El formato de la AGSCH, que las familias llenan desde el celular y que se imprime igual que el papel.',
      imagen: 'img/landing/ficha.webp',
      alt: 'Ficha médica por pasos, con preguntas Sí, No, S/I y N/A',
      puntos: [
        'Los 15 bloques del formato oficial, con el "Especifique" solo cuando corresponde.',
        'La familia da su consentimiento y el equipo de la unidad la revisa.',
        'Solo la ven la familia y el equipo de dirigentes que corresponde.',
      ],
    },
    {
      icono: 'calendar_month',
      titulo: 'Las actividades del grupo en un calendario',
      texto: 'Días de actividades, salidas, excursiones y campamentos del grupo y de cada unidad.',
      imagen: 'img/landing/eventos.webp',
      alt: 'Calendario del mes con las actividades de colores según su tipo',
      puntos: [
        'Vista de mes y de semana, y una lista por día en el celular.',
        'Te recuerda informar las salidas al distrito con 15 días consecutivos de anticipación (Art. 71).',
        'Cada familia ve las actividades de sus hijas e hijos y las del grupo.',
      ],
    },
    {
      icono: 'inventory_2',
      titulo: 'El material del grupo, siempre a mano',
      texto: 'Ítems del grupo y de cada unidad, préstamos, reservas y bajas.',
      imagen: 'img/landing/inventario.webp',
      alt: 'Préstamos de material, con uno vencido destacado',
      puntos: [
        'Sabes quién tiene cada cosa y cuándo debe devolverla.',
        'Te avisa cuando algo está por vencer o queda poco.',
        'Prepara el inventario con el formato del DAF-FOR-04.',
      ],
    },
  ];

  protected readonly roles: Rol[] = [
    {
      id: 'dirigentes',
      nombre: 'Equipo de dirigentes',
      icono: 'hiking',
      puntos: [
        'Ves tu unidad: la niñez y la juventud a tu cargo, sus fichas, sus familias y el material.',
        'Planificas las actividades y recibes los avisos del PGS a tiempo.',
        'Cuando termina tu cargo, el acceso se cierra solo.',
      ],
    },
    {
      id: 'comite',
      nombre: 'Tesorería y Comité',
      icono: 'account_balance',
      puntos: [
        'Llevas el inventario con préstamos, bajas y el formato DAF-FOR-04.',
        'Consultas el calendario y las cifras del grupo.',
        'Muy pronto: cuotas, ingresos, egresos y el libro mensual.',
      ],
    },
    {
      id: 'familias',
      nombre: 'Familias',
      icono: 'family_restroom',
      puntos: [
        'Llenas y actualizas la ficha médica desde el celular.',
        'Ves las actividades de tus hijas e hijos y las del grupo.',
        'Te avisamos cuando falta algo, sin depender del chat.',
      ],
    },
    {
      id: 'administracion',
      nombre: 'Administración del grupo',
      icono: 'admin_panel_settings',
      puntos: [
        'Das acceso a cada persona según su cargo en la AGSCH.',
        'Ajustas las reglas del PGS a tu grupo: cupos, edades y vigencias.',
        'Sabes quién vio o cambió cada ficha y cuándo.',
      ],
    },
  ];
  protected readonly rolActivo = signal(this.roles[0].id);
  protected readonly rol = computed(() => this.roles.find((r) => r.id === this.rolActivo())!);

  protected readonly insignias = [
    { icono: 'gavel', texto: 'Reglas del PGS' },
    { icono: 'description', texto: 'Formularios DAF-FOR' },
    { icono: 'medical_information', texto: 'Ficha oficial AGSCH' },
    { icono: 'lock', texto: 'Datos de la niñez protegidos' },
  ];

  protected readonly proteccion: Tarjeta[] = [
    {
      icono: 'lock',
      titulo: 'Fichas protegidas',
      texto: 'La información de salud se guarda protegida y nadie ajeno puede leerla.',
    },
    {
      icono: 'visibility_lock',
      titulo: 'Cada quien ve lo suyo',
      texto: 'Cada cargo ve solo lo que le corresponde según el Reglamento.',
    },
    {
      icono: 'history',
      titulo: 'Todo queda registrado',
      texto: 'Sabes quién vio o cambió algo, y cuándo.',
    },
  ];

  protected readonly comparacion = [
    {
      tema: 'Ficha médica',
      antes: 'Una foto en un celular o un papel en una carpeta',
      tali: 'El formato oficial, protegido, con vigencia y revisión',
    },
    {
      tema: 'Autorizaciones y avisos',
      antes: 'Mensajes que se pierden en el grupo',
      tali: 'Avisos en el inicio, con acceso directo',
    },
    {
      tema: 'Salidas al distrito',
      antes: 'Se recuerdan a última hora',
      tali: 'Recordatorio 15 días antes (Art. 71)',
    },
    {
      tema: 'Material del grupo',
      antes: 'Nadie sabe quién tiene la carpa',
      tali: 'Préstamos con fecha de devolución y avisos',
    },
    {
      tema: 'Acceso a los datos',
      antes: 'Cualquiera con el enlace de la planilla',
      tali: 'Cada cargo ve solo lo suyo, y todo queda registrado',
    },
  ];

  protected readonly modulos: Tarjeta[] = [
    {
      ilustracion: 'unidades',
      titulo: 'Miembros',
      texto: 'Niñas, niños y jóvenes, unidades, familias y el equipo de dirigentes con sus cargos.',
    },
    {
      ilustracion: 'ficha-medica',
      titulo: 'Ficha médica',
      texto: 'El formato oficial, protegido y con aviso cuando vence.',
    },
    {
      ilustracion: 'inventario',
      titulo: 'Inventario',
      texto: 'Ítems, préstamos, reservas y el formulario oficial.',
    },
    {
      ilustracion: 'eventos',
      titulo: 'Eventos',
      texto: 'El calendario del grupo y de cada unidad, con el aviso de salidas del Art. 71.',
    },
    {
      ilustracion: 'finanzas',
      titulo: 'Finanzas',
      texto: 'Cuotas, ingresos, egresos y el libro de control mensual.',
      proximamente: true,
    },
    {
      icono: 'payments',
      titulo: 'Portal de familias',
      texto: 'Cuotas al día y aviso de transferencias desde el celular.',
      proximamente: true,
    },
  ];

  protected readonly pasos: Tarjeta[] = [
    {
      icono: 'support_agent',
      titulo: 'Te ayudamos a empezar',
      texto: 'Configuramos Talí con tu grupo y cargamos sus unidades y su equipo.',
    },
    {
      icono: 'shield_person',
      titulo: 'Los datos son de tu grupo',
      texto: 'Cada grupo tiene su propio espacio: nadie más ve ni usa su información.',
    },
    {
      icono: 'login',
      titulo: 'Cada persona con su cuenta',
      texto: 'El equipo de dirigentes, la tesorería y las familias acceden y ven solo lo suyo.',
    },
  ];

  protected readonly preguntas = [
    {
      pregunta: '¿Dónde queda la información de mi grupo?',
      respuesta:
        'En un espacio propio de tu grupo. Talí no la comparte ni la usa para nada más, y la información de salud se guarda protegida.',
    },
    {
      pregunta: '¿Sirve para cualquier grupo de la AGSCH?',
      respuesta:
        'Sí. Incluye las seis ramas con sus subgrupos y los cargos del Reglamento, y las reglas del PGS (cupos, edades y vigencias) se ajustan a tu grupo.',
    },
    {
      pregunta: '¿Funciona en el celular?',
      respuesta:
        'Sí. Está pensado primero para el celular: las familias llenan la ficha y revisan las actividades desde el teléfono, sin instalar nada.',
    },
    {
      pregunta: '¿Cuánto cuesta?',
      respuesta:
        'Estamos en una etapa piloto con grupos de la AGSCH. Escríbenos y conversamos cómo llevarlo a tu grupo.',
    },
    {
      pregunta: '¿Cómo pido una demo?',
      respuesta:
        'Con el botón "Solicitar demo" se abre un correo desde tu propia cuenta. Te mostramos Talí funcionando con datos de ejemplo.',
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
