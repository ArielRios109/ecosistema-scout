import { SolicitudFichaMedica } from '../miembros.models';

/** Campos cortos de la ficha que se piden en la inscripción; el formato completo se llena después. */
export const CAMPOS_FICHA: {
  clave: keyof SolicitudFichaMedica;
  etiqueta: string;
  icono: string;
  ayuda: string;
}[] = [
  {
    clave: 'alergias',
    etiqueta: 'Alergias',
    icono: 'coronavirus',
    ayuda: 'Medicamentos, alimentos, picaduras…',
  },
  {
    clave: 'enfermedades',
    etiqueta: 'Enfermedades o condiciones',
    icono: 'medical_information',
    ayuda: 'Asma, diabetes, epilepsia…',
  },
  {
    clave: 'medicamentos',
    etiqueta: 'Medicamentos',
    icono: 'medication',
    ayuda: 'Nombre, dosis y horario.',
  },
  {
    clave: 'restriccionesAlimentarias',
    etiqueta: 'Restricciones alimentarias',
    icono: 'no_food',
    ayuda: 'Celíaco, vegetariano…',
  },
  {
    clave: 'necesidadesEmocionales',
    etiqueta: 'Necesidades emocionales',
    icono: 'psychology',
    ayuda: 'Lo que el equipo de dirigentes debe saber para acompañarlo.',
  },
];

export interface Opcion {
  valor: string;
  etiqueta: string;
}

/**
 * Campo del formulario. Una pregunta Sí/No puede traer un detalle que se pide solo si la respuesta es Sí
 * ("Especifique"); en enfermedades, el detalle se pide al marcar "Otra".
 */
export interface CampoFicha {
  clave: string;
  etiqueta: string;
  tipo: 'sino' | 'texto' | 'area' | 'opciones' | 'enfermedades';
  opciones?: Opcion[];
  ayuda?: string;
  detalle?: CampoFicha[];
}

export interface BloqueFicha {
  titulo: string;
  icono: string;
  campos: CampoFicha[];
}

export const RESPUESTAS_SI_NO: Opcion[] = [
  { valor: 'si', etiqueta: 'Sí' },
  { valor: 'no', etiqueta: 'No' },
  { valor: 's/i', etiqueta: 'S/I' },
  { valor: 'n/a', etiqueta: 'N/A' },
];

/** Texto completo de cada respuesta, para la vista de lectura. */
export const TEXTO_RESPUESTA: Record<string, string> = {
  si: 'Sí',
  no: 'No',
  's/i': 'Sin información',
  'n/a': 'No aplica',
};

export const ENFERMEDADES_CRONICAS: Opcion[] = [
  { valor: 'diabetes', etiqueta: 'Diabetes mellitus' },
  { valor: 'asma', etiqueta: 'Asma' },
  { valor: 'alteraciones-sanguineas', etiqueta: 'Alteraciones sanguíneas' },
  { valor: 'hipertension', etiqueta: 'Hipertensión arterial' },
  { valor: 'tuberculosis', etiqueta: 'Tuberculosis' },
  { valor: 'autoinmune', etiqueta: 'Enfermedad autoinmune' },
  { valor: 'cardiaca', etiqueta: 'Patología cardiaca' },
  { valor: 'epilepsia', etiqueta: 'Epilepsia' },
  { valor: 'tiroides', etiqueta: 'Hipo/Hipertiroidismo' },
  { valor: 'dolor-cabeza', etiqueta: 'Dolor de cabeza' },
  { valor: 'renal', etiqueta: 'Enfermedad renal' },
  { valor: 'otra', etiqueta: 'Otra' },
];

const GRUPOS: Opcion[] = [
  ...['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => ({ valor: g, etiqueta: g })),
  { valor: 'S/I', etiqueta: 'Sin información' },
];

const sino = (clave: string, etiqueta: string, detalle?: CampoFicha[]): CampoFicha => ({
  clave,
  etiqueta,
  tipo: 'sino',
  detalle,
});
const texto = (clave: string, etiqueta: string, ayuda?: string): CampoFicha => ({
  clave,
  etiqueta,
  tipo: 'texto',
  ayuda,
});
const area = (clave: string, etiqueta: string, ayuda?: string): CampoFicha => ({
  clave,
  etiqueta,
  tipo: 'area',
  ayuda,
});

/**
 * Bloques del formato oficial de la AGSCH. Los bloques 2 y 3 (datos del grupo y contactos de emergencia) no se
 * piden: se muestran desde Miembros, igual que el nombre, el RUN y la fecha de nacimiento.
 */
export const BLOQUES_FICHA: BloqueFicha[] = [
  {
    titulo: 'Datos personales',
    icono: 'badge',
    campos: [
      texto('nacionalidad', 'Nacionalidad'),
      texto('nombreSocial', 'Nombre social', 'Si corresponde.'),
      texto('genero', 'Género'),
      texto('estatura', 'Estatura', 'En centímetros.'),
      texto('peso', 'Peso', 'En kilos.'),
    ],
  },
  {
    titulo: 'Datos previsionales',
    icono: 'health_and_safety',
    campos: [
      {
        clave: 'prevision',
        etiqueta: 'Previsión de salud',
        tipo: 'opciones',
        opciones: [
          { valor: 'fonasa', etiqueta: 'Fonasa' },
          { valor: 'isapre', etiqueta: 'Isapre' },
          { valor: 'otro', etiqueta: 'Otro' },
          { valor: 's/i', etiqueta: 'Sin información' },
        ],
      },
      texto('previsionDetalle', 'Isapre u otra previsión', 'Nombre de la institución.'),
      sino('seguroComplementario', '¿Tiene seguro complementario?', [
        texto('seguroInstitucion', 'Institución del seguro'),
      ]),
    ],
  },
  {
    titulo: 'Antecedentes médicos',
    icono: 'bloodtype',
    campos: [
      { clave: 'grupoSanguineo', etiqueta: 'Grupo sanguíneo', tipo: 'opciones', opciones: GRUPOS },
      sino('tieneAlergias', '¿Tiene alergias?', [
        area('alergias', 'Especifique', 'Medicamentos, alimentos, picaduras…'),
      ]),
      sino('tieneIntolerancias', '¿Tiene intolerancias alimentarias?', [
        area('intolerancias', 'Especifique', 'Lactosa, gluten…'),
      ]),
    ],
  },
  {
    titulo: 'Enfermedades crónicas o importantes',
    icono: 'medical_information',
    campos: [
      {
        clave: 'enfermedades',
        etiqueta: 'Marque las que tenga',
        tipo: 'enfermedades',
        opciones: ENFERMEDADES_CRONICAS,
        detalle: [texto('enfermedadOtra', '¿Cuál otra?')],
      },
      area(
        'enfermedadesDetalle',
        'Detalle de las enfermedades marcadas',
        'Tipo, tratamiento, cuidados.',
      ),
      area('medicamentos', 'Medicamentos de uso permanente', 'Nombre, dosis y horario.'),
    ],
  },
  {
    titulo: 'Salud mental',
    icono: 'psychology',
    campos: [
      sino('diagnosticoSaludMental', '¿Tiene algún diagnóstico de salud mental?', [
        area('saludMentalDetalle', 'Especifique'),
      ]),
      sino('tratamientoSaludMental', '¿Está en tratamiento?', [
        area('saludMentalMedicamentos', 'Medicamentos y dosis'),
        texto('profesionalTratante', 'Profesional tratante'),
      ]),
    ],
  },
  {
    titulo: 'Historial clínico',
    icono: 'local_hospital',
    campos: [
      sino('hospitalizaciones', '¿Ha estado hospitalizado o hospitalizada?', [
        texto('hospitalizacionMotivo', 'Motivo'),
        texto('hospitalizacionFecha', 'Fecha aproximada'),
      ]),
      sino('cirugias', '¿Ha tenido cirugías?', [
        texto('cirugiaDetalle', 'Cuál'),
        texto('cirugiaFecha', 'Fecha aproximada'),
      ]),
    ],
  },
  {
    titulo: 'Condiciones recientes',
    icono: 'sick',
    campos: [
      sino('malestaresRecientes', '¿Ha tenido malestares o enfermedades en el último mes?', [
        area('malestaresDetalle', 'Especifique'),
      ]),
      sino('tratamientoActual', '¿Está en algún tratamiento médico actualmente?', [
        texto('tratamientoInicio', 'Desde cuándo'),
        area('tratamientoMedicamentos', 'Medicamentos y dosis'),
      ]),
    ],
  },
  {
    titulo: 'Enfermedades infectocontagiosas y viajes',
    icono: 'flight',
    campos: [
      sino('expuestoInfecciosas', '¿Ha estado en contacto con enfermedades infectocontagiosas?', [
        area('infecciosasDetalle', 'Especifique'),
      ]),
      sino('viajoExtranjero', '¿Viajó al extranjero en los últimos 3 meses?', [
        texto('viajePais', 'País'),
        texto('viajeFecha', 'Fecha'),
        texto('viajeVacuna', 'Vacunas recibidas para el viaje'),
      ]),
    ],
  },
  {
    titulo: 'Vacunas',
    icono: 'vaccines',
    campos: [
      sino('vacunasAlDia', '¿Tiene las vacunas del calendario nacional al día?'),
      sino('otraVacuna', '¿Tiene otras vacunas?', [texto('otraVacunaDetalle', 'Cuáles')]),
    ],
  },
  {
    titulo: 'Antecedentes gineco-obstétricos',
    icono: 'female',
    campos: [
      sino('aplicaGineco', '¿Corresponde completar este bloque?', [
        sino('menstruacion', '¿Menstrúa?', [
          {
            clave: 'ciclos',
            etiqueta: 'Ciclos',
            tipo: 'opciones',
            opciones: [
              { valor: 'regulares', etiqueta: 'Regulares' },
              { valor: 'irregulares', etiqueta: 'Irregulares' },
              { valor: 's/i', etiqueta: 'Sin información' },
            ],
          },
          sino('dismenorrea', '¿Tiene dolor menstrual (dismenorrea)?', [
            texto('medicamentoColicos', 'Medicamento que usa para los cólicos'),
          ]),
        ]),
        texto('anticonceptivo', 'Método anticonceptivo', 'Si corresponde.'),
        sino('embarazo', '¿Está embarazada?', [
          texto('semanasEmbarazo', 'Semanas de embarazo'),
          texto('ultimoControlEmbarazo', 'Fecha del último control'),
        ]),
      ]),
    ],
  },
  {
    titulo: 'Salud dental',
    icono: 'dentistry',
    campos: [
      texto('ultimoControlDental', 'Fecha del último control dental'),
      sino('tratamientoDental', '¿Está en algún tratamiento dental?', [
        texto('tratamientoDentalDetalle', 'Especifique', 'Ortodoncia, frenillos…'),
      ]),
    ],
  },
  {
    titulo: 'Necesidades y restricciones especiales',
    icono: 'accessibility_new',
    campos: [
      area(
        'necesidadesEspeciales',
        'Necesidades o restricciones',
        'Médicas, alimentarias, neurodivergencias, religiosas, ayudas técnicas…',
      ),
    ],
  },
  {
    titulo: 'Regulación emocional',
    icono: 'self_improvement',
    campos: [
      sino(
        'diagnosticoCaracteristicas',
        '1. ¿Tiene algún diagnóstico o característica a considerar?',
        [area('diagnosticoCaracteristicasDetalle', 'Especifique', 'TEA, TDAH, ansiedad, otros.')],
      ),
      area('intereses', '2. ¿Qué le gusta o le interesa?', 'Sirve para acompañarlo y motivarlo.'),
      area('situacionesEstres', '3. ¿Qué situaciones le generan estrés o desregulación?'),
      area('apoyoComunicacion', '4. ¿Necesita apoyo para comunicarse? ¿Cuál?'),
      area('dificultadesSensoriales', '5. ¿Tiene sensibilidad a ruidos, luces, texturas u olores?'),
      area('ayudaOrganizacion', '6. ¿Necesita ayuda para organizarse o anticipar rutinas?'),
      area('estrategias', 'Estrategias que le ayudan a regularse'),
      area('otrasNecesidades', 'Otras necesidades'),
      area('observaciones', 'Observaciones'),
    ],
  },
];

/** Todos los campos, con sus detalles, en el orden del formato. */
export function todosLosCampos(
  campos: CampoFicha[] = BLOQUES_FICHA.flatMap((b) => b.campos),
): CampoFicha[] {
  return campos.flatMap((c) => [c, ...todosLosCampos(c.detalle ?? [])]);
}

/** El detalle se pide si la pregunta se respondió Sí (o si se marcó "Otra" en enfermedades). */
export function muestraDetalle(campo: CampoFicha, valor: unknown): boolean {
  return campo.tipo === 'enfermedades'
    ? Array.isArray(valor) && valor.includes('otra')
    : valor === 'si';
}
