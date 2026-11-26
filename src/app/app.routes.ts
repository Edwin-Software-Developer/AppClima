import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      { path: 'lista', loadComponent: () => import('./pages/lista/lista.page').then((m) => m.ListaPage) },
      { path: 'registro', loadComponent: () => import('./pages/registro/registro.page').then((m) => m.RegistroPage) },
      { path: 'acerca', loadComponent: () => import('./pages/acerca/acerca.page').then((m) => m.AcercaPage) },
      { path: '', redirectTo: 'lista', pathMatch: 'full' },
    ],
  },
  { path: 'detalle/:id', loadComponent: () => import('./pages/detalle/detalle.page').then((m) => m.DetallePage) },
  { path: '**', redirectTo: '' },
];
