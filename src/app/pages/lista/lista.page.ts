import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonRefresher, IonRefresherContent, IonTitle, IonToolbar } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  airplane, cloudy, ellipsisHorizontalCircle, filterOutline, locate, mic, moon, paw, planet, rainy,
  star, sunny, thunderstorm, water, closeCircle, telescope,
} from 'ionicons/icons';
import { DatabaseService } from '../../core/services/database.service';
import { ThemeService } from '../../core/services/theme.service';
import { CATEGORIAS, iconoCategoria, iconoCondicion } from '../../models/catalogos';
import { Observacion } from '../../models/observacion.model';
import { ImagenLocalComponent } from '../../shared/components/imagen-local.component';

@Component({
  selector: 'app-lista',
  standalone: true,
  imports: [
    FormsModule, DatePipe, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonIcon,
    IonRefresher, IonRefresherContent, ImagenLocalComponent,
  ],
  templateUrl: './lista.page.html',
  styleUrl: './lista.page.css',
})
export class ListaPage {
  private readonly db = inject(DatabaseService);
  private readonly router = inject(Router);
  protected readonly tema = inject(ThemeService);

  protected readonly categorias = CATEGORIAS;
  protected readonly iconoCategoria = iconoCategoria;
  protected readonly iconoCondicion = iconoCondicion;

  protected readonly todas = signal<Observacion[]>([]);
  protected readonly cargando = signal(true);
  protected readonly filtrosAbiertos = signal(false);

  // Filtros combinables (todos en memoria, en tiempo real)
  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly categoria = signal('');
  protected readonly lugar = signal('');
  protected readonly soloGps = signal(false);

  protected readonly filtradas = computed(() => {
    const desde = this.desde();
    const hasta = this.hasta();
    const cat = this.categoria();
    const lugar = this.normalizar(this.lugar().trim());
    const soloGps = this.soloGps();
    return this.todas().filter((o) => {
      const dia = this.diaLocal(o.fecha_hora);
      if (desde && dia < desde) return false;
      if (hasta && dia > hasta) return false;
      if (cat && o.categoria !== cat) return false;
      if (soloGps && (o.lat === null || o.lng === null)) return false;
      if (lugar && !this.normalizar(o.ubicacion_texto ?? '').includes(lugar)) return false;
      return true;
    });
  });

  protected readonly filtrosActivos = computed(
    () => [this.desde(), this.hasta(), this.categoria(), this.lugar().trim(), this.soloGps()].filter(Boolean).length,
  );

  constructor() {
    addIcons({
      moon, sunny, star, filterOutline, closeCircle, locate, mic, telescope, cloudy, water, rainy,
      thunderstorm, planet, paw, airplane, ellipsisHorizontalCircle,
    });
  }

  ionViewWillEnter(): void {
    void this.cargar();
  }

  protected async cargar(): Promise<void> {
    this.todas.set(await this.db.listarObservaciones());
    this.cargando.set(false);
  }

  protected async refrescar(ev: CustomEvent): Promise<void> {
    await this.cargar();
    (ev.target as HTMLIonRefresherElement).complete();
  }

  protected limpiarFiltros(): void {
    this.desde.set('');
    this.hasta.set('');
    this.categoria.set('');
    this.lugar.set('');
    this.soloGps.set(false);
  }

  protected abrir(o: Observacion): void {
    void this.router.navigate(['/detalle', o.id]);
  }

  protected nueva(): void {
    void this.router.navigateByUrl('/registro');
  }

  /** YYYY-MM-DD en hora local, para comparar con <input type="date">. */
  private diaLocal(iso: string): string {
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  private normalizar(s: string): string {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
}
