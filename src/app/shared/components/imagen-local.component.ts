import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { imageOutline } from 'ionicons/icons';
import { MediaService } from '../../core/services/media.service';

/** Muestra una imagen guardada en Filesystem a partir de su ruta relativa. */
@Component({
  selector: 'app-imagen-local',
  standalone: true,
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (url()) {
      <img [src]="url()" [alt]="alt()" loading="lazy" />
    } @else {
      <div class="vacio"><ion-icon name="image-outline"></ion-icon></div>
    }
  `,
  styles: `
    :host { display: block; width: 100%; height: 100%; }
    img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .vacio { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
      background: var(--co-superficie-2); color: var(--co-texto-suave); font-size: 1.6rem; }
  `,
})
export class ImagenLocalComponent {
  private readonly media = inject(MediaService);
  readonly path = input<string | null>(null);
  readonly alt = input('Imagen');
  protected readonly url = signal<string | null>(null);

  constructor() {
    addIcons({ imageOutline });
    effect(() => {
      const p = this.path();
      this.url.set(null);
      if (p) this.media.urlDe(p).then((u) => this.url.set(u));
    });
  }
}
