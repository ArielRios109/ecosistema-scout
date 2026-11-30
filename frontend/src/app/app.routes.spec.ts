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

  it('la ruta antigua /login lleva a /acceder', async () => {
    expect(await navegar('/login', false)).toBe('/acceder');
  });

  it('la ruta antigua /ingresar lleva a /acceder', async () => {
    expect(await navegar('/ingresar', false)).toBe('/acceder');
  });

  it('sin sesión, una ruta protegida lleva a /acceder', async () => {
    expect(await navegar('/miembros', false)).toBe('/acceder');
  });

  it('con sesión, /acceder lleva al inicio', async () => {
    expect(await navegar('/acceder', true)).toBe('/inicio');
  });
});
