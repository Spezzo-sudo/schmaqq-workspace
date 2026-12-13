# Entscheidungsprotokoll

Kurz, datiert, verbindlich. Neue Entscheidungen oben. Was hier steht, gilt, bis ein neuer Eintrag es ändert.

## 13.12.2026 (Lagebild und technische Fehler)
- Anlass: erster echter Test im Projekt „Klimafinder 3.0“. Lukas kündigte eine Änderung an, bevor etwas passiert war; ein Serverfehler kam als sein Bericht mit Fachwörtern; Herr Grau schlug daraufhin eine Aufgabe „Ausführungsdienst reparieren“ vor; „Prüfen“ wurde Lukas zugeschrieben. Kurz: Die Agenten kannten ihren Auftrag und ihren Teil im Ganzen nicht.
- **Lagebild:** Jeder Agent bekommt vor allen Daten ein von Studio aus dem echten Stand berechnetes Lagebild: Mission (Titel und Ziel in einer Zeile), „So arbeitet dieses Team“ (feste Regeln, mit den Namen von Leitung und Prüfung), das Team mit deutschen Jobnamen („Lukas – Entwicklung“, keine Rollenkennungen, keine Modellnamen), in einer Aufgabe ihr Stand (offen, Programmierlauf läuft, Änderung liegt vor und wartet auf Prüfung, Urteil der Prüfung, zur Freigabe gegeben, freigegeben, übernommen, technischer Fehler, nichts geändert) und „Deine Rolle jetzt“ in einem Satz je Job und Stand.
- **Technische Fehler meldet Studio, nicht das Team:** Scheitert ein Programmierlauf (abgebrochen vom Server, unterbrochen, oder nichts geändert und die Meldung zeigt, dass er gar nicht arbeiten konnte: Programm startet nicht, kaputte Kopie, kein Zugriff, kein Netz), schreibt Studio eine Zeile ins Gespräch der Aufgabe. Die wörtliche Meldung sieht nur der Inhaber von Studio, eingeklappt unter „Einzelheiten“. Keine Prüfung, keine Rückmeldung von Herrn Grau, die Aufgabe bleibt, wie sie war; der Kasten „Jetzt“ bietet „Nochmal“ (derselbe Auftrag für denselben Kollegen). Herr Grau schlägt nie Aufgaben vor, um Studio, Server oder Werkzeuge zu reparieren.
- **Nichts ankündigen vor dem Ergebnis:** Startet ein Kollege einen Programmierlauf, ersetzt Studio seine Antwort durch den einen Satz „Ich setze das jetzt um.“ (auch die Anleitung fürs Modell sagt nur das). Der Kasten „Jetzt“ und die Auftragszeile sagen „<Name> programmiert …“; was herauskam, ist seine Meldung nach dem Lauf.
- **Meldung in einfachen Worten:** Der Programmierlauf bekommt als letzten Satz die Bitte, für Nicht-Entwickler in höchstens drei Sätzen zu schreiben, was er geändert und geprüft hat und was die Person jetzt tun kann, ohne Fachwörter. Studio zeigt davon höchstens drei Sätze und lässt Sätze mit Fachwörtern (Commit, Branch, Diff, Git, Worktree …) weg; der ganze Text bleibt beim Lauf.
- **Briefing der Leitung:** Herr Grau nennt Jobs nur deutsch (Leitung, Entwicklung, Recherche, Prüfung, Gestaltung und Text), schreibt nie, dass die Entwicklung ihr Ergebnis selbst prüft (prüfen tut die Prüfung im Team, sonst die Person), und schlägt einmal vor, jemanden für Prüfung einzustellen, wenn Codearbeit ansteht und niemand prüft. Die Entwicklung prüft und gibt die eigene Änderung nie frei.
- **Nachbesserung nach Prüfung (13.12.2026):** Im festen Teil des Lagebilds stehen nur Studios eigene Angaben (Regeln, Jobnamen, Stand, Rolle); Projekttitel, Ziel, Aufgabentitel und Namen stehen als Daten im Block „MISSION UND TEAM“ danach. Ein technischer Fehler wird nur aus dem erkannt, was Lauf und Server festhalten (fehlgeschlagen, unterbrochen, Fehlermeldung von Codex, Befehl ließ sich gar nicht ausführen), nie aus dem Text des Modells; eine Rückfrage ohne Änderung bleibt Lukas' Antwort, und Herr Grau meldet sich wie gewohnt. Ist die ChatGPT-Anmeldung fürs Programmieren abgelaufen, sagt Studio: „Deine ChatGPT-Anmeldung fürs Programmieren ist abgelaufen. Bitte neu verbinden (Mein Konto → KI-Zugänge), dann „Nochmal“.“ Fehlertext, Schlusswort und die Fehler- und Befehlszeilen im Protokoll eines Programmierlaufs sehen nur die Person, die ihn gestartet hat, und der Inhaber von Studio. Die einfache Meldung behält Dateinamen, trifft nur genau die Fachwörter (nicht „Differenz“, „Branche“) und verliert nie den Grund, warum nichts geändert wurde (Fachwörter werden dann ersetzt).

## 12.12.2026 (Scroll-Hinweis als Balken)
- Marco: Der runde Pfeil gefiel nicht und lag auf Zeilen. Jetzt ein länglicher Balken an der unteren Kante, der sagt, welcher Abschnitt als Nächstes kommt, und dorthin scrollt; mit kurzer Einblend-Animation. Baut auf Codex' Stand (Pfeil in Zentrale und Projektüberblick) auf.

## 12.12.2026 – Mobile Projektübersicht

- Der Einstieg über eine Projektkarte öffnet den Überblick. Ein neues Projekt beginnt im Chat. Direkte Links auf Aufgaben und Gespräche bleiben erhalten.
- Der Balken zeigt die Verteilung der Aufgaben nach Zustand. Jede aktive oder erledigte Aufgabe zählt einmal. Abgebrochene Arbeiten fallen aus der Zählung.
- Der Rückblick verwendet einen Zeitstempel im Browser je Konto. Eine Übernahme gilt für sich allein noch nicht als bestätigte Veröffentlichung.

## 12.12.2026 – Zentrale

- Die persönliche Aufgabenliste folgt derselben Entscheidung wie „Bei dir“. Vorschläge verwenden die Entscheidungskarte des Gesprächs und die dort geltenden Rechte.
- Die Zentrale zeigt offene Schritte, Hindernisse, laufende Aufträge und Projekte. Das Konto enthält die Verbrauchsübersicht.
- Für die Abnahme bleiben der gemeinsame Praxistest und die anschließende Beobachtung über 14 Tage offen.

## 10.12.2026 (Sicherheitsprüfung Stufe 2, Nachbesserung)
- **GitHub verbindet nur der Inhaber:** Installationen trägt nur der Studio-Inhaber ein; ein Eintrag wird nie überschrieben. Vorher konnte ein Mitglied im eigenen Installationsablauf eine fremde Installations-Nummer melden und so den Eintrag übernehmen. Nummern und Kontonamen sieht nur der Inhaber. Schlüssel gibt es nur für Installationen des Inhabers und Repositorys, die er in einem Projekt einträgt, das er leitet.
- **Neue Server-Worker:** `register-worker.mjs` markiert das registrierte Gerät gleich als Server-Worker; die Anzeige stimmt sofort.
- **Altes Sitzungscookie nur bis 17.12.2026:** Danach liest Studio nur noch `__Host-studio_session`; Abmelden löscht das alte Cookie auch für schmaqq.com.

## 09.12.2026 (Sicherheitsprüfung Stufe 2)
- **Server-Status vergibt nur der Betreiber:** Ein Runner kann „server“ melden, zählt aber nur dann als Server-Worker, wenn der Betreiber das Gerät markiert hat (`node selfhost/server-worker.mjs grant <Geräte-ID>`). Alle anderen gelten als PC: kein GitHub-App-Schlüssel, keine Live-Vorschau, keine Team-Werkstatt. Der bestehende Server-Worker (Gerät des Studio-Inhabers, das schon „server“ meldet) wird beim ersten Start einmal übernommen, ohne Handgriff. Wird ein Gerät gesperrt, verliert es den Status.
- **GitHub-Zugang gehört zum Projekt:** Einen Schlüssel gibt es nur für das Repository, das im Projekt eingetragen ist, und nur wenn die Person, die es eingetragen hat, das Projekt leitet und Studio auf GitHub selbst Zugriff darauf gegeben hat (oder der Studio-Inhaber ist). Ein fremdes Repository im eigenen Projekt eintragen oder dessen Besitzer als Admin dazuholen bringt nichts. Die Repository-Auswahl zeigt nur eigene Freigaben (dem Inhaber alle).
- **Live-Vorschau nur auf Ports 3000–3999:** Die Vorschau leitet nie an andere Dienste des Servers weiter. Projekte mit anderem Port stellen ihn um; Studio sagt das beim Einrichten.
- **Browserschutz:** Über HTTPS heißt das Sitzungscookie `__Host-studio_session` (alte Anmeldungen werden einmal übernommen). Die App hat eine Content-Security-Policy (nur eigene Dateien; Formular nur zu Studio und einmal zu GitHub für die App-Anlage) und HSTS für ein Jahr (`includeSubDomains` gilt nur unterhalb von studio.schmaqq.com; die Vorschau-Adresse ist ein eigener Host mit eigenem HSTS). Ein GET öffnet keinen Pull Request mehr.
- **Kleinigkeiten:** Archivierte Projekte sind auch über `/api/room` schreibgeschützt; die Anmeldung antwortet bei unbekannter E-Mail genauso langsam; Passwort ändern trennt verbundene Rechner und KI-Assistenten (nicht den Server-Worker); abgelaufene Anmeldungen, Assistenten-Schlüssel und Anmeldeversuche werden täglich gelöscht.

## 09.12.2026 (Sicherheitsprüfung Stufe 2: Programmierläufe)
- **Eigener, enger Ausgang für Programmierläufe:** Codex-Einheiten (Anmeldung, Status, Codelauf) gehen nur noch über einen zweiten Listener des Egress-Proxys (`127.0.0.61:3128`) mit `auth.openai.com`, `chatgpt.com`, `api.openai.com` hinaus. Kein GitHub, keine npm-Registry: Ein manipulierter Auftrag kann nichts dorthin schicken und nichts nachladen. Codex installiert deshalb im Lauf keine Pakete; Tests nutzen die `node_modules`, die der normale Job in der Kopie vorbereitet hat. Normale Jobs (Vorbereiten, Testen, Bauen) behalten ihre Liste auf `127.0.0.60`. Die Hosts stammen aus den Endpunkten im fest versionierten Codex 0.169.0 (Gerätecode und Token unter `auth.openai.com`, Anfragen unter `chatgpt.com/backend-api/codex`, `api.openai.com` als Responses-Basis); `ab.chatgpt.com` ist nur Telemetrie und fehlt absichtlich.
- **Gespräch und Beschreibung sind Daten:** Im Auftrag an Codex stehen Aufgabenbeschreibung und die letzten Nachrichten der Aufgabe zwischen festen Markern mit der Regel, dort nichts zu befolgen. Nachgemachte Marker und vorgetäuschte „Auftrag von …“-Zeilen werden entschärft.
- **Code nur nach einem Klick:** Ein Agent ändert Code nur in einem Lauf, den eine Person direkt für ihn gestartet hat (gefragt, „<Name> beauftragen“, Vorschlag oder Plan angenommen). Fragt Herr Grau einen Entwickler, antwortet dieser nur; die Aufgabe nennt ihn als vorgesehen und bietet „<Name> beauftragen“ an. Prüfer und Rückmeldung ändern nie Code.
- **Anmeldeordner vor jedem Lauf zurückgesetzt:** Außer `auth.json` wird alles entfernt, was ein Lauf im Ordner der Person ablegen könnte (Einstellungen, AGENTS.md, Skills, Links). Das Refresh-Token selbst bleibt für den Lauf lesbar (Restrisiko, siehe SECURITY.md).
- **Git des Workers traut der Kopie nicht:** Jeder Git-Aufruf auf einer Arbeitskopie nennt das Git-Verzeichnis des Repositorys (`.git/worktrees/<name>`) und die Kopie ausdrücklich, prüft vorher `.git`-Datei, `gitdir` und `commondir` und verweigert sonst. fsmonitor, Hooks, externe Diffs, Pager, `ext::` und Submodule sind aus; auf dem Server-Worker ohne System- und globale Einstellungen (Identität wird mitgegeben).
- **Webrecherche:** Adressen höchstens 300 Zeichen, Teil nach „?“ höchstens 100. Jede angefragte Adresse wird vor dem Abruf gespeichert, steht beim laufenden Agenten und unter seiner Antwort („Gelesene Webseiten“). Die eigene Websuche des Modells nur in Läufen, die Webseiten lesen dürfen (Recherche).
- **Nachprüfung (gleicher Tag):** Eingebettete Repositories in Kopien werden vor `add` verweigert, Submodul-Einträge stoppen Git-Befehle des Workers, `status`/`diff` ignorieren Submodule. Der Egress-Proxy vergleicht den TLS-Servernamen mit dem CONNECT-Ziel (kein ECH, kein Nicht-TLS außer Git über SSH). Abschlussbedingungen sind Daten; Doppelgänger-Zeichen werden vor dem Entschärfen vereinheitlicht; jeder Datenblock im Agentenauftrag hat ein Ende.
- **Profil ist Daten:** Schwerpunkt und Charakter (auch das „Warum“ beim Einstellen) stehen im Datenteil, nach der festen Einweisung. Denkstufen aus Profilen gelten nur, wenn der Modellkatalog sie für das Modell anbietet. Wer ein Profil bearbeiten darf, bleibt unverändert (eigene Prüfung).

## 09.12.2026 (Einrichten in einem Rutsch, allein freigeben, Freigeben übernimmt gleich mit – Baustein C)
- **Checkliste „Bereit zum Bauen“:** Statt eines Schritts nach dem anderen sieht die Person in einer Code-Aufgabe alle drei Punkte auf einmal (Code verbunden, Arbeitsplatz bereit, ChatGPT fürs Programmieren verbunden) mit ✓/○ und genau einem Knopf für den ersten offenen Punkt. Der Server liefert alle drei für die ansehende Person (`codeChecks`, gleiche Regel wie der Programmierlauf); auf einem eigenen PC zählt ChatGPT als erledigt.
- **Allein im Projekt = allein freigeben:** Darf sonst niemand im Projekt freigeben (Projektleitung oder Prüfer; wer nur zuschaut, nur entwickelt oder entfernt ist, zählt nicht), gibt der Autor bzw. die Projektleitung die eigene Änderung selbst frei, auch bei „Zweite Person gibt frei“. Geprüft auf dem Server bei jeder Freigabe (Code, sonstige Ergebnisse, Zählung) und noch einmal beim Übernehmen: Ist inzwischen jemand dazugekommen, der freigeben darf, reicht die eigene Freigabe nicht mehr. Mit persönlichem GitHub-Zugang bleibt die eigene Freigabe in Studio (GitHub nimmt sie vom Autor nicht an); verlangt GitHub beim Zusammenführen eine zweite Person, sagt Studio das so.
- **Freigeben und übernehmen:** Darf die freigebende Person auch übernehmen (Autor oder Projektleitung), macht ein Knopf beides in einer Anfrage, mit denselben Prüfungen wie das einzelne Übernehmen. Die Freigabe wird zuerst gespeichert; klappt das Übernehmen nicht, bleibt sie, der Grund steht an der Aufgabe, „Nochmal übernehmen“ führt nie doppelt zusammen. Die Frage „Wo soll man das Ergebnis sehen?“ beantwortet die Projektleitung im selben Fenster.

## 09.12.2026 (Herr Grau schließt den Kreis, Baustein E)
- **Einmal zurückmelden, automatisch:** Hat Herr Grau Arbeit übergeben (er fragt einen Kollegen in der Aufgabe, oder die Person nimmt seinen Vorschlag oder Plan an), bekommt er genau einen weiteren Auftrag in dieser Aufgabe, sobald die Arbeit fertig ist und nichts mehr wartet oder läuft: nach der Antwort des Kollegen, bei Code nach dem Urteil der Prüfung (ohne Prüfer nach Ottos Meldung) und erst, wenn kein Programmierlauf der Aufgabe mehr offen ist.
- **Was er darf:** höchstens drei Sätze, was herauskam und was jetzt ansteht; das Ergebnis nicht wiederholen. Einen nächsten Schritt nur als Vorschlag (Aufgabe oder Plan, die Person nimmt an). Kein Kollegen-Fragen, kein Einstellen.
- **Grenzen:** zählt als Schritt der Kette und zahlt die Person, die sie gestartet hat; geht auch bei voller Warteschlange wie eine Übergabe. Nie nach seinem eigenen Lauf (keine Schleife), nicht nach Stopp, nicht an der Grenze, nicht nach einem abgebrochenen Lauf, nie zweimal für denselben Moment.
- **Einweisung angepasst:** Statt „fasst Ergebnisse nicht nachträglich zusammen“ jetzt „meldet sich einmal kurz zurück, ohne das Ergebnis neu zu schreiben“. In der App: „Herr Grau meldet sich zurück“.

## 08.12.2026 (Vorschau mit eigenem Benutzer)
- **Sicherheitslücke geschlossen:** Eine Live-Vorschau ist Projektcode, der weiterläuft, während andere Aufträge starten. Sie lief unter demselben Benutzer wie Programmierläufe und hätte über `/proc/<pid>/root` deren Dateien lesen können, auch die ChatGPT-Anmeldung. Jetzt läuft sie als `schmaqq-live` (nur die gemeinsame Gruppe für die Arbeitskopie). Erster Schritt von Baustein F (mehrere Aufträge gleichzeitig); der Bauplan für F und D steht in der Arbeitsliste.

## 08.12.2026 (Ehrlich anzeigen, was passiert)
- **Kein Auftrag, der nicht klappen kann:** Nimmt jemand einen Plan oder Vorschlag an und Herr Grau hat für eine Code-Aufgabe einen Entwickler genannt, startet Studio ihn nur, wenn er wirklich Code ändern kann (Projekt hat Code, ein Arbeitsplatz ist erreichbar, auf dem Team-Server ist das ChatGPT fürs Programmieren verbunden). Sonst bleibt die Aufgabe offen, er ist als vorgesehen vermerkt, und „Jetzt“ zeigt den Einrichtungsschritt, danach „<Name> beauftragen“. Kein automatischer späterer Start.
- **Übergeben heißt in Arbeit:** Mit der Übergabe steht die Aufgabe auf „In Arbeit“; solange ein Agent in der Aufgabe beauftragt ist, gibt es kein zweites „<Name> beauftragen“.
- **Nicht verbunden ≠ nicht erreichbar:** Ohne verbundenes ChatGPT sagt die Auftragszeile „Verbinde zuerst dein ChatGPT“, mit Weg zu „KI-Zugänge“.
- **Aufgabenliste in vier Gruppen:** Bei dir · Offen · Läuft · Erledigt, nach denselben Regeln wie die Kurzstatus der Aufgaben.
- **Nur sagen, was passiert:** Herr Grau „schlägt vor“, wen das Team noch braucht (einstellen entscheidet die Person); „Danach übernimmt <Autor> sie“; im Ablauf „Du schaust es an und gibst frei“, wenn der Admin allein freigeben darf; die Karte zu einem angenommenen Plan sagt pro Aufgabe, wer anfängt, wer auf die Einrichtung wartet und was auf jemanden wartet.

## 08.12.2026 (Jobs und Einweisung der Agenten)
- **Fünf Jobs, fünf im Team:** Leitung (Herr Grau), Entwicklung, Recherche, Prüfung, Gestaltung und Text. Oberflächen zählt zu Entwicklung, Strategie zu Recherche, Sicherheit zu Prüfung; Kundendienst entfällt. Pro Job einer, auch für früher Eingestellte (Lena als Oberflächen belegt Entwicklung). Wer schon da ist, bleibt.
- **Feste Einweisung pro Job, von Studio gesetzt** (`selfhost/agent-roles.mjs`): was er liefert, was er nicht tut, wann er fertig ist. Dazu Regeln für alle: nur zusagen, was in derselben Antwort kommt oder was Studio sichtbar auslöst; bei Unklarheit genau eine Rückfrage; Charakter nur für den Ton. Herr Grau: „erst der Inhalt, dann höchstens ein trockener Satz“.
- **Vorgeschichte:** In einer Aufgabe liest der Agent bis zu 40 Nachrichten dieser Aufgabe (je bis 1500 Zeichen) statt 10 × 600. Wird es zu lang, fallen die ältesten weg, nie die Frage.
- **Agent fragt Agent bleibt:** Es ist Herrn Graus Weg zu übergeben; die Antwort des Kollegen ist das Ergebnis der Aufgabe.

## 08.12.2026 (Abspecken vor Polieren)
- **Befund:** 13 Agenten-Antworten und kein einziger echter Programmierlauf stehen rund 650 Dateien, 35 Tabellen und 175 Beschreibungsdateien gegenüber. Marco: „grundlegendes Übergewichtsproblem“.
- **Beschluss (Marco):** fünf Phasen nach [WORKLIST.md](WORKLIST.md): Altlasten raus, Jobs und Einweisung der Agenten, schlankere Oberfläche, einmal echt durchspielen, Beschreibungen ausmisten. Keine neuen Funktionen, bis der echte Durchlauf geklappt hat.
- **Jobs:** fünf statt acht (Leitung, Entwicklung, Recherche, Prüfung, Text und Gestaltung). Grundlage: Erfahrungen aus Anthropic (Ziel, Ergebnisform, Werkzeuge, Grenzen pro Auftrag), UC Berkeley (Fehler entstehen meist zwischen Agenten) und Wharton (Charakter ändert nur den Ton, nicht die Qualität).
- **Herr Grau behält seinen Humor** (Marco: „finds nicht so schlecht“), aber erst Inhalt, dann Spruch.
- **Gelöscht:** alte Oberfläche `app/` und `components/`, früherer Sites/Cloudflare-Starter, alte Abnahme-Skripte R23–R27. Die online laufende App ist davon unberührt (gleiche gebaute Dateien).

## 25.11.2026 (Kein Auftrag geht mehr still verloren)
- **Plan annehmen bei voller Warteschlange:** Bisher legte Studio die Aufgaben an, startete den genannten Kollegen aber nicht, wenn schon 5 Aufträge warteten, ohne Hinweis. Jetzt reiht Studio ihn immer ein (höchstens 6 pro Plan, da „Plan annehmen“ eine bewusste Entscheidung ist); in der Aufgabe steht „wartet (Platz N)“. Die Grenze von 5 gilt weiter für neue Fragen.
- **Frage ohne gestarteten Auftrag:** Nachricht und Auftrag sind zwei Schritte. Scheitert der zweite, stand die Nachricht bisher ohne Antwort und ohne Hinweis im Chat. Jetzt meldet der Server eigene Fragen an Agenten der letzten 24 Stunden, zu denen es keinen Auftrag gibt, als „nicht angekommen“; „Nochmal“ schickt dieselbe Nachricht erneut. Direkt nach dem Senden sagt der Chat, warum. Ein einziger Schritt auf dem Server folgt mit „Agent fragen“ (Empfängerfeld), siehe Diskussionsentwurf Agentenkommunikation vom 24.11.2026.

## 22.11.2026 (Start als Zentrale, Gespräche im Projekt, „fürs Team sichtbar“)
- **Start ist die Zentrale** (Marco: „eine richtig gute Übersicht über die ganze Seite“): keine Projektspalte mehr daneben, auch auf dem Desktop nicht. Blöcke: Wartet auf dich, Gerade am Arbeiten, Projekte, Zuletzt bewegt, Dein ChatGPT (Kontingent und Verbrauch), Die letzten 7 Tage, Dein Team. Eine Abfrage `/api/overview` liefert alles; sie zählt nur, was die Person ohnehin lesen darf.
- **Im Projekt nur das Projekt**: links (Handy: Reiter „Gespräche“) alle Gespräche dieses Projekts: Projektchat, mit Agenten, mit Menschen, fürs Team sichtbare Chats anderer, Aufgaben. Andere Projekte erreicht man über „‹ Zentrale“.
- **Private Chats: Weg C** (Marco: „wir nehmen C“): jede Person entscheidet pro Chat, ob er privat bleibt oder **fürs Team sichtbar** ist. Mit einem Agenten entscheidet die Person allein, zwischen zwei Menschen müssen beide zustimmen. Sichtbar heißt: alle im Projekt lesen mit, nur die Beteiligten schreiben, Agenten lesen weiter nur den Projektchat. Gespeichert pro Chat in `workspace_meta` (`chat:v1:shared:…`), ohne neue Tabelle. Geprüft auf dem Server (`/api/room/chat`), nicht nur in der Oberfläche.
- **Kontingent**: ChatGPT schreibt in das Protokoll jedes Programmierlaufs, wie viel vom kurzen Fenster (einige Stunden) und vom Wochenfenster verbraucht ist. Studio liest das am Ende jedes Laufs mit und zeigt den neuesten Stand der eigenen Läufe auf Start („Stand <Zeit>“). Für Chat-Antworten gibt es diese Meldung nicht; ohne Programmierauftrag steht „Noch keine Angabe“.
- Handy und Desktop haben dieselben Funktionen, nur anders angeordnet.

## 20.11.2026 (Chat-Anmeldung selbst verbinden: gebaut)
- Wer in KI-Zugänge bei „Gespräche und Recherche“ auf „Mit ChatGPT verbinden“ tippt, bekommt einen freien **Platz** (eigener Benutzer und Dienst auf dem Server, beim Deploy einmal angelegt, Start mit 10). Der Dienst des Platzes führt die Geräte-Anmeldung aus, Studio zeigt Link und Code, danach beantwortet derselbe Dienst die Agenten dieser Person. Marcos bestehender Dienst bleibt fest ihm zugeordnet. Ausführlich: `docs/ENTWURF_CHAT_ANMELDUNG.md`.

## 20.11.2026 (Zwei Anmeldungen, jede Person selbst)
- **Beschluss (Marco):** Es bleibt bei **zwei Anmeldungen bei ChatGPT, und jede Person macht beide selbst**: (1) **Gespräche und Recherche**, (2) **Code ändern**. Beide einmalig pro Person, nicht pro Agent und nicht pro Projekt, beide in Mein Konto → KI-Zugänge. Niemand wartet darauf, dass der Inhaber etwas am Server einrichtet. Wer einen Agenten anstößt, zahlt mit dem eigenen Konto.
- **Ist-Stand:** (2) kann die Person selbst verbinden. (1) richtet heute der Betreiber von Hand ein (eigener Dienst und eigener Benutzer auf dem Server pro Person, `hermes auth add openai-codex`); nur Marco ist eingerichtet. Das ist die offene Lücke.
- **Ziel für (1):** „Verbinden“ in KI-Zugänge startet dieselbe Geräte-Anmeldung wie bei (2), aber für den Chat-Weg, mit einem eigenen, abgeschotteten Ordner pro Person. Ein gemeinsamer Chat-Dienst nimmt Aufträge für alle an und startet die Antwort jeweils mit dem Ordner der fragenden Person. Der Job-Starter arbeitet heute einen Auftrag nach dem anderen ab; ob Chat-Antworten darüber laufen dürfen oder ein eigener Weg nötig ist, wird vor dem Bau entschieden (Entwurf in `docs/`).

## 20.11.2026 (Verbrauch sichtbar)
- Studio liest am Ende jedes Programmierlaufs die Verbrauchszahlen von Codex (`turn.completed`: neu gelesen, aus dem Zwischenspeicher, geschrieben, Denkanteil), speichert sie im Ergebnis des Laufs und zeigt die Summe pro Aufgabe. Ohne Meldung keine Zahl; Läufe ohne Meldung werden nur gezählt. Eine Übersicht über Aufgaben und Zeit folgt, wenn echte Zahlen vorliegen.

## 20.11.2026 (Übergabepaket für Programmierläufe)
- Der Auftrag an Otto ist ein **Übergabepaket** in fester Reihenfolge: zuerst, was sich nie ändert (arbeite nur hier, lies nur Nötiges, nichts veröffentlichen), dann Aufgabe, „Fertig, wenn“ und Bereich, dann das **bisherige Gespräch der Aufgabe** (die letzten 8 Nachrichten von Menschen und Kollegen, mit Namen), zuletzt die Anweisung des Agenten. Die Anweisung steht hinten, damit das Kürzen sie nie wegnimmt. Gleicher Anfang heißt: der Anbieter kann seinen Zwischenspeicher nutzen.
- Agenten, die Otto beauftragen, schreiben hinein, was früher falsch war und was jetzt anders sein soll; er kennt sonst nur Aufgabe, Gespräch und Anweisung.
- **Nicht** Teil davon: die Sitzung der anderen Person (bleibt privat) und Änderungen in deren Arbeitskopie. Fortsetzen der Sitzung (Phase 4) folgt nach der Messung.

## 19.11.2026 (Modell und Denkstufe pro Agent, Modellkatalog)
- Jeder Agent hat sein **eigenes Modell und seine eigene Denkstufe**, getrennt für Gespräch und für Programmieren. Leer heißt Standard (Studio bzw. Codex). Vorher galt eine feste Liste (`STUDIO_AGENT_MODELS`) und für alle dieselbe Stufe; Ottos Programmierläufe bekamen gar keine Einstellung.
- Der **Modellkatalog** liegt in der App (Mein Konto → Studio verwalten → KI-Modelle), gefüllt aus dem Katalog des installierten Codex (`codex debug models`, 0.169.0). Geprüft wird nur die Schreibweise, nie gegen eine Liste. Ob ein Zugang ein Modell kennt, zeigt der Lauf (Fehler im Chat, „Nochmal“).
- Bestehende Profile hielten `gpt-5.6-sol`, liefen aber wegen der alten Liste mit `gpt-5.6-luna`. Damit nichts still teurer wird, wurden sie auf `gpt-5.6-luna` gesetzt.

## 19.11.2026 (Antwort ohne @, feste Kopfzeile)
- **Antwort auf die Nachricht eines Agenten holt diesen Agenten**, ohne @ (Marco: „Ja!“). Dafür gibt es an Agenten-Nachrichten im Projektchat und in Aufgaben „Antworten“; über der Eingabe steht „Antwort an <Name>“. Menschen-Nachrichten und Nachrichten ohne Bezug holen niemanden. Ergänzt Konzept Regel 2 (vierter Weg).
- **Die Kopfzeile behält ihre volle Höhe** in jedem scrollenden Bildschirm (Projektinfo, Konto, Anleitung, Aufgabe rechts). Vorher wurde sie in Spaltenlayouts zusammengedrückt, und Titel und „⋯“ liefen über den Inhalt; das erzeugte auch die doppelte Linie. Der Rundgang prüft das jetzt auf jedem Bildschirm.
- **Hover nur mit Maus:** Auf dem Handy blieb „⋯“ nach dem Tippen hell. Hover-Farben gelten nur noch bei Geräten mit Zeiger.
- **Agenten voll einstellbar** (Marco, 19.11.): Name, Bild, Modell, Denkstufe, Rechte, jeder Agent einzeln, Rechte durch den Projekt-Admin. Modelle aus einem in der App pflegbaren Katalog; Eintragen eigener Namen bleibt möglich. Umsetzung in Phasen (siehe WORKLIST).

## 19.11.2026 (Kette Herr Grau → Kollege, Aufräumen)
- Im Projektchat steht pro Aufgabe nur **eine kurze Zeile** (höchstens etwa 140 Zeichen) mit „Öffnen ›“; der ganze Text steht in der Aufgabe.
- „Team erweitern“ steht fest neben dem Knopf „Team“ und wandert nicht mit der wischbaren Bilderleiste.
- Herr Grau sagt nur zu, was Studio kann: Er spricht nicht selbst mit Kollegen und fasst später nichts zusammen. Er nennt, wer welche Aufgabe bekommt; die Person nimmt an.
- Antwortet ein Kollege auf eine Aufgabe, die ihm ein Agent gegeben hat, gilt seine Antwort als **Ergebnis der Aufgabe** (derselbe Weg wie „Ergebnis festhalten“, kein neuer Mechanismus). Die Aufgabe steht dann auf „Zum Freigeben“ bzw. „Fertig – bitte abschliessen“, je nach Freigaberegel des Projekts. Eine Frage, die ein Mensch selbst stellt, und Antworten der Projektleitung zählen nicht; Code-Aufgaben behalten ihren Weg über Code und Prüfung. Herr Grau fasst nicht zusätzlich zusammen (das würde einen weiteren bezahlten Lauf kosten).
- **Noch offen, erst nach Marcos Ok:** Wer direkt auf die Nachricht eines Agenten antwortet, holt diesen Agenten ohne @. Das ändert Konzept Regel 1.
- Arbeitsliste neu geschrieben, alte unter `docs/archive/WORKLIST-20261119.md`.

## 19.11.2026 (Mehr Platz im Projektchat)
- Auf dem Handy zeigt die Team-Leiste zuerst kleine Bilder mit Arbeitsstatus. Namen, Jobs und Team erweitern lassen sich über „Team“ aufklappen. Chat und Aufgaben sind immer erreichbar.

## 19.11.2026 (Lesbare Kopfzeilen)
- Auf dem Handy stehen Name oder Überschrift und der passende Knopf unter der Leiste mit Zurück und SCHMAQQ Studio. Lange Namen und Titel brechen um.

## 18.11.2026 (Passwort und Wortmarke)
- Studio-Konten werden nur mit E-Mail eingeladen. Der Inhaber kann Konten einladen und entfernen. Ein neues Passwort setzt die Person selbst über den Link an ihre E-Mail-Adresse.
- Die SCHMAQQ-Wortmarke verwendet das Originalzeichen und die rote Welle, die sich vom Berührungspunkt ausbreitet.

## 18.11.2026 (Konto und Orientierung)
- Das Konto hat eine Übersicht und einzelne Bereiche für Profil, Sicherheit, KI-Zugänge und Daten. Die Teamverwaltung bleibt dem Inhaber vorbehalten.
- Menschen können ihr eigenes Profilfoto speichern oder entfernen. Studio zeigt es im Team und Chat. Der Server prüft, wer es abrufen darf.
- Die Wortmarke führt zu Start. Eine kurze Bewegung und der bedingte Scroll-Pfeil helfen bei der Orientierung.

## 18.11.2026 (Datenauszug und Navigation)
- Mitglieder sehen beim Auswählen von Studio-Konten deren Namen. E-Mail-Adressen anderer Konten sieht im Datenauszug nur der Inhaber.
- Das Handymenü hat einen Schließen-Knopf. Alte Links zu archivierten Projekten öffnen den Archivhinweis.

## 18.11.2026 (Projekteinladungen)
- Studio-Konto und Teilnahme an Projekten sind getrennt. Beim Anlegen ist nur die Person dabei, die das Projekt anlegt, plus die ausgewählten Studio-Konten.
- In der Projektinfo kann die Projektleitung Menschen dazunehmen, Rollen ändern, Menschen herausnehmen und ein neues Konto direkt für ihr Projekt einladen. Der Inhaber kann unter Mein Konto auch ohne Projekt oder für mehrere Projekte einladen. Die Einladung schaltet die ausgewählten Projekte beim Annehmen frei. Bisherige Projektmitglieder bleiben dabei.

## 18.11.2026 (Nacht)
- **„Bei uns ansehen“** (Owner: „erstmal lokal aufm VPS, erreichbar zum Anschauen“): Nach jedem Übernehmen baut Studio
  den gemeinsamen Stand und zeigt ihn unter `studio-preview.schmaqq.com/ansehen/<name>-<schlüssel>/`. Eigene Domain
  (kein Zugriff auf Studio-Anmeldungen), Schlüssel macht die Adresse unerratbar, „Neuer Link“ widerruft. Zunächst nur
  Websites mit Build-Ausgabe. Eigener Hoster (Hostinger u. ä.) ausdrücklich später.

## 18.11.2026 (später Abend)
- **Einrichtung verschwindet in Fragen** (Owner: „was ist mit Server vorbereiten gemeint?“): Statt einer Checkliste fragt
  Studio nur „Wo liegt euer Code?“ (Neu anfangen / Vorhandener Code) und richtet den Arbeitsplatz des Teams selbst ein.
  Ohne Tests (leerer Code): „So anfangen“, später „Neu einrichten“.
- **Erst fragen, wenn es gebraucht wird:** „Wie kommt eine Änderung online?“ beim ersten Übernehmen; die eigene
  ChatGPT-Verbindung fürs Programmieren in der Aufgabe, wenn Otto das erste Mal für einen arbeiten soll.
- **„online“ statt „live“**; „Server vorbereiten“, „Probelauf“, „Programmierläufe“ gibt es in der App nicht mehr.

## 18.11.2026 (Abend)
- **Oberfläche neu aus der Liste gebaut** (Owner: „wir haben auf eine alte Oberfläche eine neue aufgedrückt … mach das endlich
  ordentlich“). Verbindlich ist [OBERFLAECHE.md](OBERFLAECHE.md); die alte Oberfläche, ihre 16 Stylesheets und die
  „Bisherige Ansicht“ sind gelöscht, nicht versteckt. Der Test `studio-surface.test.mjs` erlaubt nur die Dateien der Liste,
  ein Stylesheet und keine verbotenen Begriffe.
- **Menschen reden und geben frei.** Kein Datei-Editor, keine Testknöpfe, kein eigenes ChatGPT als Connector in der App.
- **Code läuft auf dem Server.** Wo gearbeitet wird, bleibt eine Angabe des Projekts, damit ein eigener PC später dazukommt.
- **Wissen, Rollen, Daten herunterladen, Archiv** bleiben, in Projektinfo bzw. Mein Konto.
- **Auch Menschen stellen höchstens sechs ein, pro Job einen** (Server prüft es wie beim Einstellen durch Herrn Grau).

## 18.11.2026
- **Firma statt Rechteliste** (#109): Die Rolle bestimmt den Job (Entwicklung ändert Code, Recherche sucht im Web,
  Prüfung prüft). Herr Grau plant, verteilt und stellt ein, programmiert und recherchiert nicht selbst. Höchstens 6 im Team, eine Person pro Rolle.
- **Alle Agenten auf dem günstigsten Modell, niedrige Stufe**; Recherche nutzt die eingebaute Websuche (#111).
- **Der Ablauf hängt zusammen:** Beim Annehmen eines Plans legt bei jeder Aufgabe der genannte Kollege los („Mensch“ wartet).
  Jede Aufgabe ist eine eigene Kette. Endet Ottos Programmierlauf, schreibt er ins Gespräch der Aufgabe, was er geändert hat
  oder warum es nicht ging; hat er etwas geändert und gibt es eine Prüfung im Team, wird sie sofort gefragt und liest genau diese Änderung.
  Freigeben bleibt beim Menschen.
- **Agenten-Dienst kommt mit dem Deploy** und prüft beim Start, ob Websuche und Stufe greifen; sonst startet er nicht
  (alter Stand wird wiederhergestellt). Nichts fällt still weg.

## 17.11.2026 (Abend)
- **Reihenfolge:** Schritt 3 (Karten) vor Schritt 2, weil Aufgaben ohne Agenten leer wirkten. Inhalt unverändert.
- **Gespräch einer Aufgabe = Projektnachrichten mit Aufgabenbezug**; im Projektchat steht dafür **eine** Karte.
  Ältere Aufgabenkommentare bleiben sichtbar.
- **Markieren:** vier Farben (blau, grün, orange, lila), eine pro Anfrage; der Agent liest nur die markierten Nachrichten.
- **Agent ↔ Agent:** Werkzeug „anderen Agenten fragen“ nur in Aufgaben, nur für Agenten mit Freigabe „Delegieren“,
  B gibt nicht weiter, B's Antwort geht nicht automatisch an A zurück. „Weitermachen“ erlaubt 6 weitere Antworten ab dem aktuellen Stand.
- **Zuständigkeitsbereich** legt nur der Projekt-Admin fest; Studio warnt beim Anschauen, blockiert aber nicht.
- **Programmierläufe durch Agenten** (#105): nur mit Berechtigung „Code bearbeiten“, nur in Code-Aufgaben, nur in der eigenen
  Arbeitskopie der fragenden Person mit ihrer Anmeldung für Programmierläufe; die systemd-Unit des Job-Starters ist die Sandbox.
  Der Agent teilt, prüft und führt nichts zusammen.
- **Webrecherche** (#105): nur öffentliche https-Seiten, alle Adressen geprüft, höchstens 3 pro Antwort; Berechtigung
  „Im Web recherchieren“, für die Projektleitung an.
- **Konzept Fassung 2 vollständig gebaut und live** (17.11.2026), danach Aufräumen (#106). Bewertet wird das Endergebnis.

## 17.11.2026
- **Jeder Bauschritt geht nach bestandener Prüfung direkt live** (Owner, 17.11.2026), nicht erst das ganze Konzept.
  Ablauf je Schritt: Tests und Sichtprüfung Handy/Desktop, GitHub-Prüfung grün, Merge, `studio-deploy.sh release`, Bericht.
- **Start zeigt nur Projekte** (plus „Wartet auf dich“ und eine eingeklappte Zeile für Direktnachrichten mit Menschen);
  Agenten-Direktchats nur im Projekt über die **Agentenleiste**.
- **Projekt mit zwei Reitern: Chat | Aufgaben.**
- **Agenten sollen wirklich arbeiten:** Programmierläufe und Webrecherche in Schritt 5; bis dahin zeigt das Profil
  ehrlich, was ein Agent kann.
- **Konzept abgeschlossen** (Owner: „belassen wir es bei dem Konzept“). Weitere Ideen nur unter „Später“.
- **Ein Projekt ist ein Chat für Menschen**; Agenten schweigen dort, bis man sie holt (@Name, Nachrichten markieren,
  Direktchat). Ersetzt „Gruppenchat, in dem Agenten auf @Name antworten“ und die Idee eines separaten Projektverlaufs.
- **Direktchat mit jedem Agenten** bleibt, nicht nur über die Projektleitung.
- **Arbeit wird immer als Karte im Projektchat sichtbar**, auch wenn sie in einem Direktchat entstand.
- **„Das Thema ist die Einheit; eine Aufgabe ist eine Karte mit prüfbarem Ziel“** präzisiert „Die Aufgabe ist die Einheit“.
- **Agent ↔ Agent** nur an Karten, sichtbar, höchstens 2 Ebenen und 6 Antworten pro Auftrag, Stopp jederzeit.
- **Wer anstößt, zahlt**, auch für weitergegebene Schritte.
- **Start zeigt eine Zeile pro Projekt**, nicht eine flache Liste aller Chats (PR #95 geht so nicht live).
- **Desktop nutzt die Breite** mit Spalten nebeneinander; nicht das Handy-Layout gestreckt.
- **Mehrere Projekte pro Repository** erlaubt, mit Zuständigkeitsbereichen; **vor** Programmierläufen umzusetzen.
- **Agenten in Produktion** für Marco eingeschaltet; Projektverwaltung über das Menü hinter dem Avatar.
- **Konzept-Disziplin:** Gebaut wird nur, was in `CONCEPT_MESSENGER.md` steht; neue Ideen unter „Später“.

## 16.11.2026
- Agenten gehören zum Projekt; wer fragt, zahlt mit dem eigenen KI-Zugang.
- Einzelchats sind privat.
- Projektleitung („Guru“) in jedem Projekt, bearbeitbar, nicht entfernbar.
- Kein Motorname in der Oberfläche.
