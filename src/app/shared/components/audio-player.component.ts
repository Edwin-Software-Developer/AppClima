import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, effect, inject, input, signal, viewChild } from '@angular/core';
import { IonIcon, IonRange } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { pause, play } from 'ionicons/icons';
import { MediaService } from '../../core/services/media.service';

/** Reproductor de nota de voz leyendo desde el Filesystem local (play/pausa, progreso y duración). */
@Component({
  selector: 'app-audio-player',
  standalone: true,
  imports: [IonIcon, IonRange],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="reproductor">
      <button type="button" class="play" (click)="alternar()" [disabled]="!url()" aria-label="Reproducir o pausar">
        <ion-icon [name]="sonando() ? 'pause' : 'play'"></ion-icon>
      </button>
      <div class="centro">
        <ion-range [min]="0" [max]="total() || 1" [step]="0.1" [value]="actual()" [disabled]="!url()"
          (ionInput)="buscar($any($event).detail.value)" aria-label="Progreso"></ion-range>
        <div class="tiempos"><span>{{ fmt(actual()) }}</span><span>{{ fmt(total()) }}</span></div>
      </div>
    </div>
    @if (!url() && path()) { <p class="aviso">No se encontró el archivo de audio.</p> }
    <audio #el preload="metadata"></audio>
  `,
  styles: `
    .reproductor { display: flex; align-items: center; gap: 12px; padding: 8px 12px;
      background: var(--co-superficie-2); border-radius: 16px; border: 1px solid var(--co-borde); }
    .play { width: 56px; height: 56px; border-radius: 50%; border: none; background: var(--co-acento);
      color: var(--co-sobre-acento); font-size: 1.7rem; display: flex; align-items: center; justify-content: center; flex: none; }
    .play:disabled { opacity: .4; }
    .centro { flex: 1; min-width: 0; }
    .tiempos { display: flex; justify-content: space-between; font-size: .75rem; color: var(--co-texto-suave); }
    .aviso { color: var(--co-peligro); font-size: .85rem; margin: 6px 0 0; }
  `,
})
export class AudioPlayerComponent implements OnDestroy {
  private readonly media = inject(MediaService);
  readonly path = input<string | null>(null);
  /** Duración conocida (seg): algunos formatos (webm) no informan duración al cargar. */
  readonly duracionHint = input<number | null>(null);

  private readonly audioEl = viewChild.required<ElementRef<HTMLAudioElement>>('el');
  protected readonly url = signal<string | null>(null);
  protected readonly sonando = signal(false);
  protected readonly actual = signal(0);
  protected readonly total = signal(0);

  constructor() {
    addIcons({ play, pause });
    effect(() => {
      const p = this.path();
      const hint = this.duracionHint();
      this.detener();
      this.url.set(null);
      this.actual.set(0);
      this.total.set(hint ?? 0);
      if (p) {
        this.media.urlDe(p).then((u) => {
          this.url.set(u);
          const a = this.audioEl().nativeElement;
          if (u) {
            a.src = u;
            a.onloadedmetadata = () => {
              if (isFinite(a.duration) && a.duration > 0) this.total.set(a.duration);
            };
            a.ontimeupdate = () => {
              this.actual.set(a.currentTime);
              if (a.currentTime > this.total()) this.total.set(a.currentTime);
            };
            a.onended = () => {
              this.sonando.set(false);
              this.actual.set(0);
            };
          }
        });
      }
    });
  }

  protected alternar(): void {
    const a = this.audioEl().nativeElement;
    if (a.paused) {
      a.play().then(() => this.sonando.set(true)).catch(() => this.sonando.set(false));
    } else {
      a.pause();
      this.sonando.set(false);
    }
  }

  protected buscar(v: number): void {
    const a = this.audioEl().nativeElement;
    a.currentTime = Number(v);
    this.actual.set(Number(v));
  }

  protected fmt(s: number): string {
    const t = Math.max(0, Math.round(s));
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }

  private detener(): void {
    try {
      const a = this.audioEl?.().nativeElement;
      a?.pause();
      this.sonando.set(false);
    } catch {
      /* vista aún no creada */
    }
  }

  ngOnDestroy(): void {
    this.detener();
  }
}
