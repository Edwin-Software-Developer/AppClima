export interface OpcionCatalogo {
  valor: string;
  icono: string;
}

export const CATEGORIAS: OpcionCatalogo[] = [
  { valor: 'Fenómeno atmosférico', icono: 'thunderstorm' },
  { valor: 'Astronomía', icono: 'planet' },
  { valor: 'Aves', icono: 'paw' },
  { valor: 'Aeronave/Objeto artificial', icono: 'airplane' },
  { valor: 'Otro', icono: 'ellipsis-horizontal-circle' },
];

export const CONDICIONES_CIELO: OpcionCatalogo[] = [
  { valor: 'Despejado', icono: 'sunny' },
  { valor: 'Nublado', icono: 'cloudy' },
  { valor: 'Bruma', icono: 'water' },
  { valor: 'Lluvia ligera', icono: 'rainy' },
];

export const DIRECCIONES = ['Norte', 'Sur', 'Este', 'Oeste'] as const;
export const ALTURAS = [
  { valor: 'Horizonte', grados: '0–10°' },
  { valor: 'Baja', grados: '10–30°' },
  { valor: 'Media', grados: '30–60°' },
  { valor: 'Alta', grados: '60–85°' },
  { valor: 'Cenit', grados: '≈90°' },
] as const;

export function iconoCategoria(categoria: string): string {
  return CATEGORIAS.find((c) => c.valor === categoria)?.icono ?? 'ellipsis-horizontal-circle';
}

export function iconoCondicion(condicion: string): string {
  return CONDICIONES_CIELO.find((c) => c.valor === condicion)?.icono ?? 'cloudy';
}
