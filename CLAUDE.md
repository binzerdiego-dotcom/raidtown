# Raidtown

3D-Aufbau- und Open-World-Spiel im Browser. Der Spieler baut auf einer grossen Insel sein Dorf auf, erkundet die Welt, entdeckt Burgen und greift sie mit seinen Truppen an. Die Beute fliesst zurück ins Dorf.

Spielablauf: sammeln > bauen > Truppen ausbilden > erkunden > Burg angreifen > Beute > upgraden.

An diesem Repository arbeiten zwei Personen mit eigenen Claude-Accounts. Diese Datei ist das gemeinsame Gedächtnis.

## Stand

Nach jeder Änderung aktualisieren: erledigte Schritte abhaken, Offenes ehrlich notieren.

Grafik und Stimmung (erledigt): Himmel mit Sonne und Mond, neues Meer, Dorfwege, Laternen, Wind, Blumenwiesen, Tiere, Schaudorf hinter dem Startmenü. Reine Dekoration, der Spielstand hat sich nicht geändert. Geprüft mit Playwright in Chromium: Tutorial, 94 Gebäude gebaut, verschoben, gedreht und abgerissen, alle 5 Burgen, Lager, Truhe, Niederlage, Speichern, Import, alter und kaputter Spielstand, Pixel-7-Emulator hoch und quer. Im Software-Rendering braucht ein Bild auf "niedrig" etwa ein Drittel länger als vorher. Auf einer echten Grafikkarte und auf einem echten Handy ist das noch nicht gemessen.

- [x] 1. Insel, Figur, Kamera, Steuerung
- [x] 2. Rohstoffe und Dorfbau mit Upgrades
- [x] 3. Karte mit Nebel und Erkundung
- [x] 4. Truppen, Burgen und Kampf
- [x] 5. Speichern, Tutorial, Sound, Feinschliff

Alle fünf Schritte sind spielbar. Geprüft wurde automatisiert mit Playwright in Chromium (Software-Rendering, ohne Grafikkarte): Start, Tutorial komplett, alle 46 Gebäudestufen, alle 5 Burgen besiegt, Lager, Truhen, Rückzug, Niederlage, Speichern, Laden, Export, Import, alter und kaputter Spielstand, Handy-Bedienung im Pixel-7-Emulator hoch und quer. Keine Fehler in der Konsole.

Offen oder bekannte Fehler:
- Nicht auf echten Geräten getestet: kein echtes Handy, kein Firefox, kein Safari. Die Bildrate wurde nur im Software-Rendering gemessen (etwa 12 FPS, ohne Grafikkarte), nicht am Laptop oder Handy.
- Keine echte Wegfindung: Truppen und Gegner laufen direkt aufs Ziel zu und können kurz an Bäumen oder Felsen hängen. Wer zu weit zurückfällt, wird zum Spieler versetzt.
- Bäume zwischen Kamera und Figur werden ausgeblendet, ihre Kollision bleibt aber bestehen.
- Balance nur mit automatisierten Kämpfen geprüft (Werte in `CONFIG.burgen` und `CONFIG.truppen`). Die Zeiten "erstes Gebäude nach 1 Minute" und "erste Burg nach 10 Minuten" sind geschätzt, nicht mit echten Spielern gemessen.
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
| `js/welt.js` | Insel, Pflanzen, Tag und Nacht |
| `js/stimmung.js` | fasst die Dekoration zusammen (Himmel, Wege, Lichter, Natur), Schaudorf fürs Startmenü |
| `js/himmel.js` | Himmelskuppel, Sonne, Mond, Farbstimmung des Bildes |
| `js/meer.js` | Meer mit Tiefenfarben, Schaum und Glitzern |
| `js/pfade.js` | Wege im Dorf, entstehen von selbst aus den Gebäuden |
| `js/lichter.js` | Laternen im Dorf, Fackeln an den Burgtoren |
| `js/natur.js` | Wind in den Pflanzen, Blumenwiesen, Schmetterlinge, Vögel, Glühwürmchen |
| `js/spieler.js` | Figur, Kamera, Steuerung |
| `js/dorf.js` | Gebäude, Baumenü, Upgrades, Produktion |
| `js/karte.js` | Minikarte, grosse Karte, Nebel |
| `js/kampf.js` | Truppen, Burgen, Kampf |
| `js/ui.js` | Menüs, Anzeigen, Tutorial |
| `js/speichern.js` | Laden, Speichern, Export, Import |
| `js/sound.js` | Geräusche und Musik |
| `js/modelle.js` | alle Modelle aus einfachen Formen (Gebäude je Stufe, Figuren, Burgen, Pflanzen) |
| `js/hilfe.js` | kleine Hilfsfunktionen (Zufall mit Startwert, Rauschen, Texte) |

### Hinweise für Änderungen

- Neues Gebiet: einen Eintrag in `REGIONS` (`js/regions.js`) anhängen, die Kommentare dort erklären die Felder. Burgen brauchen eine neue, eindeutige `id`. Die Insel wird aus dem festen Startwert erzeugt, das Dorf in der Mitte bleibt unverändert. Freier Platz für ein weiteres Gebiet liegt etwa bei x -165, z 150 mit Radius 110 (dort getestet: alter Spielstand lädt, Dorf und eroberte Burgen bleiben erhalten).
- Spielstand: `CONFIG.version` erhöhen und in `js/speichern.js` einen Eintrag in `MIGRATIONEN` ergänzen, wenn sich der Aufbau des Spielstands ändert. `ergaenze()` füllt fehlende Felder auf und lässt unbekannte Burgen stehen.
- Zum Untersuchen im Browser: `window.__G` enthält den ganzen Spielzustand.

## Spieldesign

### Grafik
- Farbenfroher Low-Poly-Stil, weiche Schatten, animiertes Meer, leichter Nebel, Tag-Nacht-Wechsel.
- Gebäude sehen auf jeder Stufe sichtbar anders aus.
- Im Dorf verbinden Wege das Rathaus mit jeder Haustür. Ihr Belag wird mit der Rathausstufe besser. Nachts leuchten Laternen und Fackeln.
- Dekoration bleibt billig: gemalter Lichtschein statt echter Lichtquellen, gleiche Dinge in einem InstancedMesh, auf "niedrig" weniger davon (Werte in `CONFIG.natur` und `CONFIG.pfade`).

### Steuerung
- Figur in der Third-Person-Ansicht, frei laufend.
- PC: WASD laufen, Shift rennen, Maus Kamera, E interagieren, B Baumenü, M Karte.
- Handy: Joystick links, Wischen für die Kamera, grosse Knöpfe rechts.

### Welt
- Eine grosse Insel, vom Meer begrenzt, aufgebaut aus einem Raster von Feldern (Chunks).
- Dorf in der Mitte. Startgebiete: Wald, Strand, Berge.
- Jedes Gebiet steht in `REGIONS`: Name, Position, Farben, Rohstoffe, Gegner, Burgen, Schwierigkeit.
- **Wichtig:** Neue Gebiete (Schnee, Wüste, Vulkan) kommen nur durch einen neuen Eintrag in `REGIONS` dazu. Alte Spielstände und Dörfer dürfen dabei nie kaputtgehen.

### Dorf
- Rohstoffe: Holz, Stein, Nahrung, Gold.
- Gebäude: Rathaus, Haus, Holzfäller, Steinbruch, Bauernhof, Goldmine, Lager, Kaserne, Mauer, Wachturm.
- Frei auf einem Raster platzieren, drehen, verschieben. Vorschau grün = möglich, rot = blockiert.
- 5 Stufen pro Gebäude. Die Rathausstufe begrenzt alle anderen.
- Grundstück in Schritten gegen Gold vergrössern.
- Produktion läuft auch offline weiter, höchstens 8 Stunden.

### Erkunden
- Unentdecktes liegt auf der Karte im Nebel und wird beim Erkunden aufgedeckt.
- Burgen erscheinen erst auf der Karte, wenn man in ihrer Nähe war.
- Dazu Schatztruhen, Rohstoffe und kleine Gegnerlager.

### Burgen und Kampf
- 5 Burgen am Start. Je weiter vom Dorf entfernt, desto stärker.
- Vor dem Angriff anzeigen: Stufe, Verteidigung, mögliche Beute.
- Truppen: Schwertkämpfer, Bogenschütze, Schildträger, Rammbock, jede mit klaren Stärken und Schwächen.
- Kampf direkt in der Welt. Truppen folgen dem Spieler und greifen selbst an. Befehle: Angreifen, Folgen, Rückzug. Der Spieler kämpft mit.
- Burgen haben Mauern, Tor, Türme, Wachen und einen Burgherrn als Boss.
- Sieg: Beute, und die Burg bringt laufend Gold. Niederlage: Truppen verloren, Dorf bleibt unbeschädigt.

### Oberfläche
- Startmenü: Neues Spiel, Fortsetzen, Einstellungen (Lautstärke, Grafikqualität, Kameraempfindlichkeit).
- Im Spiel: Rohstoffe oben, Minikarte, aktuelle Aufgabe.
- Tutorial: Holz sammeln, Haus bauen, Truppe ausbilden, Burg finden, Burg angreifen.

### Balance
- Erstes Gebäude nach etwa 1 Minute, erste Burg nach etwa 10 Minuten.

## Vor dem Abschluss prüfen

- Keine Fehler in der Konsole, jeder Knopf funktioniert.
- Speichern und Laden klappt, auch mit einem älteren Spielstand.
- Steuerung funktioniert auf PC und Handy.
- Erst dann "fertig" sagen und ehrlich nennen, was fehlt oder nicht getestet ist.
