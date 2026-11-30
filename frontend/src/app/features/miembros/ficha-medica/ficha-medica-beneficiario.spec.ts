import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FichaMedica } from '../miembros.models';
import { FichaMedicaBeneficiario } from './ficha-medica-beneficiario';

const VACIA: FichaMedica = {
  existe: false,
  prevision: null,
  grupoSanguineo: null,
  alergias: null,
  enfermedades: null,
  medicamentos: null,
  restriccionesAlimentarias: null,
  necesidadesEmocionales: null,
  actualizadaEl: null,
  actualizadaPor: null,
  desactualizada: false,
  formulario: null,
  encabezado: null,
  consentimientoEl: null,
  consentimientoPor: null,
  revisadaEl: null,
  revisadaPor: null,
  puedeEditar: true,
  esApoderado: false,
  puedeRevisar: true,
};

async function mostrar(ficha: FichaMedica) {
  TestBed.configureTestingModule({
    imports: [FichaMedicaBeneficiario],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(FichaMedicaBeneficiario);
  fixture.componentRef.setInput('beneficiarioId', 7);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/miembros/beneficiarios/7/ficha-medica').flush(ficha);
  await fixture.whenStable();
  return { pagina: fixture.nativeElement as HTMLElement, fixture, http };
}

const boton = (pagina: HTMLElement, texto: string) =>
  [...pagina.querySelectorAll('button')].find((b) => b.textContent?.includes(texto))!;

describe('FichaMedicaBeneficiario', () => {
  it('sin ficha, invita a completarla', async () => {
    const { pagina } = await mostrar(VACIA);

    expect(pagina.textContent).toContain('Aún no tiene ficha médica registrada');
    expect(pagina.textContent).toContain('Completar ficha');
  });

  it('con ficha, la muestra como la hoja oficial con sus respuestas y que falta revisarla', async () => {
    const { pagina } = await mostrar({
      ...VACIA,
      existe: true,
      actualizadaEl: '2026-11-27T05:54:00Z',
      actualizadaPor: 'Administración Demo',
      formulario: {
        tieneAlergias: 'si',
        alergias: 'Penicilina',
        grupoSanguineo: 'O+',
        enfermedades: ['asma'],
      },
    });

    expect(pagina.textContent).toContain('Antecedentes médicos');
    expect(pagina.textContent).toContain('Penicilina');
    expect(pagina.textContent).toContain('Asma');
    expect(pagina.textContent).toContain('Ficha Médica y de Necesidades Emocionales');
    expect(pagina.textContent).toContain('Imprimir / Guardar PDF');
    expect(pagina.textContent).toContain('Pendiente de revisión');
    expect(pagina.textContent).toContain('Marcar como revisada');
  });

  it('el apoderado solo guarda con su consentimiento y no envía los detalles de respuestas No', async () => {
    const { pagina, fixture, http } = await mostrar({
      ...VACIA,
      esApoderado: true,
      puedeRevisar: false,
    });
    boton(pagina, 'Completar ficha').click();
    fixture.detectChanges();
    const componente = fixture.componentInstance as unknown as {
      formulario: { patchValue: (v: object) => void };
    };
    componente.formulario.patchValue({
      tieneAlergias: 'no',
      alergias: 'quedó escrito',
      peso: ' 40 ',
    });
    await fixture.whenStable();
    expect(boton(pagina, 'Guardar ficha').disabled).toBe(true);

    (pagina.querySelector('mat-checkbox input') as HTMLInputElement).click();
    await fixture.whenStable();
    boton(pagina, 'Guardar ficha').click();

    const cuerpo = http.expectOne((r) => r.method === 'PUT').request.body;
    expect(cuerpo.consentimiento).toBe(true);
    expect(cuerpo.formulario).toEqual(
      expect.objectContaining({ tieneAlergias: 'no', peso: '40', enfermedades: [] }),
    );
    expect(cuerpo.formulario.alergias).toBeUndefined();
  });
});
