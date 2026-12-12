# So funktioniert Studio

Dieselben Inhalte wie in der App unter **Menü → So funktioniert Studio** (`studio/ui/account.tsx`). Ändert beides zusammen.
Welche Bildschirme und Knöpfe es gibt, steht verbindlich in [OBERFLAECHE.md](OBERFLAECHE.md).

## In vier Schritten

1. **Ziel sagen.** Leg ein Projekt an und schreib Herrn Grau, eurer Projektleitung, was ihr erreichen wollt.
2. **Herr Grau plant.** Er schlägt einen Plan mit wenigen Aufgaben vor und sagt, wer sie macht. Fehlt jemand, schlägt er
   vor, wen ihr einstellt. Du nimmst an oder lehnst ab. Nach dem Annehmen legen die Genannten von selbst los.
3. **Das Team arbeitet.** Jede Aufgabe hat ihr Gespräch. Dort siehst du, wer gerade was macht: Otto ändert den Code,
   Eule sucht im Internet, Frau Kern prüft. Ist Otto fertig, schreibt er, was er geändert hat, und Frau Kern wird gefragt.
   Ist die Arbeit fertig, meldet sich Herr Grau einmal kurz zurück: was herauskam und was jetzt ansteht.
4. **Du gibst frei.** Ist eine Änderung fertig, tippst du „Ansehen“, schaust sie an und gibst frei oder gibst sie mit
   einem Satz zurück. Danach „Übernehmen“. Wenn ihr selbst online stellt, zum Schluss „Ist jetzt online“.

## Zentrale

Unter „Wartet auf dich“ öffnest du Vorschläge und deine Aufgaben. „Blockiert“ zeigt Hindernisse.
Kontingent und Wochenübersicht findest du unter „Mein Konto“. Mit „Alle anzeigen“ erreichst du auch lange Listen.
Wenn die Übersicht unvollständig ist, tippe auf „Nochmal“.

## Vom Handy ins Projekt

Tippe auf die Projektkarte. **Überblick** zeigt das Ziel, die Anzahl der Aufgaben je Status und die nächsten Schritte. Wenn etwas festhängt, steht der Grund bei der Aufgabe. Ein Tipp auf die Zahlen öffnet alle Aufgaben. Im **Chat** schreibst du ans Projekt. Unter **Gespräche** findest du einzelne Personen und Agenten. Über **Aufgaben** öffnest du die Arbeit und das zugehörige Gespräch.

Unter Ergebnisse steht, was das Team geliefert hat. „Übernommen“ beschreibt eine Änderung am Code. „Online bestätigt“ erscheint bei einer für diese Fassung gespeicherten Bestätigung. Eine Projektvorschau kann davon abweichen.

In der Zentrale zeigt der Rückblick bis zu 100 Änderungen an Aufgaben. Der letzte Besuch wird je Konto in diesem Browser gemerkt. Auf einem neuen Gerät oder bei blockiertem Browserspeicher siehst du die letzten Einträge ohne persönlichen Vergleich.

## Agenten holen

- **@Name** im Chat: genau dieser Agent antwortet. Ohne @Name schweigen alle.
- **Markieren:** lange auf eine Nachricht drücken (oder den Stift neben dem Eingabefeld), weitere antippen, einen Agenten
  wählen und sagen, was er damit tun soll. Er liest nur diese.
- **Antworten:** unter jeder Nachricht eines Agenten steht „Antworten“. Dann antwortet dieser Agent, auch ohne @Name.
- **Privat:** unter „Gespräche“ (am Computer links) oder oben auf ein Bild tippen öffnet den Einzelchat. Was dort zur Aufgabe wird, erscheint als Karte im Projekt.
- **Fürs Team sichtbar:** oben im Einzelchat kannst du ihn fürs Team sichtbar machen. Dann können alle im Projekt mitlesen, schreiben können nur ihr. Ein Chat zwischen zwei Menschen wird erst sichtbar, wenn beide zustimmen. „Wieder privat“ macht ihn wieder privat.

## Das Team

Jeder Agent hat einen Job: Entwicklung ändert Code, Recherche sucht im Internet, Prüfung prüft Änderungen. Herr Grau
leitet und stellt ein. Höchstens fünf im Team, pro Job einer. Einstellen über „Team erweitern“ → „Agent einstellen“ (Job wählen, Name ist vorgeschlagen) oder Herrn Grau fragen.

## Agenten einstellen

Jeder Agent ist einzeln einstellbar: Bild lange drücken oder im Einzelchat auf Bild und Namen tippen. Name, Bild, Persönlichkeit; unter **Erweitert** das KI-Modell und die Denkstufe, getrennt für das Gespräch und (bei Agenten, die Code ändern) für das Programmieren. „Standard“ lässt es offen. Stärkere Modelle und höhere Stufen kosten mehr vom Kontingent. Die Modellliste pflegt der Inhaber unter **Mein Konto → Studio verwalten → KI-Modelle**; neue Modelle brauchen kein Update von Studio.

## Grenzen und Kosten

Agenten geben Arbeit höchstens eine Stufe weiter und antworten pro Auftrag höchstens sechsmal, dann fragt Studio
„Weitermachen?“. Stopp geht jederzeit. Wer einen Agenten fragt, zahlt mit dem eigenen KI-Zugang, auch für
weitergegebene Schritte. Hat die Entwicklung gearbeitet, steht an der Aufgabe eine Zeile **Verbrauch** (neu gelesen, aus dem Zwischenspeicher, geschrieben).

## Dein ChatGPT verbinden

**Du musst das nur ein einziges Mal tun.** Nicht pro Agent und nicht pro Projekt.

Zwei Anmeldungen, beide machst du selbst, jede nur einmal, beide unter **Mein Konto → KI-Zugänge**:

- **1. Gespräche und Recherche**, damit dir die Agenten antworten: „Gespräche und Recherche“ → „Mit ChatGPT verbinden“, Seite öffnen, Code eintippen. Der Code gilt 15 Minuten.
- **2. Code ändern**, damit zum Beispiel Otto für dich programmiert: **Mein Konto → KI-Zugänge → Mit ChatGPT verbinden**, Seite öffnen, Code eintippen. Danach gilt es für alle Agenten und alle deine Projekte.
- **Neues Projekt, neuer Otto, neuer Agent:** nichts neu verbinden.
- **Jede Person verbindet ihr eigenes ChatGPT.** Wer einen Agenten beauftragt, verbraucht das eigene Limit.

## Damit das Team Code ändern kann

- **Einmal pro Projekt** (Projekt-Admin): Projektinfo → „Code“ → **„GitHub einrichten“**. Öffne dein Projekt auf GitHub und kopiere den Link aus der Browserzeile. Wenn du noch keins hast, wähle „Auf GitHub anlegen“. Füge den Link ein und tippe auf „Verbinden“.
  Den Arbeitsplatz für das Team richtet Studio danach selbst ein. Findet es noch keine Tests, tippst du „So anfangen“.
- **Einmal pro Person:** dein ChatGPT für das Ändern von Code (siehe „Dein ChatGPT verbinden“), einmalig. Studio fragt auch direkt in der Aufgabe danach.
- **Beim ersten Übernehmen** fragt Studio einmal: **Wo soll man das Ergebnis sehen?**
  - **Bei uns ansehen:** Studio baut nach jedem Übernehmen den aktuellen Stand und zeigt ihn unter einer festen Adresse
    (`studio-preview.schmaqq.com/ansehen/<projekt>-<schlüssel>/`). Wer die Adresse hat, kann sie öffnen; „Neuer Link“ in
    der Projektinfo macht die alte ungültig. Geht für Websites, die sich als Dateien bauen lassen.
  - **Wir stellen es selbst online:** Jemand macht es von Hand und tippt danach „Ist jetzt online“.
  Ändern jederzeit in der Projektinfo unter „Code“ → „Ergebnis … ändern“. Eigener Hoster (z. B. Hostinger) kommt später.

## Wer darf was

Beim Anlegen eines Projekts kannst du unter „Wer ist dabei?“ Menschen mit Studio-Konto auswählen. Ohne Auswahl beginnst du allein.
Wer das Projekt leitet, kann über **„Team erweitern“ → „Person einladen“** ein vorhandenes Konto dazunehmen oder einen Link für ein neues Konto erstellen.
Der Link gilt 24 Stunden und einmal. Sobald die Person ihr Konto anlegt, ist sie im Projekt und kann direkt anfangen.
Unter **Mein Konto → Team** kann der Inhaber auch mehrere Projekte auswählen oder nur ins Studio einladen. Eine Einladung ohne Projekt erlaubt der Person, eigene Projekte anzulegen.

Du siehst Chat, Aufgaben mit Gesprächen, Wissen und Team in deinen Projekten. Andere Projekte bleiben verborgen, fremde private Chats auch, solange sie nicht fürs Team sichtbar gemacht wurden.

- **Leitet das Projekt** kann Menschen dazunehmen, ihre Rolle ändern und sie aus dem Projekt nehmen.
- **Macht mit** kann schreiben, Aufgaben bearbeiten und Änderungen freigeben.
- **Schaut nur zu** kann mitlesen.
- Unter **„Wer darf was“** steht die Freigaberegel. Entweder gibt eine zweite Person frei oder die Projektleitung darf allein freigeben.
