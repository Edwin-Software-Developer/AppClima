import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  ActionSheetController, AlertController, IonButton, IonButtons, IonContent, IonHeader, IonIcon,
  IonSpinner, IonTitle, IonToolbar, ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  airplane, camera, checkmarkCircle, compassOutline, ellipsisHorizontalCircle, image, locate, mic,
  paw, planet, refresh, save, stop, thunderstorm, trash, alertCircle, time,
} from 'ionicons/icons';
import { Coordenadas, ErrorUbicacion, LocationService } from '../../core/services/location.service';
import { DatabaseService } from '../../core/services/database.service';
import { MediaService } from '../../core/services/media.service';
import { ALTURAS, CATEGORIAS, CONDICIONES_CIELO, DIRECCIONES } from '../../models/catalogos';
import { AudioPlayerComponent } from '../../shared/components/audio-player.component';
import { ImagenLocalComponent } from '../../shared/components/imagen-local.component';
import { SelectorVisualComponent } from '../../shared/components/selector-visual.component';

type EstadoGps = 'inactivo' | 'buscando' | 'ok' | 'error';

function ahoraLocal(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [
    FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonIcon, IonSpinner,
    SelectorVisualComponent, AudioPlayerComponent, ImagenLocalComponent,
  ],
  templateUrl: './registro.page.html',
  styleUrl: './registro.page.css',
})
export class RegistroPage implements OnDestroy {
  private readonly db = inject(DatabaseService);
  private readonly media = inject(MediaService);
  private readonly ubicacion = inject(LocationService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastController);
  private readonly alertas = inject(AlertController);
  private readonly sheets = inject(ActionSheetController);

  protected readonly categorias = CATEGORIAS;
  protected readonly condiciones = CONDICIONES_CIELO;
  protected readonly direcciones = DIRECCIONES;
  protected readonly alturas = ALTURAS;

  // Campos del formulario
  protected readonly titulo = signal('');
  protected readonly fecha = signal(ahoraLocal());
  protected readonly gps = signal<Coordenadas | null>(null);
  protected readonly estadoGps = signal<EstadoGps>('inactivo');
  protected readonly mensajeGps = signal('');
  protected readonly ubicacionTexto = signal('');
  protected readonly duracion = signal<number | null>(null);
  protected readonly unidad = signal<'seg' | 'min'>('min');
  protected readonly categoria = signal('Astronomía');
  protected readonly cielo = signal('Despejado');
  protected readonly descripcion = signal('');
  protected readonly direccion = signal('');
  protected readonly altura = signal('');
  protected readonly fotoPath = signal<string | null>(null);
  protected readonly audioPath = signal<string | null>(null);
  protected readonly audioDuracion = signal<number | null>(null);

  // Estado de interfaz
  protected readonly grabando = signal(false);
  protected readonly segGrabados = signal(0);
  protected readonly guardando = signal(false);
  protected readonly intentoGuardar = signal(false);
  private temporizador: ReturnType<typeof setInterval> | null = null;

  protected readonly errorTitulo = computed(() => this.intentoGuardar() && !this.titulo().trim());
  protected readonly errorDescripcion = computed(() => this.intentoGuardar() && !this.descripcion().trim());
  protected readonly errorUbicacion = computed(
    () => this.intentoGuardar() && !this.gps() && !this.ubicacionTexto().trim(),
  );
  protected readonly errorFecha = computed(() => this.intentoGuardar() && Number.isNaN(new Date(this.fecha()).getTime()));

  constructor() {
    addIcons({
      locate, camera, image, mic, stop, trash, save, refresh, checkmarkCircle, alertCircle, time,
      compassOutline, thunderstorm, planet, paw, airplane, ellipsisHorizontalCircle,
    });
  }

  // ---------- GPS ----------

  protected async capturarGps(): Promise<void> {
    this.estadoGps.set('buscando');
    this.mensajeGps.set('Buscando señal GPS…');
    try {
      const c = await this.ubicacion.obtenerActual();
      this.gps.set(c);
      this.estadoGps.set('ok');
      this.mensajeGps.set(
        `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}` + (c.precision ? ` (±${Math.round(c.precision)} m)` : ''),
      );
    } catch (e) {
      this.gps.set(null);
      this.estadoGps.set('error');
      this.mensajeGps.set(e instanceof ErrorUbicacion ? e.message : 'No se pudo obtener la ubicación.');
    }
  }

  protected quitarGps(): void {
    this.gps.set(null);
    this.estadoGps.set('inactivo');
    this.mensajeGps.set('');
  }

  // ---------- Foto ----------

  protected async elegirFoto(): Promise<void> {
    const sheet = await this.sheets.create({
      header: 'Foto de la observación',
      buttons: [
        { text: 'Tomar foto', icon: 'camera', handler: () => { void this.capturarFoto('camara'); } },
        { text: 'Elegir de la galería', icon: 'image', handler: () => { void this.capturarFoto('galeria'); } },
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async capturarFoto(origen: 'camara' | 'galeria'): Promise<void> {
    try {
      const path = await this.media.tomarFoto(origen);
      if (!path) return;
      await this.media.eliminarArchivo(this.fotoPath());
      this.fotoPath.set(path);
    } catch (e) {
      await this.aviso('No se pudo obtener la foto. Revisa los permisos de cámara.', 'danger');
    }
  }

  protected async quitarFoto(): Promise<void> {
    await this.media.eliminarArchivo(this.fotoPath());
    this.fotoPath.set(null);
  }

  // ---------- Audio ----------

  protected async alternarGrabacion(): Promise<void> {
    if (this.grabando()) {
      await this.detenerGrabacion();
      return;
    }
    try {
      if (!(await this.media.puedeGrabar())) {
        await this.aviso('Este dispositivo no puede grabar audio.', 'danger');
        return;
      }
      await this.quitarAudio();
      await this.media.iniciarGrabacion();
      this.grabando.set(true);
      this.segGrabados.set(0);
      this.temporizador = setInterval(() => this.segGrabados.update((s) => s + 1), 1000);
    } catch (e) {
      await this.aviso('No se pudo iniciar la grabación. Revisa el permiso del micrófono.', 'danger');
    }
  }

  private async detenerGrabacion(): Promise<void> {
    this.limpiarTemporizador();
    this.grabando.set(false);
    try {
      const r = await this.media.detenerGrabacion();
      this.audioPath.set(r.path);
      this.audioDuracion.set(r.duracionSeg || this.segGrabados());
    } catch {
      await this.aviso('La grabación no se pudo guardar.', 'danger');
    }
  }

  protected async quitarAudio(): Promise<void> {
    await this.media.eliminarArchivo(this.audioPath());
    this.audioPath.set(null);
    this.audioDuracion.set(null);
  }

  // ---------- Guardar ----------

  protected async guardar(): Promise<void> {
    this.intentoGuardar.set(true);
    if (this.errorTitulo() || this.errorDescripcion() || this.errorUbicacion() || this.errorFecha()) {
      await this.aviso('Completa los campos marcados en rojo.', 'danger');
      return;
    }
    if (this.grabando()) await this.detenerGrabacion();

    this.guardando.set(true);
    try {
      const extras: string[] = [];
      if (this.direccion()) extras.push(`Dirección: ${this.direccion()}`);
      if (this.altura()) extras.push(`Altura: ${this.altura()}`);
      const descripcion = this.descripcion().trim() + (extras.length ? `\n\n${extras.join(' · ')}` : '');

      const dur = this.duracion();
      const duracionSeg = dur !== null && dur > 0 ? Math.round(this.unidad() === 'min' ? dur * 60 : dur) : null;
      const g = this.gps();

      const id = await this.db.insertarObservacion({
        titulo: this.titulo().trim(),
        fecha_hora: new Date(this.fecha()).toISOString(),
        lat: g?.lat ?? null,
        lng: g?.lng ?? null,
        ubicacion_texto: this.ubicacionTexto().trim() || null,
        duracion_seg: duracionSeg,
        categoria: this.categoria(),
        condiciones_cielo: this.cielo(),
        descripcion,
        foto_path: this.fotoPath(),
        audio_path: this.audioPath(),
      });
      // Los archivos ya pertenecen al registro: se reinicia el formulario SIN borrarlos.
      this.reiniciar();
      await this.aviso('Observación guardada', 'success');
      await this.router.navigate(['/detalle', id]);
    } catch {
      await this.aviso('No se pudo guardar la observación.', 'danger');
    } finally {
      this.guardando.set(false);
    }
  }

  /** Descarta el borrador, eliminando también los archivos aún no guardados. */
  protected async descartar(): Promise<void> {
    const alerta = await this.alertas.create({
      header: '¿Descartar borrador?',
      message: 'Se perderán los datos, la foto y el audio de este formulario.',
      buttons: [
        { text: 'Seguir editando', role: 'cancel' },
        {
          text: 'Descartar', role: 'destructive',
          handler: () => { void this.descartarBorrador(); },
        },
      ],
    });
    await alerta.present();
  }

  private async descartarBorrador(): Promise<void> {
    if (this.grabando()) await this.media.cancelarGrabacion();
    await this.media.eliminarArchivo(this.fotoPath());
    await this.media.eliminarArchivo(this.audioPath());
    this.reiniciar();
  }

  private reiniciar(): void {
    this.limpiarTemporizador();
    this.grabando.set(false);
    this.titulo.set('');
    this.fecha.set(ahoraLocal());
    this.gps.set(null);
    this.estadoGps.set('inactivo');
    this.mensajeGps.set('');
    this.ubicacionTexto.set('');
    this.duracion.set(null);
    this.unidad.set('min');
    this.categoria.set('Astronomía');
    this.cielo.set('Despejado');
    this.descripcion.set('');
    this.direccion.set('');
    this.altura.set('');
    this.fotoPath.set(null);
    this.audioPath.set(null);
    this.audioDuracion.set(null);
    this.intentoGuardar.set(false);
  }

  protected formatoTiempo(s: number): string {
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  protected ahora(): void {
    this.fecha.set(ahoraLocal());
  }

  private async aviso(mensaje: string, color: 'success' | 'danger'): Promise<void> {
    const t = await this.toasts.create({ message: mensaje, duration: 2200, color, position: 'top' });
    await t.present();
  }

  private limpiarTemporizador(): void {
    if (this.temporizador) clearInterval(this.temporizador);
    this.temporizador = null;
  }

  ngOnDestroy(): void {
    this.limpiarTemporizador();
  }
}
