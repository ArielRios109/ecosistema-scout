import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth, UsuarioActual } from '../../core/auth/auth';
import { Shell } from './shell';

/** Muestra el shell con un usuario de prueba y devuelve los textos del menú lateral. */
async function menuPara(roles: string[]): Promise<string[]> {
  const usuario = signal<UsuarioActual>({
    id: 1,
    nombre: 'Prueba',
    email: 'prueba@demo.cl',
    roles,
    debeCambiarPassword: false,
  });
  const authFalso = {
    usuario: computed(() => usuario()),
    autenticado: computed(() => true),
    debeCambiarPassword: computed(() => false),
    logout: () => undefined,
  };

  await TestBed.configureTestingModule({
    imports: [Shell],
    providers: [provideRouter([]), { provide: Auth, useValue: authFalso }],
  }).compileComponents();

  const fixture = TestBed.createComponent(Shell);
  await fixture.whenStable();
  const enlaces = (fixture.nativeElement as HTMLElement).querySelectorAll(
    'mat-nav-list a [matListItemTitle]',
  );
  return Array.from(enlaces).map((e) => e.textContent?.trim() ?? '');
}

describe('Shell: menú según el rol', () => {
  it('el administrador ve todos los módulos, Usuarios y Configuración', async () => {
    expect(await menuPara(['administrador'])).toEqual([
      'Inicio',
      'Miembros',
      'Inventario',
      'Eventos',
      'Finanzas',
      'Portal de pagos',
      'Usuarios',
      'Configuración',
    ]);
  });

  it('el apoderado solo ve Inicio, Eventos y el Portal de pagos', async () => {
    expect(await menuPara(['apoderado'])).toEqual(['Inicio', 'Eventos', 'Portal de pagos']);
  });

  it('el revisor ve Inventario, Eventos y Finanzas', async () => {
    expect(await menuPara(['revisor'])).toEqual(['Inicio', 'Inventario', 'Eventos', 'Finanzas']);
  });
});
