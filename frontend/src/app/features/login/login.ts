import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth/auth';
import { FondoLogin } from './fondo-login/fondo-login';

@Component({
  selector: 'app-login',
  imports: [
    RouterLink,
    FondoLogin,
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  protected readonly cargando = signal(false);
  protected readonly verPassword = signal(false);

  protected readonly formulario = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected ingresar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.cargando.set(true);
    const { email, password } = this.formulario.getRawValue();

    // Los errores (credenciales incorrectas, cuenta bloqueada, sin conexión) los muestra
    // el interceptor con el snackbar común; aquí solo se detiene el indicador de carga.
    this.auth.login(email, password).subscribe({
      next: () => this.router.navigate(['/inicio']),
      error: () => this.cargando.set(false),
    });
  }
}
