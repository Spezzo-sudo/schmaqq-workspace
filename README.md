# SCHMAQQ Studio

Gemeinsamer Arbeitsraum, in dem Marco, Markus und KI-Agenten zusammen digitale Produkte bauen.
Offizieller Stand ist **`main`**.

**Hier starten:**

- [Arbeitsliste](docs/WORKLIST.md) – was gerade dran ist
- [Oberfläche (verbindlich)](docs/OBERFLAECHE.md) – jeder Bildschirm und jeder Knopf
- [Entscheidungen](docs/DECISIONS.md) · [Anleitung](docs/ANLEITUNG.md)
- [Betrieb und Online stellen](docs/OPERATIONS.md) · [Sicherheit](docs/SECURITY.md)

Ältere Übergaben und Nachweise liegen in [docs/archive/](docs/archive/). Sie beschreiben frühere Stände.

## Aufbau

- `studio/` – die App (React, mit Vite gebaut nach `studio-dist/`).
- `selfhost/` – Server (Node, SQLite), Agenten-Anbindung, Programmierläufe und Betrieb (`selfhost/deploy/`).
- `plugins/schmaqq-studio/` – Anschluss von Studio an ChatGPT/Claude.
- `scripts/studio-ui-walkthrough.mjs` – Bildschirm-Rundgang (Handy 390 px, Desktop 1440 px).

## Entwickeln und prüfen

Node.js ≥ 24.15 (auf dem Server: `/opt/schmaqq-studio/runtime/node/bin`), Git und Python 3.

```sh
npm ci --no-audit --no-fund
npm run studio:verify      # Quellprüfung, App bauen, alle Tests, Typprüfung
npm run studio:demo        # Demo mit Beispieldaten auf Port 4320
```

Der eigene Server startet mit `npm run studio:start` auf Port 4310. Einzelheiten: [selfhost/README.md](selfhost/README.md).
