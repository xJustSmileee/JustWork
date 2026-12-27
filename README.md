# JustWork

Dienstplan-App für Android: Dienstplan fotografieren, Dienste landen im Kalender, dazu das voraussichtliche Brutto und Netto.

- **Herunterladen:** [neueste Version](https://github.com/xJustSmileee/JustWork/releases/latest), dort `JustWork.apk` antippen und installieren
- **Wochenpläne** mit „1. Woche, 2. Woche …“ und Startdatum trägt die App fortlaufend ein
- **Web-App** in `docs/`, gebaut mit `python web/web_bauen.py`; Texterkennung läuft im Browser, Fotos verlassen das Gerät nicht
- **Updates** holt sich die App ab Version 1.6.0 selbst
- Angaben, Fotos und Abrechnungen bleiben auf dem Handy

Brutto und Netto sind eine Schätzung und ersetzen keine Lohnabrechnung.

## Neue Version veröffentlichen

1. In `projekt/app/src/main/assets` ändern und `app-version` in `index.html` erhöhen.
2. `python projekt/update_bauen.py` ausführen (braucht den Signaturschlüssel, der nicht hier liegt).
3. Hochladen. Die Handys laden `justwork.update` und prüfen die Unterschrift.

ndert sich der Android-Teil, zusätzlich `NATIV` in `Update.kt` und `app-native` erhöhen, die APK bauen und als Release veröffentlichen.
