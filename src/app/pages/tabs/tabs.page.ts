import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addCircle, informationCircle, telescope } from 'ionicons/icons';

@Component({
  selector: 'app-tabs',
  standalone: true,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="bottom">
        <ion-tab-button tab="lista"><ion-icon name="telescope"></ion-icon><ion-label>Observaciones</ion-label></ion-tab-button>
        <ion-tab-button tab="registro"><ion-icon name="add-circle"></ion-icon><ion-label>Nueva</ion-label></ion-tab-button>
        <ion-tab-button tab="acerca"><ion-icon name="information-circle"></ion-icon><ion-label>Acerca de</ion-label></ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
  styles: `ion-tab-bar { --border: 1px solid var(--co-borde); min-height: 62px; } ion-tab-button ion-icon { font-size: 1.6rem; }`,
})
export class TabsPage {
  constructor() {
    addIcons({ telescope, addCircle, informationCircle });
  }
}
