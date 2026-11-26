import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import {
  AlertController, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle,
  IonToolbar, ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  airplane, cloudy, close, ellipsisHorizontalCircle, expand, locate, paw, planet, rainy, shareSocialOutline,
  sunny, thunderstorm, trash, water, timeOutline, calendarOutline, mapOutline,
} from 'ionicons/icons';
import { DatabaseService } from '../../core/services/database.service';
import { ExportService } from '../../core/services/export.service';
import { MediaService } from '../../core/services/media.service';
import { iconoCategoria, iconoCondicion } from '../../models/catalogos';
import { Observacion } from '../../models/observacion.model';
import { AudioPlayerComponent } from '../../shared/components/audio-player.component';
import { ImagenLocalComponent } from '../../shared/components/imagen-local.component';
import { MapaUbicacionComponent } from '../../shared/components/mapa-ubicacion.component';

@Component({
  selector: 'app-detalle',
  standalone: true,
  imports: [
    DatePipe, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonButton, IonContent, IonIcon,
    ImagenLocalComponent, AudioPlayerComponent, MapaUbicacionComponent,
  ],
  templateUrl: './detalle.page.html',
  styleUrl: './detalle.page.css',
})
export class DetallePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly db = inject(DatabaseService);
  private readonly media = inject(MediaService);
  private readonly exportar = inject(ExportService);
  private readonly alertas = inject(AlertController);
  private readonly toasts = inject(ToastController);

  protected readonly obs = signal<Observacion | null>(null);
  protected readonly noEncontrada = signal(false);
  protected readonly ampliada = signal(false);
  protected readonly iconoCategoria = iconoCategoria;
  protected readonly iconoCondicion = iconoCondicion;
  protected readonly urlAmpliada = signal<string | null>(null);

  protected readonly duracionTxt = computed(() => {
    const s = this.obs()?.duracion_seg;
    if (s == null) return null;
    if (s < 60) return `${s} s`;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return r ? `${m} min ${r} s` : `${m} min`;
  });

  constructor() {
    addIcons({
      locate, expand, close, trash, shareSocialOutline, timeOutline, calendarOutline, mapOutline, sunny,
      cloudy, water, rainy, thunderstorm, planet, paw, airplane, ellipsisHorizontalCircle,
    });
  }

  async ionViewWillEnter(): Promise<void> {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const o = await this.db.obtenerObservacion(id);
    this.obs.set(o);
    this.noEncontrada.set(!o);
    this.urlAmpliada.set(o?.foto_path ? await this.media.urlDe(o.foto_path) : null);
  }

  protected async compartir(): Promise<void> {
    const o = this.obs();
    if (!o) return;
    try {
      const r = await this.exportar.compartir(o);
      if (r === 'descargado') await this.aviso('Archivo JSON descargado', 'success');
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
      if (!msg.includes('cancel')) await this.aviso('No se pudo compartir la observación.', 'danger');
    }
  }

  protected async eliminar(): Promise<void> {
    const o = this.obs();
    if (!o) return;
    const alerta = await this.alertas.create({
      header: 'Eliminar observación',
      message: `Se eliminará «${o.titulo}» junto con su foto y audio. No se puede deshacer.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar', role: 'destructive',
          handler: () => { void this.confirmarEliminar(o); },
        },
      ],
    });
    await alerta.present();
  }

  private async confirmarEliminar(o: Observacion): Promise<void> {
    await this.media.eliminarArchivo(o.foto_path);
    await this.media.eliminarArchivo(o.audio_path);
    await this.db.eliminarObservacion(o.id);
    await this.router.navigateByUrl('/lista', { replaceUrl: true });
  }

  private async aviso(mensaje: string, color: 'success' | 'danger'): Promise<void> {
    const t = await this.toasts.create({ message: mensaje, duration: 2200, color, position: 'top' });
    await t.present();
  }
}
