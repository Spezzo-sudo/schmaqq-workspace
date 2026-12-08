# Arbeitsliste SCHMAQQ Studio

Stand 08.12.2026. Eine Liste für alle (Marco, Markus, Claude Code, Codex). Die alte Liste liegt in
`docs/archive/WORKLIST-20261208.md`. Verbindlich bleiben [OBERFLAECHE.md](OBERFLAECHE.md) und [DECISIONS.md](DECISIONS.md).

**Leitlinie (Marco, 08.12.2026): erst abspecken, dann polieren.** Bis Phase 4 einmal echt durchgelaufen ist, kommen keine
neuen Funktionen dazu. Jede Phase ist ein eigenes Paket: prüfen (`node selfhost/verify.mjs`), übernehmen, online, kurz melden.

## Phase 1 – Altlasten raus (für Nutzer unsichtbar)
- ✅ Alte Oberfläche `app/`, `components/` und der frühere Website-Baukasten gelöscht (rund 10.000 Zeilen, 600 Pakete weniger).
- ☐ Server-Funktionen, die die App nicht mehr aufruft, einzeln prüfen und entfernen (alter GitHub-Login, Übung, Datei-Editor,
  alter Chat). Der Anschluss an ChatGPT/Claude bleibt.
- ☐ Dienste auf dem Server: alte Vorschauen (PR16, PR17, R25) und kaputte Dienste abschalten.
- ☐ Alte Studio-Ordner in `/root` (49, rund 112 MB): Liste an Marco, neueste Sicherung bleibt.
- ☐ Offene Korrektur #144 (Zentrale ohne Agenten-Dienst) prüfen und übernehmen.

## Phase 2 – Agenten: Jobs und Einweisung
- ☐ Fünf Jobs statt acht: Leitung, Entwicklung (mit Oberflächen), Recherche (mit Strategie), Prüfung (mit Sicherheit),
  Text und Gestaltung. Kundendienst entfällt. Wer schon eingestellt ist, bleibt.
- ☐ Fester Einweisungszettel pro Job: wer, was er liefert, was er nicht tut, Werkzeuge und wann, wann fertig;
  Charakter höchstens zwei Sätze, nur Ton. Herr Grau behält seinen Humor: erst Inhalt, dann Spruch.
- ☐ Kein „Ich übernehme“ ohne Folge: zusagen nur, was in derselben Antwort kommt oder was Studio danach wirklich auslöst.
- ☐ In einer Aufgabe bekommt der Agent das ganze Gespräch der Aufgabe, nicht nur die letzten 10 gekürzten Nachrichten.
- ☐ „Agent fragt Agent“ vorerst aus (die Antwort kommt beim Fragenden nie an).
- ☐ Prüffragen pro Job, die bei jeder Änderung laufen.

## Phase 3 – Oberfläche schlanker
- ☐ Start: drei Bereiche (Wartet auf dich · Läuft gerade · Projekte). Kontingent, Verbrauch, 7 Tage nach Mein Konto.
- ☐ Testaufgaben „TEST UX …“ sowie die Projekte „Probeprojekt“ und „Übung – Analyse“ archivieren (nicht löschen).
- ☐ OBERFLAECHE.md an Phase 2 und 3 anpassen und kürzen.

## Phase 4 – Einmal echt durchspielen (Marco und Claude zusammen)
- ☐ Kleines Testprojekt: Ziel → Herr Grau plant → Otto ändert Code → Prüfung → Freigeben → online.
  Braucht von Marco: „ChatGPT fürs Programmieren“ verbinden und ein leeres Projekt auf GitHub.
  Repariert wird nur, was dabei hakt.

## Phase 5 – Beschreibungen ausmisten
- ☐ Im Blick bleiben nur: OBERFLAECHE, DECISIONS, WORKLIST, ANLEITUNG, OPERATIONS, SECURITY. Der Rest geht nach `docs/archive/`.

## Später (vereinbart, nicht im Bau)
GitHub-Organisation · eigener Hoster · weitere Modelle · eigener PC als Arbeitsort · Agenten-Zugang für Markus.
