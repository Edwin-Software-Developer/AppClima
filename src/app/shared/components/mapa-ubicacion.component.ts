import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, computed, input, signal, viewChild } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { compassOutline, locate } from 'ionicons/icons';
import * as L from 'leaflet';

/**
 * Mapa Leaflet centrado en el punto. Si no hay internet (o los tiles no cargan)
 * muestra un panel de respaldo con coordenadas exactas, brújula y texto de ubicación.
 */
@Component({
  selector: 'app-mapa-ubicacion',
  standalone: true,
  imports: [IonIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!fallback()) {
      <div #mapa class="mapa"></div>
    }
    @if (fallback()) {
      <div class="fallback">
        <svg viewBox="0 0 100 100" class="brujula" role="img" aria-label="Brújula de referencia">
          <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="2" />
          <polygon points="50,10 56,50 50,45 44,50" fill="var(--co-acento)" />
          <polygon points="50,90 56,50 50,55 44,50" fill="currentColor" opacity=".4" />
          <text x="50" y="9" text-anchor="middle" font-size="9" fill="currentColor">N</text>
          <text x="50" y="99" text-anchor="middle" font-size="9" fill="currentColor">S</text>
          <text x="95" y="53" text-anchor="middle" font-size="9" fill="currentColor">E</text>
          <text x="5" y="53" text-anchor="middle" font-size="9" fill="currentColor">O</text>
        </svg>
        <div class="datos">
          <strong><ion-icon name="locate"></ion-icon> Mapa no disponible sin conexión</strong>
          <span>Lat: {{ latTxt() }}</span>
          <span>Lng: {{ lngTxt() }}</span>
          <span class="dec">{{ lat().toFixed(6) }}, {{ lng().toFixed(6) }}</span>
          @if (texto()) { <span>{{ texto() }}</span> }
        </div>
      </div>
    }
  `,
  styles: `
    .mapa { height: 240px; border-radius: 16px; overflow: hidden; border: 1px solid var(--co-borde); }
    .fallback { display: flex; gap: 16px; align-items: center; padding: 16px; border-radius: 16px;
      background: var(--co-superficie-2); border: 1px dashed var(--co-borde); }
    .brujula { width: 96px; height: 96px; flex: none; color: var(--co-texto-suave); }
    .datos { display: flex; flex-direction: column; gap: 3px; font-size: .9rem; min-width: 0; }
    .datos strong { font-size: .85rem; }
    .dec { color: var(--co-texto-suave); font-variant-numeric: tabular-nums; }
  `,
})
export class MapaUbicacionComponent implements AfterViewInit, OnDestroy {
  readonly lat = input.required<number>();
  readonly lng = input.required<number>();
  readonly texto = input<string | null>(null);

  private readonly contenedor = viewChild<ElementRef<HTMLDivElement>>('mapa');
  protected readonly fallback = signal(false);
  protected readonly latTxt = computed(() => `${Math.abs(this.lat()).toFixed(5)}° ${this.lat() >= 0 ? 'N' : 'S'}`);
  protected readonly lngTxt = computed(() => `${Math.abs(this.lng()).toFixed(5)}° ${this.lng() >= 0 ? 'E' : 'O'}`);

  private mapa: L.Map | null = null;
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    addIcons({ compassOutline, locate });
  }

  ngAfterViewInit(): void {
    if (!navigator.onLine) {
      this.fallback.set(true);
      return;
    }
    const el = this.contenedor()?.nativeElement;
    if (!el) return;

    let cargados = 0;
    let errores = 0;
    try {
      this.mapa = L.map(el, { zoomControl: true, attributionControl: true }).setView([this.lat(), this.lng()], 15);
      const capa = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      });
      capa.on('tileload', () => cargados++);
      capa.on('tileerror', () => {
        errores++;
        if (cargados === 0 && errores >= 2) this.activarFallback();
      });
      capa.addTo(this.mapa);
      // Marcador sin imágenes externas (no depende de assets de Leaflet).
      const icono = L.divIcon({
        className: '',
        html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#ff7a59;border:3px solid #fff;box-shadow:0 0 6px #0008"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 22],
      });
      L.marker([this.lat(), this.lng()], { icon: icono }).addTo(this.mapa);
      // Si en 6 s no llegó ningún tile, se asume sin conectividad real.
      this.temporizador = setTimeout(() => {
        if (cargados === 0) this.activarFallback();
      }, 6000);
      setTimeout(() => this.mapa?.invalidateSize(), 300);
    } catch {
      this.activarFallback();
    }
  }

  private activarFallback(): void {
    this.destruirMapa();
    this.fallback.set(true);
  }

  private destruirMapa(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.mapa?.remove();
    this.mapa = null;
  }

  ngOnDestroy(): void {
    this.destruirMapa();
  }
}
