import { registerSW } from 'virtual:pwa-register';

// Neue Versionen werden automatisch geladen: Bei jeder Rückkehr in die App und
// alle 30 Minuten fragt der Service Worker beim Server nach. Wird eine neue Version
// aktiv, lädt die Seite selbst neu (registerType "autoUpdate").
let registration: ServiceWorkerRegistration | undefined;

export function initPwa() {
  registerSW({
    immediate: true,
    onRegisteredSW(_url, reg) {
      registration = reg;
      if (!reg) return;
      setInterval(() => checkForUpdate(), 30 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate();
      });
    },
  });
}

export async function checkForUpdate(): Promise<void> {
  if (!registration || !navigator.onLine) return;
  try {
    await registration.update();
  } catch {
    /* offline oder Server nicht erreichbar */
  }
}

export const APP_VERSION: string = __APP_VERSION__;
