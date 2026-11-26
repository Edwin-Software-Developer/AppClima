export interface Observacion {
  id: number;
  titulo: string;
  fecha_hora: string; // ISO-8601
  lat: number | null;
  lng: number | null;
  ubicacion_texto: string | null;
  duracion_seg: number | null;
  categoria: string;
  condiciones_cielo: string;
  descripcion: string;
  foto_path: string | null;
  audio_path: string | null;
  creado_en: string; // ISO-8601
}

export type NuevaObservacion = Omit<Observacion, 'id' | 'creado_en'>;
