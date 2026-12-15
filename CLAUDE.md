# Raidtown

3D-Aufbau- und Open-World-Spiel im Browser. Der Spieler baut auf einer grossen Insel sein Dorf auf, erkundet die Welt, entdeckt Burgen und greift sie mit seinen Truppen an. Die Beute fliesst zurück ins Dorf.

Spielablauf: sammeln > bauen > Truppen ausbilden > erkunden > Burg angreifen > Beute > upgraden.

An diesem Repository arbeiten zwei Personen mit eigenen Claude-Accounts. Diese Datei ist das gemeinsame Gedächtnis.

## Stand

Nach jeder Änderung aktualisieren: erledigte Schritte abhaken, Offenes ehrlich notieren.

- [x] 1. Insel, Figur, Kamera, Steuerung
- [ ] 2. Rohstoffe und Dorfbau mit Upgrades
- [ ] 3. Karte mit Nebel und Erkundung
- [ ] 4. Truppen, Burgen und Kampf
- [ ] 5. Speichern, Tutorial, Sound, Feinschliff

Schritt 1 umfasst: Insel aus 12 x 12 Chunks (feste Startzahl, immer gleich), Gebiete Wald, Strand, Berge aus `REGIONS`, ebener Dorfplatz in der Mitte, eingeebnete Plätze an allen Burgpositionen aus `REGIONS`, Bäume/Steine/Büsche/Gras als InstancedMesh pro Chunk mit Ausblenden nach Entfernung, animiertes Meer, Himmel mit Sonne, Mond, Sternen, Tag-Nacht-Wechsel (8 Minuten), Figur mit Lauf- und Sprunganimation, Kollision mit Bäumen und Steinen, tiefes Wasser und zu steile Hänge blockieren, Third-Person-Kamera, die nicht in Hügel taucht. Startbildschirm mit Ladebalken und Knopf "Spielen", Gebietsanzeige und Uhr. PC: WASD, Shift, Leertaste, Maus (Pointer-Lock), Mausrad, H. Handy: Joystick links, Wischen rechts, Knöpfe Springen, Rennen, Zoom.

Offen oder bekannte Fehler:
- Grafikqualität wird automatisch gewählt (Touch-Gerät = niedrig). Einstellungsmenü kommt in Schritt 5.
- E, B und M sind noch ohne Funktion (kommen mit Schritt 2 und 3).
- FPS nur in einem Software-Renderer geprüft, nicht auf echtem Laptop oder Handy. Bei 1280 x 720 rund 100 Draw Calls und 100 000 Dreiecke.
- `window.raidtown` gibt Welt, Spieler und Szene für Tests in der Konsole frei.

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

### Geplante Dateien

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
| `js/ui.js` | Menüs, Anzeigen, Tutorial |
| `js/speichern.js` | Laden, Speichern, Export, Import |
| `js/sound.js` | Geräusche und Musik |

## Spieldesign

### Grafik
- Farbenfroher Low-Poly-Stil, weiche Schatten, animiertes Meer, leichter Nebel, Tag-Nacht-Wechsel.
- Gebäude sehen auf jeder Stufe sichtbar anders aus.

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
