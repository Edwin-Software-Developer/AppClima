import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Geolocation, Position } from '@capacitor/geolocation';

export interface Coordenadas {
  lat: number;
  lng: number;
  precision: number | null;
}

export class ErrorUbicacion extends Error {}

@Injectable({ providedIn: 'root' })
export class LocationService {
  /** Obtiene el GPS actual o lanza ErrorUbicacion con un mensaje legible para el usuario. */
  async obtenerActual(): Promise<Coordenadas> {
    await this.asegurarPermiso();
    let pos: Position;
    try {
      // 1.º intento: GPS de alta precisión
      pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
    } catch (e1) {
      if (this.clasificar(e1) === 'denegado') throw this.errorDe(e1);
      try {
        // 2.º intento: red/Wi-Fi/última posición conocida (sirve en interiores y en navegador)
        pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
      } catch (e2) {
        throw this.errorDe(e2);
      }
    }
    return { lat: pos.coords.latitude, lng: pos.coords.longitude, precision: pos.coords.accuracy ?? null };
  }

  private async asegurarPermiso(): Promise<void> {
    try {
      let permiso = await Geolocation.checkPermissions();
      if (permiso.location !== 'granted') {
        permiso = await Geolocation.requestPermissions({ permissions: ['location'] });
      }
      if (permiso.location === 'denied') {
        throw new ErrorUbicacion(
          'Permiso de ubicación denegado. Actívalo en Ajustes del teléfono o escribe el sector manualmente.',
        );
      }
    } catch (e) {
      if (e instanceof ErrorUbicacion) throw e;
      // En navegadores sin Permissions API el permiso se pide al llamar a getCurrentPosition.
      if (Capacitor.isNativePlatform()) throw this.errorDe(e);
    }
  }

  private clasificar(e: unknown): 'denegado' | 'no-disponible' | 'timeout' | 'gps-apagado' | 'otro' {
    const err = e as { code?: number | string; message?: string };
    const msg = String(err?.message ?? e).toLowerCase();
    const code = err?.code;
    if (code === 1 || msg.includes('denied') || msg.includes('permission')) return 'denegado';
    if (msg.includes('disabled') || msg.includes('location services') || msg.includes('not enabled')) return 'gps-apagado';
    if (code === 3 || msg.includes('timeout') || msg.includes('timed out')) return 'timeout';
    if (code === 2 || msg.includes('unavailable') || msg.includes('position') || msg.includes('network')) return 'no-disponible';
    return 'otro';
  }

  private errorDe(e: unknown): ErrorUbicacion {
    if (e instanceof ErrorUbicacion) return e;
    console.error('[LocationService] error de geolocalización:', e);
    const detalle = String((e as { message?: string })?.message ?? e).slice(0, 120);
    switch (this.clasificar(e)) {
      case 'denegado':
        return new ErrorUbicacion('Permiso de ubicación denegado. Actívalo en Ajustes o escribe el sector manualmente.');
      case 'gps-apagado':
        return new ErrorUbicacion('El GPS está desactivado. Actívalo en el teléfono o escribe el sector manualmente.');
      case 'timeout':
        return new ErrorUbicacion('Sin señal GPS (tiempo agotado). Sal a cielo abierto o escribe el sector manualmente.');
      case 'no-disponible':
        return new ErrorUbicacion(
          'No hay posición disponible (¿ubicación del equipo desactivada o sin señal?). Escribe el sector manualmente.',
        );
      default:
        return new ErrorUbicacion(`No se pudo obtener la ubicación (${detalle}). Escribe el sector manualmente.`);
    }
  }
}
