import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Observacion } from '../../models/observacion.model';

/** Exporta una observación como JSON (+ foto adjunta) mediante el share nativo. Es opcional y no requiere internet. */
@Injectable({ providedIn: 'root' })
export class ExportService {

  async compartir(o: Observacion): Promise<'compartido' | 'descargado'> {
    const json = JSON.stringify(
      {
        app: 'cielo_obs_20240134',
        exportado_en: new Date().toISOString(),
        observacion: {
          ...o,
          foto_archivo: o.foto_path ? o.foto_path.split('/').pop() : null,
          audio_archivo: o.audio_path ? o.audio_path.split('/').pop() : null,
        },
      },
      null,
      2,
    );
    const nombre = `observacion_${o.id}.json`;

    if (!Capacitor.isNativePlatform()) {
      this.descargarWeb(nombre, json);
      return 'descargado';
    }

    const archivos: string[] = [];
    const jsonPath = `export/${nombre}`;
    await Filesystem.writeFile({
      path: jsonPath,
      data: json,
      encoding: Encoding.UTF8,
      directory: Directory.Cache,
      recursive: true,
    });
    archivos.push((await Filesystem.getUri({ path: jsonPath, directory: Directory.Cache })).uri);

    // Se copia la foto a caché para que el FileProvider de Share pueda exponerla.
    if (o.foto_path) {
      const destino = `export/${o.foto_path.split('/').pop()}`;
      try {
        await Filesystem.copy({
          from: o.foto_path,
          directory: Directory.Data,
          to: destino,
          toDirectory: Directory.Cache,
        });
        archivos.push((await Filesystem.getUri({ path: destino, directory: Directory.Cache })).uri);
      } catch {
        /* la foto ya no está: se comparte solo el JSON */
      }
    }

    await Share.share({
      title: `Observación: ${o.titulo}`,
      text: `${o.titulo} — ${o.categoria}`,
      files: archivos,
      dialogTitle: 'Compartir observación',
    });
    return 'compartido';
  }

  private descargarWeb(nombre: string, contenido: string): void {
    const url = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    URL.revokeObjectURL(url);
  }
}
