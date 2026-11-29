import { TestBed } from '@angular/core/testing';
import { Avatar } from './avatar';

function mostrar(nombre: string, tamano?: number) {
  const fixture = TestBed.createComponent(Avatar);
  fixture.componentRef.setInput('nombre', nombre);
  if (tamano) fixture.componentRef.setInput('tamano', tamano);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('Avatar', () => {
  it('muestra dos iniciales sin contar los conectores y se anuncia con el nombre', () => {
    const avatar = mostrar('maría de la Luz Pérez', 32);

    expect(avatar.textContent?.trim()).toBe('ML');
    expect(avatar.getAttribute('role')).toBe('img');
    expect(avatar.getAttribute('aria-label')).toBe('maría de la Luz Pérez');
    expect(avatar.style.width).toBe('32px');
  });

  it('usa siempre el mismo color del tema para la misma persona', () => {
    const uno = mostrar('Ana Soto').style.backgroundColor;
    const otro = mostrar('Ana Soto').style.backgroundColor;

    expect(uno).toContain('var(--mat-sys-');
    expect(otro).toBe(uno);
  });
});
