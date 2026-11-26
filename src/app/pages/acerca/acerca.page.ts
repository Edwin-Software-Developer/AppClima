import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ActionSheetController, AlertController, IonButton, IonButtons, IonContent, IonHeader, IonIcon,
  IonTitle, IonToolbar, ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { camera, checkmarkCircle, create, folderOpen, image, moon, nuclear, save, shieldCheckmark, star, sunny, trash, close } from 'ionicons/icons';
import { DatabaseService } from '../../core/services/database.service';
import { MediaService, UsoAlmacenamiento } from '../../core/services/media.service';
import { ThemeService } from '../../core/services/theme.service';
import { MATRICULA, Perfil } from '../../models/perfil.model';
import { ImagenLocalComponent } from '../../shared/components/imagen-local.component';

@Component({
  selector: 'app-acerca',
  standalone: true,
  imports: [FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonIcon, ImagenLocalComponent],
  templateUrl: './acerca.page.html',
  styleUrl: './acerca.page.css',
})
export class AcercaPage {
  private readonly db = inject(DatabaseService);
  private readonly media = inject(MediaService);
  private readonly alertas = inject(AlertController);
  private readonly sheets = inject(ActionSheetController);
  private readonly toasts = inject(ToastController);
  protected readonly tema = inject(ThemeService);

  protected readonly matricula = MATRICULA;
  protected readonly perfil = signal<Perfil | null>(null);
  protected readonly editando = signal(false);
  protected readonly nombre = signal('');
  protected readonly apellido = signal('');
  protected readonly frase = signal('');
  protected readonly fotoPath = signal<string | null>(null);
  protected readonly nuevaFoto = signal<string | null>(null); // foto elegida durante la edición, aún sin guardar
  protected readonly intento = signal(false);

  protected readonly totalObs = signal(0);
  protected readonly uso = signal<UsoAlmacenamiento>({ fotos: 0, audios: 0, bytes: 0 });
  protected readonly equipoLimpio = signal(false);
  protected readonly borrando = signal(false);

  constructor() {
    addIcons({ camera, image, create, save, trash, nuclear, shieldCheckmark, checkmarkCircle, star, moon, sunny, folderOpen, close });
  }

  ionViewWillEnter(): void {
    void this.cargar();
  }

  private async cargar(): Promise<void> {
    const p = await this.db.obtenerPerfil();
    this.perfil.set(p);
    this.totalObs.set(await this.db.contarObservaciones());
    this.uso.set(await this.media.usoAlmacenamiento());
  }

  // ---------- Perfil ----------

  protected editar(): void {
    const p = this.perfil()!;
    this.nombre.set(p.nombre);
    this.apellido.set(p.apellido);
    this.frase.set(p.frase);
    this.fotoPath.set(p.foto_path);
    this.nuevaFoto.set(null);
    this.intento.set(false);
    this.editando.set(true);
  }

  protected async cancelarEdicion(): Promise<void> {
    await this.media.eliminarArchivo(this.nuevaFoto());
    this.editando.set(false);
  }

  protected async elegirFoto(): Promise<void> {
    const sheet = await this.sheets.create({
      header: 'Foto del observador',
      buttons: [
        { text: 'Tomar foto', icon: 'camera', handler: () => { void this.capturar('camara'); } },
        { text: 'Elegir de la galería', icon: 'image', handler: () => { void this.capturar('galeria'); } },
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async capturar(origen: 'camara' | 'galeria'): Promise<void> {
    try {
      const path = await this.media.tomarFoto(origen, 'perfil');
      if (!path) return;
      await this.media.eliminarArchivo(this.nuevaFoto());
      this.nuevaFoto.set(path);
      this.fotoPath.set(path);
    } catch {
      await this.aviso('No se pudo obtener la foto. Revisa los permisos.', 'danger');
    }
  }

  protected async guardarPerfil(): Promise<void> {
    this.intento.set(true);
    if (!this.nombre().trim() || !this.apellido().trim() || !this.frase().trim()) return;
    const anterior = this.perfil()!;
    if (this.nuevaFoto() && anterior.foto_path && anterior.foto_path !== this.nuevaFoto()) {
      await this.media.eliminarArchivo(anterior.foto_path);
    }
    await this.db.guardarPerfil({
      nombre: this.nombre().trim(),
      apellido: this.apellido().trim(),
      matricula: MATRICULA,
      foto_path: this.fotoPath(),
      frase: this.frase().trim(),
    });
    this.editando.set(false);
    await this.cargar();
    await this.aviso('Perfil actualizado', 'success');
  }

  // ---------- Borrar todo (doble confirmación) ----------

  protected async borrarTodo(): Promise<void> {
    // Confirmación 1: explicación de la acción irreversible
    const a1 = await this.alertas.create({
      header: '⚠ Borrar todo',
      cssClass: 'alerta-peligro',
      message:
        'Se eliminarán TODAS las observaciones, fotos y notas de voz guardadas en este dispositivo. ' +
        'Esta acción es IRREVERSIBLE y no hay copia en la nube.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Continuar', role: 'destructive', handler: () => { void this.confirmacionFinal(); } },
      ],
    });
    await a1.present();
  }

  private async confirmacionFinal(): Promise<void> {
    // Confirmación 2: el usuario debe escribir BORRAR y puede elegir limpiar también el perfil
    const a2 = await this.alertas.create({
      header: 'Confirmación final',
      cssClass: 'alerta-peligro',
      message: 'Escribe BORRAR para confirmar la limpieza total del equipo.',
      inputs: [
        { name: 'texto', type: 'text', placeholder: 'BORRAR', attributes: { autocapitalize: 'characters' } },
        { name: 'perfil', type: 'checkbox', label: 'Restablecer también mi perfil', value: 'perfil', checked: false },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Borrar definitivamente', role: 'destructive',
          handler: (datos: { texto?: string; perfil?: string[] | string } | undefined) => {
            const texto = String(datos?.texto ?? '').trim().toUpperCase();
            if (texto !== 'BORRAR') {
              void this.aviso('Debes escribir BORRAR para confirmar.', 'danger');
              return false; // mantiene la alerta abierta
            }
            const resetPerfil = Array.isArray(datos?.perfil) ? datos!.perfil.length > 0 : !!datos?.perfil;
            void this.ejecutarLimpieza(resetPerfil);
            return true;
          },
        },
      ],
    });
    await a2.present();
  }

  private async ejecutarLimpieza(resetPerfil: boolean): Promise<void> {
    this.borrando.set(true);
    try {
      const rutas = await this.db.rutasArchivos();
      await this.media.eliminarTodosLosArchivos(rutas); // 1) archivos físicos
      await this.db.borrarTodo(resetPerfil); // 2) registros (y perfil si se pidió)
      await this.cargar();
      this.editando.set(false);
      this.equipoLimpio.set(true);
      const ok = await this.alertas.create({
        header: '✔ Equipo limpio',
        message: 'Se eliminaron todas las observaciones, fotos y notas de voz de este dispositivo.',
        buttons: ['Entendido'],
      });
      await ok.present();
    } catch {
      await this.aviso('No se pudo completar la limpieza. Inténtalo de nuevo.', 'danger');
    } finally {
      this.borrando.set(false);
    }
  }

  protected formatoBytes(b: number): string {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / 1024 / 1024).toFixed(1)} MB`;
  }

  private async aviso(mensaje: string, color: 'success' | 'danger'): Promise<void> {
    const t = await this.toasts.create({ message: mensaje, duration: 2200, color, position: 'top' });
    await t.present();
  }
}
