# Sicherheit – wer hereinkommt und was er darf (Stand 08.11.2026)

## Zugang nur mit Einladung
- Keine freie Registrierung. Ein Konto entsteht nur mit Einladungslink (auch bei „Mit ChatGPT anmelden“,
  dort muss zusätzlich die E-Mail passen). Der erste Inhaber nur über den einmaligen Einrichtungslink.
- Links: 32 Byte Zufall, gespeichert nur als SHA-256, gültig 24 Stunden, einmal verwendbar.
- Nur der Inhaber erstellt Links (Server prüft). Mitglieder schlagen vor (`/api/invites` → Vorschlag),
  der Inhaber gibt frei oder lehnt ab. Höchstens 5 offene Vorschläge pro Mitglied.
- Jedes Konto merkt sich, wer es eingeladen hat (`member:v1:invited:<id>`); sichtbar unter Team.
- Offene Einladungen sieht der Inhaber unter Team und kann sie zurücknehmen.
- Bekannte Grenze: Bei Passwort-Anmeldung wird die E-Mail nicht bestätigt; wer den Link hat, legt das Konto an.
  Darum: Link direkt an die Person, kurze Gültigkeit, im Zweifel zurücknehmen.

## Anmeldename und Passwort
- Neue Konten und Einladungen brauchen eine E-Mail-Adresse. Alte Anmeldenamen bleiben bis zur Umstellung gültig.
- Passwort ändern (Mein Konto): altes Passwort nötig, andere Anmeldungen enden, Versuche gebremst.
- Bei vergessenem Passwort verschickt Studio einen einmaligen Link an die E-Mail-Adresse des Kontos. Der Inhaber bekommt keinen Link. Vor dem Onlinestellen den Versand einrichten und prüfen.
  Verbundene Rechner bleiben verbunden (Vergessen ist keine Kompromittierung); beim Mail-Weg „Passwort vergessen“
  werden sie weiterhin getrennt.

## Mitglied entfernen (Team → Entfernen, nur Inhaber)
Sofort: alle Anmeldungen beendet, KI-Assistenten getrennt, Rechner/Server gesperrt, ChatGPT-Anmeldung gelöst,
offene Vorschläge zurückgezogen. Das Konto bleibt als Autor von Nachrichten/Aufgaben stehen, kann sich aber nie
wieder anmelden (auch nicht über „Passwort vergessen“). Code: `selfhost/team-access.mjs`.

## GitHub
- Eine Studio-App; jedes Mitglied gibt eigene Repos frei (App für alle Konten installierbar, Repos bleiben privat).
- Studio nutzt nur Installationen, die über Studio registriert wurden oder dem App-Besitzer gehören
  (`installationFor` in `selfhost/github-app.mjs`). Schlüssel gelten je ein Repo und kurz.
- Änderungen kommen als Pull Request. Hauptzweig auf GitHub schützen; Studio warnt sonst.

## Rollen pro Projekt (`selfhost/project-roles.mjs`)
- Admin (Inhaber von Studio immer, sonst wer das Projekt angelegt hat): Rollen, Prüfregel, Repo, Live-Weg, Übernehmen.
- Entwickler: Aufgaben, Dateien, Aufträge, zur Prüfung geben. Prüfer: „Passt“/„Ändern“. Zuschauer: lesen, mitreden.
- Prüfregel pro Projekt: „Zweite Person prüft“ (Standard) oder „Admin darf allein freigeben“.
- Übernehmen/Zusammenführen (auch automatisch nach Freigabe): nur Autor oder Admin. GitHub-Schutzregeln gelten weiter.
- Server prüft an allen Wegen: `/api/room`, `/api/team`, `/api/collaboration/task`, `/api/development`, `/api/github-workflow`,
  Freigaben (`code_reviews`, `reviewState`) und frühere Ansicht `/api/workspace`. Projekte ohne Rollen-Eintrag: alle entwickeln und prüfen.
- Noch offen: Projekte vor Nicht-Mitgliedern verbergen (heute sehen alle Mitglieder alle Projekte).

## Fremder Code auf dem Server (Tests, Vorschau)
Läuft im Server-Worker: eigener Benutzer `schmaqq-worker`, keine Rechte/Capabilities, Dateisystem schreibgeschützt
ausser dem Worker-Laufwerk, jeder Job als eigene systemd-Einheit (2 GB Speicher, 1,5 CPU, 256 Prozesse, Zeitlimit),
Internet nur über Allowlist-Proxy. Siehe `selfhost/deploy/worker/README.md`.

## Programmierläufe mit der ChatGPT-Anmeldung einer Person (Stand 09.12.2026)
- **Netz:** Codex-Einheiten erreichen nur `127.0.0.61:3128` mit `auth.openai.com`, `chatgpt.com`, `api.openai.com`.
  Kein GitHub, keine npm-Registry. Normale Jobs gehen weiter über `127.0.0.60:3128` (Studio, npm, GitHub). Auf beiden
  Listenern muss der TLS-Servername (SNI) im ClientHello genau dem CONNECT-Ziel entsprechen; ohne Namen, mit
  verschlüsseltem ClientHello (ECH) oder ohne TLS wird nichts weitergeleitet. So reicht ein erlaubter Name auf einem
  geteilten CDN nicht, um andere Seiten dahinter zu erreichen. Ausnahme: `ssh.github.com` (Git über SSH, kein TLS);
  dort wird nur die Adresse geprüft.
- **Auftrag:** Beschreibung und Gespräch der Aufgabe stehen als markierte Daten im Auftrag (`selfhost/agent-code.mjs`).
- **Auslöser:** `code.change` nur in einem Lauf, den eine Person direkt für diesen Agenten gestartet hat (Tiefe 0);
  nie auf Frage eines anderen Agenten, nie als automatische Prüfung oder Rückmeldung.
- **Anmeldeordner:** vor jedem Lauf bleibt nur `auth.json`; nichts aus einem früheren Lauf steuert den nächsten.
- **Git:** Der Worker nutzt auf Kopien nur das vertrauenswürdige Git-Verzeichnis (`selfhost/git-safety.mjs`) und
  schaltet ab, was Git aus Einstellungen starten kann (fsmonitor, Hooks, externe Diffs, Pager, `ext::`, Submodule).
  Das ist keine Garantie, dass Git nie ein Programm startet: Filtertreiber aus den Einstellungen des Repositorys selbst
  (`.git/config` des Projekts, vom Worker verwaltet) gelten weiter, wenn die `.gitattributes` der Kopie sie nennen.
  Eingebettete Repositories (`sub/.git` in der Kopie) würden ihre eigenen Einstellungen mitbringen: Vor jedem `add`
  verweigert der Worker eine Kopie mit einem solchen `.git`, Submodul-Einträge (160000) im Index stoppen `status`,
  `diff`, `commit` und `merge`, und `status`/`diff` laufen mit `--ignore-submodules=all`. Projekte mit Submodulen
  laufen deshalb nicht auf dem Team-Server.
- **Restrisiko Anmeldung (offen):** Codex und jeder Befehl, den Codex startet, laufen als derselbe Benutzer
  `schmaqq-job` in derselben Einheit. `auth.json` mit Access- und Refresh-Token muss für Codex lesbar sein (auch
  während des Laufs, weil Codex Tokens bei Bedarf erneuert und zurückschreibt), also auch für diese Befehle. Ein
  manipulierter Auftrag könnte das Token lesen. Hinaus kommt es nur noch über die drei OpenAI-Hosts (z. B. als Inhalt
  einer Anfrage mit einem fremden OpenAI-Schlüssel oder eines fremden ChatGPT-Kontos) oder über die geänderten
  Dateien der Kopie, die die Person vor dem Freigeben sieht. Abhilfe braucht einen Anmelde-Vermittler: ein eigener
  Dienst hält das Token, Codex bekommt nur kurzlebige Access-Tokens (oder Codex läuft als anderer Benutzer als seine
  Befehle). Bis dahin: Device-Code-Anmeldung jederzeit unter „Mein Konto“ trennbar; bei Verdacht dort abmelden und in
  ChatGPT alle Sitzungen beenden.
- **Webrecherche:** Adressen höchstens 300 Zeichen (Teil nach „?“ höchstens 100), jede gelesene Adresse sichtbar.
  Restrisiko: Der Pfad einer Adresse bleibt ein Kanal nach außen, rund 250 Zeichen pro Seite, höchstens drei Seiten
  pro Lauf (also unter 1 KB). Ein manipulierter Recherche-Lauf könnte so kurze Geheimnisse an eine fremde Seite
  schicken; die Adressen stehen dann aber für alle sichtbar unter der Antwort und beim laufenden Agenten.
  Die Websuche des Modells (bei OpenAI) gibt es nur für Recherche-Läufe; deren Suchanfragen sieht Studio nicht und
  begrenzt sie nicht (Restrisiko, nur für den Recherche-Job).
- **Profile:** Schwerpunkt und Charakter sind Daten im Auftrag; Denkstufen nur aus dem Modellkatalog. Wer Profile
  bearbeiten darf, regelt weiterhin `selfhost/room-http.mjs` (alle mit Entwicklerrolle; nicht Teil dieser Prüfung).

## Offen
1. Projekte vor Mitgliedern ohne Rolle verbergen (Rollen für Aktionen gibt es seit PR #65).
2. Zwei-Faktor-Anmeldung.
3. Hermes hat Root über Telegram – einschränken oder begründen (PLAN.md, Etappe 0).
4. Fehler „hunderte gleiche Aufgaben“ über den ChatGPT-Connector untersuchen.
