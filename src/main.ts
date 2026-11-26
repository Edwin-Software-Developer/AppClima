import { registerLocaleData } from "@angular/common";
import localeEs from "@angular/common/locales/es";
import { bootstrapApplication } from '@angular/platform-browser';
import { Capacitor } from '@capacitor/core';
import { defineCustomElements as jeepSqlite } from 'jeep-sqlite/loader';
import { appConfig } from './app/app.config';
import { App } from './app/app';

registerLocaleData(localeEs, "es");

async function arrancar(): Promise<void> {
  // Solo para desarrollo en navegador: SQLite en web usa el componente jeep-sqlite (sql.js).
  if (Capacitor.getPlatform() === 'web') {
    jeepSqlite(window);
    const el = document.createElement('jeep-sqlite');
    el.setAttribute('wasmpath', '/assets');
    document.body.appendChild(el);
  }
  await bootstrapApplication(App, appConfig);
}

arrancar().catch((err) => console.error(err));
