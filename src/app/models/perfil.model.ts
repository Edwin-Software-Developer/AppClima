export interface Perfil {
  id: number;
  nombre: string;
  apellido: string;
  matricula: string;
  foto_path: string | null;
  frase: string;
}

export const MATRICULA = '2024-0134';
export const FRASE_DEFECTO =
  'La curiosidad es el telescopio de la ciencia: mirar al cielo con atención es el primer paso para entender el universo.';
