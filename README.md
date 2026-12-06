# Kalorientracker

Private Web-App für den iPhone-Home-Bildschirm (getestet für iOS 27.2.1): Mahlzeiten erfassen, Kalorien und Makros gegen ein Tagesziel verfolgen. Alle Daten bleiben lokal auf dem Gerät (IndexedDB), es gibt keinen Server und kein Konto.

## Nutzung auf dem iPhone

1. Die veröffentlichte Adresse in **Safari** öffnen.
2. Teilen-Menü → **Zum Home-Bildschirm**.
3. Die App immer über das Symbol auf dem Home-Bildschirm starten. Der Speicher der Home-Bildschirm-App ist getrennt vom normalen Safari-Tab.
4. Unter **Profil → Sicherung exportieren** regelmäßig sichern, z. B. in die Dateien-App.

## Technik

Svelte 5, TypeScript, Vite, Dexie.js (IndexedDB), vite-plugin-pwa (Service Worker, offline). Produktsuche über [Open Food Facts](https://world.openfoodfacts.org) (Daten unter ODbL).

```sh
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests (Vitest)
npm run check    # Typprüfung
npm run build    # statische Dateien in dist/
```

Jeder Push auf `main` wird getestet und über GitHub Actions auf GitHub Pages veröffentlicht.
