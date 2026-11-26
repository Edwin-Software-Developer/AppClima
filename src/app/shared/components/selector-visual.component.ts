import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cloudy, rainy, sunny, water } from 'ionicons/icons';
import { OpcionCatalogo } from '../../models/catalogos';

/** Selector de iconos grandes (botones táctiles) para condiciones del cielo. */
@Component({
  selector: 'app-selector-visual',
  standalone: true,
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rejilla" role="radiogroup">
      @for (o of opciones(); track o.valor) {
        <button type="button" role="radio" class="opcion" [class.activa]="valor() === o.valor"
          [attr.aria-checked]="valor() === o.valor" (click)="valor.set(o.valor)">
          <ion-icon [name]="o.icono"></ion-icon>
          <span>{{ o.valor }}</span>
        </button>
      }
    </div>
  `,
  styles: `
    .rejilla { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .opcion { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 4px;
      min-height: 76px; border-radius: 14px; border: 2px solid var(--co-borde);
      background: var(--co-superficie-2); color: var(--co-texto-suave); font-size: .78rem; font-family: inherit; }
    .opcion ion-icon { font-size: 1.8rem; }
    .opcion.activa { border-color: var(--co-acento); color: var(--co-texto); background: var(--co-acento-fondo); }
  `,
})
export class SelectorVisualComponent {
  readonly opciones = input.required<OpcionCatalogo[]>();
  readonly valor = model<string>('');

  constructor() {
    addIcons({ sunny, cloudy, water, rainy });
  }
}
