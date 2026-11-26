import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { VoiceRecorder } from 'capacitor-voice-recorder';

const RAIZ = 'cielo_obs';
const DIR_FOTOS = `${RAIZ}/fotos`;
const DIR_AUDIOS = `${RAIZ}/audios`;
const DIR_PERFIL = `${RAIZ}/perfil`;

export interface AudioGrabado {
  path: string;
  duracionSeg: number;
}

export interface UsoAlmacenamiento {
  fotos: number;
  audios: number;
  bytes: number;
}

const MIME_POR_EXT: Record<string, string> = {
  aac: 'audio/aac',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};

/** Fotos y notas de voz: se guardan en Filesystem; en SQLite solo queda la ruta relativa. */
@Injectable({ providedIn: 'root' })
export class MediaService {
  private readonly cacheUrls = new Map<string, string>();

  // ---------- Fotos ----------

  /** Abre cámara o galería. Devuelve la ruta relativa guardada, o null si el usuario cancela. */
  async tomarFoto(origen: 'camara' | 'galeria', destino: 'observacion' | 'perfil' = 'observacion'): Promise<string | null> {
    try {
      const foto = await Camera.getPhoto({
        quality: 75,
        width: 1600,
        allowEditing: false,
        correctOrientation: true,
        resultType: CameraResultType.Base64,
        source: origen === 'camara' ? CameraSource.Camera : CameraSource.Photos,
      });
      if (!foto.base64String) return null;
      const ext = (foto.format || 'jpeg').replace('jpeg', 'jpg');
      const dir = destino === 'perfil' ? DIR_PERFIL : DIR_FOTOS;
      const path = `${dir}/foto_${Date.now()}.${ext}`;
      await Filesystem.writeFile({ path, data: foto.base64String, directory: Directory.Data, recursive: true });
      return path;
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
      if (msg.includes('cancel') || msg.includes('no image picked') || msg.includes('user')) return null;
      throw e;
    }
  }

  // ---------- Audio ----------

  async puedeGrabar(): Promise<boolean> {
    try {
      return (await VoiceRecorder.canDeviceVoiceRecord()).value;
    } catch {
      return false;
    }
  }

  async iniciarGrabacion(): Promise<void> {
    let permiso = (await VoiceRecorder.hasAudioRecordingPermission()).value;
    if (!permiso) permiso = (await VoiceRecorder.requestAudioRecordingPermission()).value;
    if (!permiso) throw new Error('Permiso de micrófono denegado.');
    await VoiceRecorder.startRecording();
  }

  async detenerGrabacion(): Promise<AudioGrabado> {
    const { value } = await VoiceRecorder.stopRecording();
    if (!value?.recordDataBase64) throw new Error('La grabación quedó vacía.');
    const mime = value.mimeType || 'audio/aac';
    const ext = mime.includes('webm') ? 'webm' : mime.includes('ogg') ? 'ogg' : mime.includes('mp4') ? 'm4a' : 'aac';
    const path = `${DIR_AUDIOS}/nota_${Date.now()}.${ext}`;
    await Filesystem.writeFile({ path, data: value.recordDataBase64, directory: Directory.Data, recursive: true });
    return { path, duracionSeg: Math.round((value.msDuration ?? 0) / 1000) };
  }

  async cancelarGrabacion(): Promise<void> {
    try {
      await VoiceRecorder.stopRecording();
    } catch {
      /* no había grabación activa */
    }
  }

  // ---------- Acceso a archivos ----------

  /** URL utilizable en <img>/<audio> para un archivo guardado localmente. */
  async urlDe(path: string | null | undefined): Promise<string | null> {
    if (!path) return null;
    const cacheada = this.cacheUrls.get(path);
    if (cacheada) return cacheada;
    try {
      let url: string;
      if (Capacitor.isNativePlatform()) {
        const { uri } = await Filesystem.getUri({ path, directory: Directory.Data });
        url = Capacitor.convertFileSrc(uri);
      } else {
        const { data } = await Filesystem.readFile({ path, directory: Directory.Data });
        const ext = path.split('.').pop()?.toLowerCase() ?? '';
        const tipo = MIME_POR_EXT[ext] ?? 'application/octet-stream';
        const blob = typeof data === 'string' ? this.base64ABlob(data, tipo) : data;
        url = URL.createObjectURL(blob);
      }
      this.cacheUrls.set(path, url);
      return url;
    } catch {
      return null; // archivo no encontrado: la UI mostrará un marcador
    }
  }

  async leerBase64(path: string): Promise<string | null> {
    try {
      const { data } = await Filesystem.readFile({ path, directory: Directory.Data });
      if (typeof data === 'string') return data;
      return await new Promise<string>((ok, fail) => {
        const r = new FileReader();
        r.onload = () => ok(String(r.result).split(',')[1] ?? '');
        r.onerror = () => fail(r.error);
        r.readAsDataURL(data);
      });
    } catch {
      return null;
    }
  }

  async eliminarArchivo(path: string | null | undefined): Promise<void> {
    if (!path) return;
    try {
      await Filesystem.deleteFile({ path, directory: Directory.Data });
    } catch {
      /* ya no existe */
    }
    const url = this.cacheUrls.get(path);
    if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
    this.cacheUrls.delete(path);
  }

  /** Elimina físicamente todo el árbol de medios de la app (fotos, audios, perfil). */
  async eliminarTodosLosArchivos(rutasConocidas: string[]): Promise<void> {
    for (const r of rutasConocidas) await this.eliminarArchivo(r);
    try {
      await Filesystem.rmdir({ path: RAIZ, directory: Directory.Data, recursive: true });
    } catch {
      /* la carpeta no existía */
    }
    // Copias temporales de exportación en caché
    try {
      await Filesystem.rmdir({ path: 'export', directory: Directory.Cache, recursive: true });
    } catch {
      /* nada que limpiar */
    }
    for (const url of this.cacheUrls.values()) if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    this.cacheUrls.clear();
  }

  async usoAlmacenamiento(): Promise<UsoAlmacenamiento> {
    const contar = async (dir: string) => {
      try {
        const { files } = await Filesystem.readdir({ path: dir, directory: Directory.Data });
        return { n: files.length, bytes: files.reduce((s, f) => s + (f.size ?? 0), 0) };
      } catch {
        return { n: 0, bytes: 0 };
      }
    };
    const [f, a, p] = await Promise.all([contar(DIR_FOTOS), contar(DIR_AUDIOS), contar(DIR_PERFIL)]);
    return { fotos: f.n + p.n, audios: a.n, bytes: f.bytes + a.bytes + p.bytes };
  }

  private base64ABlob(b64: string, tipo: string): Blob {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: tipo });
  }
}
