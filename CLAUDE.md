# Regeln für dieses Repository

## Nutzerdaten dürfen bei Updates nie verloren gehen

Alle Daten liegen nur in IndexedDB auf Marcels iPhone (Datenbank `kalorientracker`, Dexie, `src/lib/db.ts`). Es gibt keinen Server und keine Kopie.

- Den Datenbanknamen nie ändern.
- Bestehende `this.version(n).stores(...)`-Aufrufe nie ändern oder löschen. Schemaänderungen immer als neue Version `n+1` hinzufügen, bei Bedarf mit `.upgrade(tx => ...)`, das bestehende Daten umwandelt statt sie zu verwerfen.
- Keine Tabelle löschen (in Dexie `null` im Schema), keine Felder entfernen, auf die alte Einträge angewiesen sind.
- Das Sicherungsformat (`src/lib/backup.ts`) abwärtskompatibel halten: ältere Sicherungen müssen importierbar bleiben. Bei Formatänderung `BACKUP_VERSION` erhöhen und alte Versionen beim Import umwandeln.
- `src/lib/upgrade.test.ts` muss grün bleiben. Bei einer neuen Schema-Version dort einen Test ergänzen, der Daten der Vorversion durch das Upgrade schickt.
- Service-Worker-Einstellungen (`vite.config.ts`, Workbox) betreffen nur den Datei-Cache, nie IndexedDB. Kein Code darf `indexedDB.deleteDatabase`, `db.delete()` oder `clear()` außerhalb des vom Nutzer bestätigten Imports aufrufen.

## Prüfen vor jedem Push

`npm run check`, `npm test`, `npm run build`. Der Workflow veröffentlicht `main` automatisch auf GitHub Pages.
