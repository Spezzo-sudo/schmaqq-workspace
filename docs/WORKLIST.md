# Arbeitsliste SCHMAQQ Studio

Stand 12.12.2026. Eine Liste für alle (Marco, Markus, Claude Code, Codex). Die alte Liste liegt in
`docs/archive/WORKLIST-20261208.md`. Verbindlich bleiben [OBERFLAECHE.md](OBERFLAECHE.md) und [DECISIONS.md](DECISIONS.md).

**Leitlinie (Marco, 08.12.2026): erst abspecken, dann polieren.** Bis Phase 4 einmal echt durchgelaufen ist, kommen keine
neuen Funktionen dazu. Jede Phase ist ein eigenes Paket: prüfen (`node selfhost/verify.mjs`), übernehmen, online, kurz melden.

## Phase 1 – Altlasten raus (für Nutzer unsichtbar)
- ✅ Alte Oberfläche `app/`, `components/` und der frühere Website-Baukasten gelöscht (rund 10.000 Zeilen, 600 Pakete weniger).
- ⏸ Server-Funktionen, die die App nicht mehr aufruft: **nach Phase 4**. Alter GitHub-Login und Programmierweg sind verflochten;
  erst der echte Durchlauf zeigt, welcher Weg gebraucht wird. Der Anschluss an ChatGPT/Claude bleibt.
- ✅ Alte Vorschauen (PR16, PR17, R25) abgeschaltet (nicht gelöscht), kaputte Dienste bereinigt.
- ✅ 38 alte Studio-Ordner aus `/root` in `/root/.papierkorb-studio-20261208` verschoben (Marco: „Jupp los“).
- ✅ Korrektur #144 übernommen.

## Phase 2 – Agenten: Jobs und Einweisung
- ✅ Fünf Jobs statt acht: Leitung, Entwicklung (mit Oberflächen), Recherche (mit Strategie), Prüfung (mit Sicherheit),
  Text und Gestaltung. Kundendienst entfällt. Wer schon eingestellt ist, bleibt.
- ✅ Fester Einweisungszettel pro Job: wer, was er liefert, was er nicht tut, Werkzeuge und wann, wann fertig;
  Charakter höchstens zwei Sätze, nur Ton. Herr Grau behält seinen Humor: erst Inhalt, dann Spruch.
- ✅ Kein „Ich übernehme“ ohne Folge: zusagen nur, was in derselben Antwort kommt oder was Studio danach wirklich auslöst.
- ✅ In einer Aufgabe bekommt der Agent das ganze Gespräch der Aufgabe, nicht nur die letzten 10 gekürzten Nachrichten.
- ✅ „Agent fragt Agent“ bleibt: So übergibt Herr Grau in einer Aufgabe, die Antwort des Kollegen ist das Ergebnis. Herr Grau ist jetzt eingewiesen, nicht nachträglich zusammenzufassen.
- ✅ Prüfung pro Job (Test): jede Einweisung hat „liefert / tut nicht / fertig“, die Frage wird nie abgeschnitten.
- ☐ Echte Antworten der fünf Jobs mit Marco ansehen (in Phase 4).

## Umbau (Plan vom 08.12.2026, Marco: „klingt vernünftig“)
- ✅ A Ehrlich anzeigen, was passiert (#148).
- ☐ B Echter Durchlauf mit Klimafinder. Zugang am Testtag prüfen. Eine Verbindung wurde am 10.12. gemeldet.
- ◐ F1 Vorschau als eigener Benutzer (Sicherheitslücke). F2–F5 danach: zwei Arbeitsplätze mit eigenem Benutzer, Runner mit mehreren Aufträgen, gerechte Verteilung (ein Auftrag pro Projekt, höchstens 2), Umschalten zuletzt.
- ✅ C Einrichten in einem Rutsch (Checkliste), allein im Projekt selbst freigeben, Freigeben übernimmt gleich mit.
- ✅ E Herr Grau meldet sich nach Kollege und Prüfung einmal automatisch zurück und schlägt den nächsten Schritt vor.
- ☐ D Eine ChatGPT-Anmeldung: Schlüssel nur beim Programmier-Werkzeug, Chat bekommt kurzlebigen Zugang (vorher mit Probeschlüssel prüfen).

## Phase 3 – Oberfläche schlanker
- ✅ Im Entwicklungszweig sind Aufgaben, Entscheidungen, Blockaden, laufende Arbeit und Projekte getrennt. Kontingent und Verbrauch stehen unter „Mein Konto“.
- ✅ Probeprojekt einschließlich der vier TEST-UX-Aufgaben bereits archiviert. Keine Änderung an Bestandsdaten.
- ☐ Die persönliche Übung bleibt bis zur Entscheidung der betroffenen Person bestehen.
- ✅ Oberflächenbeschreibung, Anleitung und Status aktualisiert.
- ☐ Nach Prüfung separat übernehmen und für den Betrieb freigeben.

### Mobile Orientierung am 12.12.2026
- ✅ Im Entwicklungszweig führen Projektkarten zum Überblick. Aufgaben, Team und Ergebnisse bleiben vom Handy aus erreichbar.
- ✅ Projektübergreifende Teamaufgaben, Rückblick je Browser und gemeinsame Behandlung von Hindernissen.
- ☐ Auf echten Geräten die Bildschirmtastatur, schmale Displays, Zurück-Geste und Rückkehr nach einer Unterbrechung prüfen.

## Phase 4 – Einmal echt durchspielen (Marco und Claude zusammen)
- ☐ Im aktiven Klimafinder-Projekt die Teilnahme beider Personen bestätigen. Am 12.12. war kein aktives Projekt für beide Konten sichtbar. Rollen nur nach ausdrücklicher Freigabe ändern.
- ☐ Markus prüft mit seinem Konto den Projektzugang und das Programmierkonto. Einen kleinen Auftrag mit eindeutig prüfbarem Ergebnis wählen.
- ☐ Herr Grau schlägt den Plan vor. Markus nimmt ihn in der Zentrale an. Otto liefert die Änderung, Frau Kern prüft sie.
- ☐ Marco prüft mit seinem Konto die Vorschau, gibt genau diese Fassung frei oder fordert eine Korrektur an. Übernahme und Online-Stand getrennt dokumentieren. Veröffentlichung braucht eine eigene Freigabe.
- ☐ 14 Tage ab dem ersten gemeinsamen Durchlauf beobachten. Pro Auftrag Datum, Ergebnis, notwendige Eingriffe, fehlende Entscheidungen und fehlerhafte Statusmeldungen festhalten. Ziel sind zehn Abschlüsse, keine übersehene Freigabe oder falsche Statusmeldung und Orientierung am Handy in unter zehn Sekunden.

## Phase 5 – Beschreibungen ausmisten
- ✅ Aktuelle Zuständigkeiten und frühere Planungsstände gekennzeichnet. Die in AGENTS.md referenzierten Einstiegsdokumente bleiben erreichbar.
- ☐ Nach der Abnahme historische Beschreibungen mit ihren Querverweisen ins Archiv verschieben.

## Später (vereinbart, nicht im Bau)
GitHub-Organisation · eigener Hoster · weitere Modelle · eigener PC als Arbeitsort · Agenten-Zugang für Markus.
