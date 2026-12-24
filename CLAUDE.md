# Raidtown

3D-Aufbau- und Open-World-Spiel im Browser. Der Spieler baut auf einer grossen Insel sein Dorf auf, erkundet die Welt, entdeckt Burgen und greift sie mit seinen Truppen an. Die Beute fliesst zurück ins Dorf.

Spielablauf: sammeln > bauen > Truppen ausbilden > erkunden > Burg angreifen > Beute > upgraden.

An diesem Repository arbeiten zwei Personen mit eigenen Claude-Accounts. Diese Datei ist das gemeinsame Gedächtnis.

## Stand

Nach jeder Änderung aktualisieren: erledigte Schritte abhaken, Offenes ehrlich notieren.

- [x] 1. Insel, Figur, Kamera, Steuerung
- [x] 2. Rohstoffe und Dorfbau mit Upgrades
- [x] 3. Karte mit Nebel und Erkundung
- [x] 4. Truppen, Burgen und Kampf
- [x] 5. Speichern, Tutorial, Sound, Feinschliff
- [x] 6. Leben im Dorf: Überfälle, Aufträge, Wegweiser, Dorfbewohner, Effekte

Alle Schritte sind spielbar. Geprüft wurde automatisiert mit Playwright in Chromium (Software-Rendering, ohne Grafikkarte).

Für Schritt 6 geprüft: Tutorial mit echten Tasten und Klicks bis zur ersten Burg (der Burgkampf selbst im Zeitraffer), Neuladen danach, alle 22 Aufträge der Reihe nach (Bauen und Ausbauen echt, Siege, Truhen und Lager gesetzt), 600 zufällige Wege im Dorf, 45 Überfälle mit und ohne Verteidigung, je 10 Kämpfe an allen 5 Burgen (Schwierigkeit gleich wie vorher), alle 55 Gebäudestufen, Truhe, Rückzug, Niederlage, echter Spielstand der Version 1, Export und Import, kaputte Spielstände, Handy-Bedienung im Pixel-7-Emulator hoch und quer. Keine Fehler in der Konsole.

Offen oder bekannte Fehler:
- Nicht auf echten Geräten getestet: kein echtes Handy, kein Firefox, kein Safari. Die Bildrate wurde nur im Software-Rendering gemessen, nicht am Laptop oder Handy. Schritt 6 zeichnet mehr als vorher (im ausgebauten Dorf 171 Zeichenaufrufe).
- Wegfindung gibt es nur im Dorf (um Gebäude und Mauern, durch Tore). Ausserhalb laufen Truppen und Gegner direkt aufs Ziel zu. Wer zu weit zurückfällt, wird zum Spieler versetzt.
- Bäume zwischen Kamera und Figur werden ausgeblendet, ihre Kollision bleibt aber bestehen.
- Balance nur mit automatisierten Kämpfen geprüft (Werte in `CONFIG.burgen`, `CONFIG.truppen` und `CONFIG.ueberfall`). Die Zeiten "erstes Gebäude nach 1 Minute" und "erste Burg nach 10 Minuten" sind geschätzt, nicht mit echten Spielern gemessen.
- Ist der Spieler weit weg, halten erst starke Türme (etwa 4 Türme Stufe 4) einen Überfall allein auf. Bis dahin gehen dabei im Test rund 80 von 600 je Überfall verloren.
- Abriss lässt sich nicht rückgängig machen (die Hälfte der Kosten kommt zurück).

## Zusammenarbeit

- Vor jeder Aufgabe den neuesten Stand von `main` holen.
- Pro Aufgabe ein eigener Branch und ein Pull Request. Nie direkt auf `main` arbeiten.
- Nur Dateien ändern, die zur Aufgabe gehören. Nichts nebenbei umbauen.
- `main` muss immer spielbar sein.

## Regeln

- Antworten und alle Texte im Spiel auf Deutsch, immer "ss" statt "ß", Umlaute normal.
- Vollständigen Code liefern, keine Platzhalter, kein "TODO".
- Keine unnötigen Rückfragen, sinnvolle Entscheidungen selbst treffen.
- Eigenes Design: keine Figuren, Logos oder Namen aus bekannten Spielen.
- Kein Echtgeld, keine Werbung.

## Technik

- HTML, CSS und JavaScript-Module, Three.js über cdn.jsdelivr.net. Kein Build-Schritt, keine Installation.
- Läuft auf jedem statischen Webserver. Lokal testen mit `python3 -m http.server`, nicht per Doppelklick auf die Datei.
- Modelle aus einfachen Formen bauen, Sounds mit der Web Audio API erzeugen. Keine externen Dateien.
- Ziel: 60 FPS am Laptop, 30 am Handy. InstancedMesh für Bäume, Steine und Gras, weit entfernte Objekte ausblenden.
- Spielstand automatisch in localStorage, mit try/catch und Versionsnummer. Dazu Export und Import als Text.

### Dateien

| Datei | Inhalt |
| --- | --- |
| `index.html`, `style.css` | Seite und Oberfläche |
| `js/main.js` | Start und Spielschleife |
| `js/config.js` | alle Kosten, Zeiten und Werte (`CONFIG`) |
| `js/regions.js` | Liste aller Gebiete (`REGIONS`) |
| `js/welt.js` | Insel, Meer, Pflanzen, Tag und Nacht |
| `js/spieler.js` | Figur, Kamera, Steuerung |
| `js/dorf.js` | Gebäude, Baumenü, Upgrades, Produktion |
| `js/karte.js` | Minikarte, grosse Karte, Nebel |
| `js/kampf.js` | Truppen, Burgen, Kampf |
| `js/ueberfall.js` | Überfälle auf das Dorf, Türme schiessen |
| `js/auftraege.js` | Aufträge nach dem Tutorial, Belohnungen, Ziel für den Wegweiser |
| `js/bewohner.js` | Dorfbewohner |
| `js/effekte.js` | Staub, Späne, Rauch, Funken, fallende Bäume, Feuerwerk |
| `js/ui.js` | Menüs, Anzeigen, Tutorial, Wegweiser |
| `js/speichern.js` | Laden, Speichern, Export, Import |
| `js/sound.js` | Geräusche und Musik |
| `js/modelle.js` | alle Modelle aus einfachen Formen (Gebäude je Stufe, Figuren, Burgen, Pflanzen) |
| `js/hilfe.js` | kleine Hilfsfunktionen (Zufall mit Startwert, Rauschen, Texte) |

### Hinweise für Änderungen

- Neues Gebiet: einen Eintrag in `REGIONS` (`js/regions.js`) anhängen, die Kommentare dort erklären die Felder. Burgen brauchen eine neue, eindeutige `id`. Die Insel wird aus dem festen Startwert erzeugt, das Dorf in der Mitte bleibt unverändert. Freier Platz für ein weiteres Gebiet liegt etwa bei x -165, z 150 mit Radius 110 (dort getestet: alter Spielstand lädt, Dorf und eroberte Burgen bleiben erhalten).
- Spielstand: `CONFIG.version` erhöhen und in `js/speichern.js` einen Eintrag in `MIGRATIONEN` ergänzen, wenn sich der Aufbau des Spielstands ändert. `ergaenze()` füllt fehlende Felder auf und lässt unbekannte Burgen stehen.
- Neuer Auftrag: in `CONFIG.auftraege` nur hinten anhängen. Der Spielstand merkt sich die Nummer des aktuellen Auftrags, Einfügen in der Mitte verschiebt sie bei alten Spielständen.
- Wege im Dorf: `G.dorf.weg(von, nach, 'eigen' | 'raeuber')`. Eigene Leute gehen durch Tore, Banditen klettern über Mauern (`mauer.kletterZeit`).
- Überfall zum Testen auslösen: `__G.state.ueberfall.in = 0.1` (braucht fertiges Tutorial und eine eroberte Burg).
- Zum Untersuchen im Browser: `window.__G` enthält den ganzen Spielzustand.

## Spieldesign

### Grafik
- Farbenfroher Low-Poly-Stil, weiche Schatten, animiertes Meer, leichter Nebel, Tag-Nacht-Wechsel.
- Gebäude sehen auf jeder Stufe sichtbar anders aus.

### Steuerung
- Figur in der Third-Person-Ansicht, frei laufend.
- PC: WASD laufen, Shift rennen, Maus Kamera, E interagieren (gedrückt halten sammelt weiter), B Baumenü, M Karte.
- Handy: Joystick links, Wischen für die Kamera, grosse Knöpfe rechts.

### Welt
- Eine grosse Insel, vom Meer begrenzt, aufgebaut aus einem Raster von Feldern (Chunks).
- Dorf in der Mitte. Startgebiete: Wald, Strand, Berge.
- Jedes Gebiet steht in `REGIONS`: Name, Position, Farben, Rohstoffe, Gegner, Burgen, Schwierigkeit.
- **Wichtig:** Neue Gebiete (Schnee, Wüste, Vulkan) kommen nur durch einen neuen Eintrag in `REGIONS` dazu. Alte Spielstände und Dörfer dürfen dabei nie kaputtgehen.

### Dorf
- Rohstoffe: Holz, Stein, Nahrung, Gold.
- Gebäude: Rathaus, Haus, Holzfäller, Steinbruch, Bauernhof, Goldmine, Lager, Kaserne, Mauer, Dorftor, Wachturm.
- Frei auf einem Raster platzieren, drehen, verschieben. Vorschau grün = möglich, rot = blockiert.
- 5 Stufen pro Gebäude. Die Rathausstufe begrenzt alle anderen.
- Grundstück in Schritten gegen Gold vergrössern.
- Produktion läuft auch offline weiter, höchstens 8 Stunden.
- Überfälle: Nach der ersten eroberten Burg kommen ab und zu Banditen, mit 40 Sekunden Warnung. Sie stehlen Rohstoffe, beschädigen aber nie Gebäude. Wer den fliehenden Dieb erwischt, bekommt die Beute zurück. Mauern halten sie auf, Türme schiessen. Nur während des Spielens, in den Einstellungen abschaltbar.
- Dorfbewohner laufen zwischen den Gebäuden, helfen auf Baustellen und gehen nachts und bei Überfällen nach Hause.

### Erkunden
- Unentdecktes liegt auf der Karte im Nebel und wird beim Erkunden aufgedeckt.
- Burgen erscheinen erst auf der Karte, wenn man in ihrer Nähe war.
- Dazu Schatztruhen, Rohstoffe und kleine Gegnerlager.
- Wegweiser: Klick auf die grosse Karte setzt ein Ziel, ein Zeiger im Bild zeigt Richtung und Entfernung. Unentdeckte Burgen verrät nach dem Tutorial nur die Himmelsrichtung im Auftrag.

### Burgen und Kampf
- 5 Burgen am Start. Je weiter vom Dorf entfernt, desto stärker.
- Vor dem Angriff anzeigen: Stufe, Verteidigung, mögliche Beute.
- Truppen: Schwertkämpfer, Bogenschütze, Schildträger, Rammbock, jede mit klaren Stärken und Schwächen.
- Kampf direkt in der Welt. Truppen folgen dem Spieler und greifen selbst an. Befehle: Angreifen, Folgen, Rückzug. Der Spieler kämpft mit.
- Burgen haben Mauern, Tor, Türme, Wachen und einen Burgherrn als Boss. Sein Wuchtschlag kündigt sich mit einem roten Kreis an, dem man ausweichen kann.
- Sieg: Beute, und die Burg bringt laufend Gold. Niederlage: Truppen verloren, Dorf bleibt unbeschädigt.

### Oberfläche
- Startmenü: Neues Spiel, Fortsetzen, Einstellungen (Lautstärke, Grafikqualität, Kameraempfindlichkeit).
- Im Spiel: Rohstoffe oben, Minikarte, aktuelle Aufgabe.
- Tutorial: Holz sammeln, Haus bauen, Truppe ausbilden, Burg finden, Burg angreifen.
- Danach 22 Aufträge mit Belohnung bis zur letzten Burg.

### Balance
- Erstes Gebäude nach etwa 1 Minute, erste Burg nach etwa 10 Minuten.

## Vor dem Abschluss prüfen

- Keine Fehler in der Konsole, jeder Knopf funktioniert.
- Speichern und Laden klappt, auch mit einem älteren Spielstand.
- Steuerung funktioniert auf PC und Handy.
- Erst dann "fertig" sagen und ehrlich nennen, was fehlt oder nicht getestet ist.
