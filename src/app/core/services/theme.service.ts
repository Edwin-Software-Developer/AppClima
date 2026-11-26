import { Injectable, signal } from '@angular/core';

const CLAVE = 'cielo_obs_tema';

/** Tema oscuro astronómico por defecto; modo día opcional. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly modoDia = signal(false);

  init(): void {
    let guardado: string | null = null;
    try {
      guardado = localStorage.getItem(CLAVE);
    } catch {
      /* sin almacenamiento disponible */
    }
    this.aplicar(guardado === 'dia');
  }

  alternar(): void {
    this.aplicar(!this.modoDia());
  }

  private aplicar(dia: boolean): void {
    this.modoDia.set(dia);
    document.body.classList.toggle('tema-dia', dia);
    try {
      localStorage.setItem(CLAVE, dia ? 'dia' : 'noche');
    } catch {
      /* ignorar */
    }
  }
}
