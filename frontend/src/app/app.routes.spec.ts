import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { Auth } from './core/auth/auth';

/** Rutas con una sesión simulada (abierta o cerrada). */
async function navegar(url: string, autenticado: boolean): Promise<string> {
  const sesion = signal(autenticado);
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      // El inicio pide su resumen al cargar; aquí no hay API.
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: Auth,
        useValue: {
          autenticado: computed(() => sesion()),
          usuario: computed(() => null),
          debeCambiarPassword: computed(() => false),
        },
      },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  return TestBed.inject(Router).url;
}

describe('Rutas públicas', () => {
  it('la raíz muestra la página pública sin pedir sesión', async () => {
    expect(await navegar('/', false)).toBe('/');
  });

  it('la ruta antigua del login lleva a /ingresar', async () => {
    expect(await navegar('/login', false)).toBe('/ingresar');
  });

  it('sin sesión, una ruta protegida lleva a /ingresar', async () => {
    expect(await navegar('/miembros', false)).toBe('/ingresar');
  });

  it('con sesión, /ingresar lleva al inicio', async () => {
    expect(await navegar('/ingresar', true)).toBe('/inicio');
  });
});
