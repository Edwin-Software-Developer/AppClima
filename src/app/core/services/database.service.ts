import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { NuevaObservacion, Observacion } from '../../models/observacion.model';
import { FRASE_DEFECTO, MATRICULA, Perfil } from '../../models/perfil.model';

const DB_NAME = 'cielo_obs_20240134';

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS observacion (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL,
  fecha_hora TEXT NOT NULL,
  lat REAL NULL,
  lng REAL NULL,
  ubicacion_texto TEXT NULL,
  duracion_seg INTEGER NULL,
  categoria TEXT NOT NULL,
  condiciones_cielo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  foto_path TEXT NULL,
  audio_path TEXT NULL,
  creado_en TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS perfil (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  apellido TEXT NOT NULL,
  matricula TEXT NOT NULL DEFAULT '${MATRICULA}',
  foto_path TEXT NULL,
  frase TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_observacion_fecha ON observacion (fecha_hora DESC);
`;

export const PERFIL_DEFECTO: Omit<Perfil, 'id'> = {
  nombre: 'Observador',
  apellido: 'del Cielo',
  matricula: MATRICULA,
  foto_path: null,
  frase: FRASE_DEFECTO,
};

/** Wrapper de SQLite local: inicializa el esquema y expone CRUD tipado. */
@Injectable({ providedIn: 'root' })
export class DatabaseService {
  private readonly sqlite = new SQLiteConnection(CapacitorSQLite);
  private db: SQLiteDBConnection | null = null;
  private iniciando: Promise<void> | null = null;

  /** Idempotente: puede llamarse desde cualquier sitio, solo inicializa una vez. */
  init(): Promise<void> {
    this.iniciando ??= this.abrir();
    return this.iniciando;
  }

  private async abrir(): Promise<void> {
    if (Capacitor.getPlatform() === 'web') {
      await customElements.whenDefined('jeep-sqlite');
      const el = document.querySelector('jeep-sqlite') as (HTMLElement & { componentOnReady?: () => Promise<void> }) | null;
      await el?.componentOnReady?.();
      await this.sqlite.initWebStore();
    }

    const consistencia = (await this.sqlite.checkConnectionsConsistency()).result;
    const existe = (await this.sqlite.isConnection(DB_NAME, false)).result;
    this.db =
      consistencia && existe
        ? await this.sqlite.retrieveConnection(DB_NAME, false)
        : await this.sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);

    await this.db.open();
    await this.db.execute(ESQUEMA);
    await this.db.run(
      'INSERT OR IGNORE INTO perfil (id, nombre, apellido, matricula, foto_path, frase) VALUES (1, ?, ?, ?, NULL, ?)',
      [PERFIL_DEFECTO.nombre, PERFIL_DEFECTO.apellido, PERFIL_DEFECTO.matricula, PERFIL_DEFECTO.frase],
    );
    await this.persistirWeb();
  }

  private async conexion(): Promise<SQLiteDBConnection> {
    await this.init();
    return this.db!;
  }

  /** En web (solo desarrollo) sql.js vive en memoria: hay que volcarlo a IndexedDB. */
  private async persistirWeb(): Promise<void> {
    if (Capacitor.getPlatform() === 'web') {
      await this.sqlite.saveToStore(DB_NAME);
    }
  }

  // ---------- Observaciones ----------

  async insertarObservacion(o: NuevaObservacion): Promise<number> {
    const db = await this.conexion();
    const res = await db.run(
      `INSERT INTO observacion
        (titulo, fecha_hora, lat, lng, ubicacion_texto, duracion_seg, categoria,
         condiciones_cielo, descripcion, foto_path, audio_path, creado_en)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        o.titulo, o.fecha_hora, o.lat, o.lng, o.ubicacion_texto, o.duracion_seg,
        o.categoria, o.condiciones_cielo, o.descripcion, o.foto_path, o.audio_path,
        new Date().toISOString(),
      ],
    );
    await this.persistirWeb();
    return res.changes?.lastId ?? -1;
  }

  async listarObservaciones(): Promise<Observacion[]> {
    const db = await this.conexion();
    const res = await db.query('SELECT * FROM observacion ORDER BY fecha_hora DESC, id DESC');
    return (res.values ?? []) as Observacion[];
  }

  async obtenerObservacion(id: number): Promise<Observacion | null> {
    const db = await this.conexion();
    const res = await db.query('SELECT * FROM observacion WHERE id = ?', [id]);
    return ((res.values ?? [])[0] as Observacion | undefined) ?? null;
  }

  async eliminarObservacion(id: number): Promise<void> {
    const db = await this.conexion();
    await db.run('DELETE FROM observacion WHERE id = ?', [id]);
    await this.persistirWeb();
  }

  async contarObservaciones(): Promise<number> {
    const db = await this.conexion();
    const res = await db.query('SELECT COUNT(*) AS n FROM observacion');
    return Number(res.values?.[0]?.['n'] ?? 0);
  }

  /** Rutas de todos los archivos referenciados (fotos y audios). */
  async rutasArchivos(): Promise<string[]> {
    const db = await this.conexion();
    const obs = await db.query('SELECT foto_path, audio_path FROM observacion');
    const per = await db.query('SELECT foto_path FROM perfil');
    const rutas: string[] = [];
    for (const r of [...(obs.values ?? []), ...(per.values ?? [])]) {
      if (r['foto_path']) rutas.push(r['foto_path']);
      if (r['audio_path']) rutas.push(r['audio_path']);
    }
    return rutas;
  }

  // ---------- Perfil ----------

  async obtenerPerfil(): Promise<Perfil> {
    const db = await this.conexion();
    const res = await db.query('SELECT * FROM perfil WHERE id = 1');
    return res.values![0] as Perfil;
  }

  async guardarPerfil(p: Omit<Perfil, 'id'>): Promise<void> {
    const db = await this.conexion();
    await db.run(
      'UPDATE perfil SET nombre = ?, apellido = ?, matricula = ?, foto_path = ?, frase = ? WHERE id = 1',
      [p.nombre, p.apellido, p.matricula, p.foto_path, p.frase],
    );
    await this.persistirWeb();
  }

  // ---------- Limpieza total ----------

  /** Vacía observaciones, reinicia el autoincremento y, opcionalmente, restablece el perfil. */
  async borrarTodo(resetearPerfil: boolean): Promise<void> {
    const db = await this.conexion();
    await db.run('DELETE FROM observacion');
    await db.run("DELETE FROM sqlite_sequence WHERE name = 'observacion'");
    if (resetearPerfil) {
      await this.guardarPerfil(PERFIL_DEFECTO);
    } else {
      // Los archivos se borran siempre: el perfil no puede quedar apuntando a una foto inexistente.
      await db.run("UPDATE perfil SET foto_path = NULL WHERE id = 1");
    }
    await this.persistirWeb();
  }
}
