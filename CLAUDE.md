# Raidtown

3D-Aufbau- und Open-World-Spiel im Browser. Der Spieler baut auf einer grossen Insel sein Dorf auf, erkundet die Welt, entdeckt Burgen und greift sie mit seinen Truppen an. Die Beute fliesst zurück ins Dorf.

Spielablauf: sammeln > bauen > Truppen ausbilden > erkunden > Burg angreifen > Beute > upgraden.

An diesem Repository arbeiten zwei Personen mit eigenen Claude-Accounts. Diese Datei ist das gemeinsame Gedächtnis.

## Stand

Nach jeder Änderung aktualisieren: erledigte Schritte abhaken, Offenes ehrlich notieren.

Endlos-Modus und Ausbau (erledigt): Herausforderungen an eigenen Burgen (Ruhm, jedes Mal stärker), Burgen ausbauen (mehr Gold), Heilerin, Schlachtruf des Helden (Taste R, ab Heldenstufe 3), Burgherr ruft ab Burgstufe 3 Verstärkung und gerät ab Stufe 4 in Raserei, 6 neue Aufgaben. Ein laufender Überfall steht im Spielstand und geht nach dem Neuladen weiter. Truppen und Gegner laufen um Bäume, Felsen, Wahrzeichen und Lavaseen herum und verbrennen sich an der Lava. Bäume vor der Kamera schrumpfen zum Stumpf, statt zu verschwinden. Neu in den Einstellungen: Bildrate anzeigen, Leistung messen (Bericht zum Kopieren), Töne anhören. Die Bilanz zeigt, nach wie viel Spielzeit das erste Gebäude, die erste Burg und weitere Schritte geschafft waren. `js/kampf.js` und `js/modelle.js` sind aufgeteilt. Geprüft mit `tests/rauchtest.mjs` (10 Schritte) und mit Playwright in Chromium: Wege um alle 4 Lavaseen und beide Wahrzeichen aus 8 Richtungen, durch Wald, Burgen der Stufen 1 bis 4, Lager jeder Art, Überfall mit Neuladen während der Flucht (Beute stimmt auf den Rohstoff genau), Herausforderung mit Sieg, Rückzug und Niederlage, Spielstand aus Version 1, kaputter Spielstand, Pixel-7-Emulator hoch und quer.

Feinschliff (erledigt): Truppen finden um Burgen und durchs Dorf (vorher blieben sie an Mauern hängen, ein Angriff von hinten machte keinen Schaden), kämpfen in der Burg weiter, auch wenn der Spieler draussen steht, wehren sich beim Folgen gegen Schützen und verdecken die Figur nicht mehr. Kaserne: 5 auf einmal, Ausbildung abbrechen, Truppen entlassen, höhere Stufen bilden schneller aus. Alle Mauern auf einmal ausbauen, Abriss zurücknehmen (12 Sekunden, Taste Z). Fünf neue Aufgaben, Abschluss mit Bilanz nach der letzten Burg. Sicherung im Import-Fenster zurückholen, Warnung, wenn der Browser nicht speichern kann. Maus sperrt sich nach jedem Fenster von selbst wieder, Vollbild, Wind in Schnee, Sand und Asche. Geprüft mit Playwright in Chromium: Tutorial, alle 10 Burgen (jede Himmelsrichtung kam vor), alle 19 Lager, 3 Überfälle, Neuladen mitten im Überfall, Rückzug, Niederlage, Spielende, alter und kaputter Spielstand, Export, Import, Pixel-7-Emulator hoch und quer.

Grafik und Stimmung (erledigt): Himmel mit Sonne und Mond, neues Meer, Dorfwege, Laternen, Wind, Blumenwiesen, Tiere, Schaudorf hinter dem Startmenü. Reine Dekoration, der Spielstand hat sich nicht geändert. Geprüft mit Playwright in Chromium: Tutorial, 94 Gebäude gebaut, verschoben, gedreht und abgerissen, alle 5 Burgen, Lager, Truhe, Niederlage, Speichern, Import, alter und kaputter Spielstand, Pixel-7-Emulator hoch und quer. Im Software-Rendering braucht ein Bild auf "niedrig" etwa ein Drittel länger als vorher. Auf einer echten Grafikkarte und auf einem echten Handy ist das noch nicht gemessen.

- [x] 1. Insel, Figur, Kamera, Steuerung
- [x] 2. Rohstoffe und Dorfbau mit Upgrades
- [x] 3. Karte mit Nebel und Erkundung
- [x] 4. Truppen, Burgen und Kampf
- [x] 5. Speichern, Tutorial, Sound, Feinschliff
- [x] 6. Nächtliche Überfälle, Heldenstufe, Aufgabenbuch, Schnellreise, Ausweichrolle, lebendiges Dorf, neue Balance
- [x] 7. Endlos-Modus (Herausforderungen, Ruhm), Burgausbau, Heilerin, Schlachtruf, Ausweichen im Gelände, Messwerkzeuge, Rauchtest

Alle Schritte sind spielbar. Geprüft wurde automatisiert mit Playwright in Chromium (Software-Rendering, ohne Grafikkarte): Start, Tutorial komplett, alle Gebäudestufen, alle 5 Burgen besiegt, 10 verschiedene Überfälle (mit und ohne Mauern, Türme, Truppen, Spieler), Lager, Truhen, Rückzug, Niederlage, Schnellreise, Wegpunkt, Speichern, Laden, Export, Import, Spielstand aus Version 1, kaputter Spielstand, Handy-Bedienung im Pixel-7-Emulator hoch und quer. Keine Fehler in der Konsole.

Offen oder bekannte Fehler:
- Nicht auf echten Geräten getestet: kein echtes Handy, kein Firefox, kein Safari. Die Bildrate wurde nur im Software-Rendering gemessen (etwa 11 FPS, ohne Grafikkarte), nicht am Laptop oder Handy. Die automatische Auflösung (senkt bei Ruckeln die Schärfe) ist deshalb nur auf Fehler geprüft, nicht auf ihre Wirkung. Zum Nachmessen gibt es jetzt "Leistung messen" in den Einstellungen: den Bericht von Laptop und Handy bitte hier eintragen.
- Im freien Gelände gibt es keine Wegsuche über weite Strecken, nur Ausweichen (`js/hindernis.js`): Figuren umgehen das nächste Hindernis auf ihrem Weg. In sehr dichten Baumgruppen können sie kurz hängen bleiben und weichen dann wie früher seitlich aus. Wer zu weit zurückfällt, wird zum Spieler versetzt. Durch flaches Wasser waten Truppen, der Spieler nicht.
- Ein Überfall, der beim Schliessen der Seite lief, steht beim nächsten Laden an derselben Stelle wieder da, auch nach Stunden.
- Balance nur mit automatisierten Kämpfen geprüft (Werte in `CONFIG.burgen`, `CONFIG.truppen` und `CONFIG.ueberfall`). Die Heilerin, der Schlachtruf, die Verstärkung des Burgherrn und die Stärke der Herausforderungen (`CONFIG.herausforderung`) sind neu und nur auf Funktion geprüft, nicht ausbalanciert: Kämpfe sind mit Heilerinnen leichter als vorher gemessen. Töne sind nur auf Fehler geprüft, nicht angehört ("Töne anhören" in den Einstellungen spielt jeden einzeln). Die Zeiten "erstes Gebäude nach 1 Minute" und "erste Burg nach 10 Minuten" sind geschätzt, nicht mit echten Spielern gemessen. Die Bilanz im Aufgabenbuch zeigt jetzt die echten Zeiten eines Spielstands.
- Der Rauchtest läuft als GitHub-Action (`.github/workflows/rauchtest.yml`) bei jedem Pull Request, dort im Software-Rendering. Beim ersten Lauf waren alle 10 Schritte grün.
- Der letzte Abriss lässt sich nur 12 Sekunden lang zurücknehmen. Danach ist er endgültig (die Hälfte der Kosten kommt zurück).
- Vollbild gibt es auf dem iPhone nicht, Safari erlaubt es dort nur für Videos.

Neue Gebiete (erledigt): Frostland im Norden, Wüste im Südwesten, Vulkan im Südosten. Dazu 5 Burgen (jetzt 10), 9 Lager, 15 Truhen, 8 sammelbare Pflanzen und Steine, 3 Gegner (Frostwolf, Sandskorpion, Glutgolem), Wetter, Lavaseen und Wahrzeichen mit besonderen Truhen. Geprüft mit Playwright in Chromium: alle Orte zu Fuss erreichbar, neue Burgen und Lager besiegt, Truhen, Sammeln, Lava, alter und kaputter Spielstand, Pixel-7-Emulator hoch und quer. Dorf, alte Burgen, Lager und Truhen stehen am selben Platz wie vorher.
- Alte Küsten, die jetzt an neues Land grenzen, haben sich verändert (etwa 5 % der alten Landfläche, dort bis zu 8,5 m höher, dazu Farbübergänge). Im Dorf hat sich die Höhe nirgends geändert.
- Am Rand der Lava verbrennen sich Spieler, Truppen und Gegner. Nur der Glutgolem ist dagegen gefeit (`lavafest`).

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
| `js/kampf.js` | Truppen, Burgen, Kampf, Herausforderungen, Schlachtruf |
| `js/ausbildung.js` | Ausbildung in der Kaserne mit Fenster |
| `js/burgfenster.js` | Fenster einer Burg: Angriff, Ausbau, Herausforderung |
| `js/truppenweg.js` | Wegpunkte und Bewegung von Truppen und Gegnern |
| `js/hindernis.js` | Ausweichen im freien Gelände (Bäume, Felsen, Wahrzeichen, Lava) |
| `js/pfeile.js` | fliegende Pfeile |
| `js/ueberfall.js` | nächtliche Überfälle auf das Dorf |
| `js/wege.js` | Wegsuche auf dem Dorfraster |
| `js/umweg.js` | Umwege für Truppen und Gegner: um Burgen herum, zwischen Gebäuden durch |
| `js/held.js` | Heldenstufe und Erfahrung |
| `js/aufgaben.js` | Aufgaben nach dem Tutorial, Aufgabenbuch, Wegweiser, Bilanz und Spielende |
| `js/reise.js` | Schnellreise ins Dorf und zu eigenen Burgen |
| `js/leben.js` | Bewohner, Schornsteinrauch, Lagerfeuer (nur Dekoration) |
| `js/effekte.js` | Funken, Staub, Rauch, Warnkreise, Kamerawackeln |
| `js/ui.js` | Menüs, Anzeigen, Tutorial |
| `js/speichern.js` | Laden, Speichern, Export, Import |
| `js/sound.js` | Geräusche und Musik |
| `js/modelle.js` | Modelle für Pflanzen, Burgen und Kleinkram, reicht alle anderen Modelle weiter |
| `js/modellbau.js` | Farben, Material und der `ModellBauer` |
| `js/gebaeudemodelle.js` | Gebäude je Stufe (`BAUER`), Baugerüst |
| `js/figuren.js` | Figuren und Wesen (`WESEN`) |
| `tests/rauchtest.mjs` | Rauchtest mit Playwright, läuft bei jedem Pull Request |
| `js/wetter.js` | Schnee, Sandsturm, Ascheregen je Gebiet (Werte in `CONFIG.wetter`) |
| `js/lava.js` | Lavaseen, Lichtschein, Rauch über dem Krater, Verbrennung |
| `js/hilfe.js` | kleine Hilfsfunktionen (Zufall mit Startwert, Rauschen, Texte) |

### Hinweise für Änderungen

- Neues Gebiet: einen Eintrag in `REGIONS` (`js/regions.js`) anhängen, die Kommentare dort erklären die Felder. Burgen und besondere Truhen brauchen eine neue, eindeutige `id`. Die Insel wird aus dem festen Startwert erzeugt, das Dorf in der Mitte bleibt unverändert. Alle sechs Plätze rund ums Dorf sind belegt: Für ein siebtes Gebiet muss `CONFIG.welt.halbeGroesse` wachsen (in Schritten von 20), der Kartennebel alter Spielstände wird dabei umgerechnet.
- Neue Pflanze oder neuer Stein: Modell in `VEG` (`js/modelle.js`), Werte in `CONFIG.sammeln`. Hohe Gewächse zusätzlich in `KRONE` (`js/welt.js`), steile Standorte in `steilGrenze`. Ohne Eintrag in `CONFIG.sammeln` ist es reine Deko.
- Neuer Gegner: Werte in `CONFIG.gegner` (mit `angriffsKat` und `zielKat`), Körper in `WESEN` (`js/figuren.js`), dann in `typen` eines Gebiets eintragen.
- Spielstand: `CONFIG.version` erhöhen und in `js/speichern.js` einen Eintrag in `MIGRATIONEN` ergänzen, wenn sich der Aufbau des Spielstands ändert. `ergaenze()` füllt fehlende Felder auf und lässt unbekannte Burgen stehen.
- Der Spielstand hat Version 3 (Version 2: Heldenstufe, Aufgaben, Überfälle, Wegpunkt. Version 3: Heilerin, `ruhm` und `ausbau` je Burg, `ueberfall.laufend`). Neue Felder oben im Zustand müssen auch in `ergaenze()` stehen, sonst gehen sie beim Laden verloren.
- Neue Aufgabe: einen Eintrag in `CONFIG.aufgaben` anhängen. Die `id` steht im Spielstand und darf sich nie ändern. Neue Arten kommen in `MESSUNG` (`js/aufgaben.js`) dazu. `ziel: 'alle'` bei Burgen zählt neue Gebiete von selbst mit.
- Neues Wetter: Werte in `CONFIG.wetter`, das Windgeräusch dazu in `CONFIG.windklang`.
- Wegsuche ist teuer: `wegpunkt()` in `js/kampf.js` merkt sich den Weg jeder Truppe für etwa 0,2 Sekunden. Nicht pro Bild neu rechnen, sonst ruckelt es mit grossen Trupps.
- Mauern: Spieler, Truppen und Bewohner klettern darüber, nur Banditen werden aufgehalten. So kann sich niemand selbst einsperren.
- Neue Truppe: Werte in `CONFIG.truppen`, Kategorien in `ANGRIFFS_KAT` und `ZIEL_KAT` (`js/kampf.js`), Aussehen in `figurModell` (`js/figuren.js`). Menüs, Spielstand und Anzeige nehmen sie von selbst auf.
- Vor dem Abschluss `node tests/rauchtest.mjs` laufen lassen (siehe README). Neue Abläufe dort als Schritt ergänzen.
- Zum Untersuchen im Browser: `window.__G` enthält den ganzen Spielzustand. `__G.ueberfall.starte()` löst einen Überfall aus, `__G.messeLeistung()` startet die Messung.

## Spieldesign

### Grafik
- Farbenfroher Low-Poly-Stil, weiche Schatten, animiertes Meer, leichter Nebel, Tag-Nacht-Wechsel.
- Gebäude sehen auf jeder Stufe sichtbar anders aus.
- Im Dorf verbinden Wege das Rathaus mit jeder Haustür. Ihr Belag wird mit der Rathausstufe besser. Nachts leuchten Laternen und Fackeln.
- Dekoration bleibt billig: gemalter Lichtschein statt echter Lichtquellen, gleiche Dinge in einem InstancedMesh, auf "niedrig" weniger davon (Werte in `CONFIG.natur` und `CONFIG.pfade`).

### Steuerung
- Figur in der Third-Person-Ansicht, frei laufend.
- PC: WASD laufen, Shift rennen, Maus Kamera, E interagieren (halten sammelt weiter), F oder Klick angreifen, Leertaste ausweichen, R Schlachtruf, B Baumenü, M Karte, J Aufgabenbuch, Z Abriss zurücknehmen.
- Handy: Joystick links, Wischen für die Kamera, grosse Knöpfe rechts.

### Welt
- Eine grosse Insel, vom Meer begrenzt, aufgebaut aus einem Raster von Feldern (Chunks).
- Dorf in der Mitte. Startgebiete: Wald, Strand, Berge. Dazugekommen: Frostland, Wüste, Vulkan.
- Jedes Gebiet steht in `REGIONS`: Name, Position, Farben, Rohstoffe, Gegner, Burgen, Schwierigkeit.
- **Wichtig:** Neue Gebiete kommen nur durch einen neuen Eintrag in `REGIONS` dazu. Alte Spielstände und Dörfer dürfen dabei nie kaputtgehen.

### Dorf
- Rohstoffe: Holz, Stein, Nahrung, Gold.
- Gebäude: Rathaus, Haus, Holzfäller, Steinbruch, Bauernhof, Goldmine, Lager, Kaserne, Mauer, Wachturm.
- Frei auf einem Raster platzieren, drehen, verschieben. Vorschau grün = möglich, rot = blockiert.
- 5 Stufen pro Gebäude. Die Rathausstufe begrenzt alle anderen.
- Grundstück in Schritten gegen Gold vergrössern.
- Produktion läuft auch offline weiter, höchstens 8 Stunden.
- Bewohner laufen herum, arbeiten und gehen nachts schlafen. Nachts leuchten die Fenster.
- Höhere Kasernenstufen bilden schneller aus, zwei Kasernen arbeiten zusammen. Truppen lassen sich entlassen (halbe Kosten zurück).
- Mauern lassen sich alle auf einmal ausbauen.
- Ein grüner Pfeil über einem Gebäude zeigt, dass der Ausbau gerade möglich ist.

### Überfälle
- Ab der ersten eroberten Burg kommen jede zweite Nacht Banditen, mit Vorwarnung und Himmelsrichtung. Nie während eines Burgangriffs. In den Einstellungen abschaltbar.
- Sie laufen zum Rathaus, stehlen zusammen höchstens 15 % der Vorräte und fliehen. Wer einen fliehenden Banditen erwischt, bekommt die Beute zurück.
- Mauern halten sie auf, eine Lücke lenkt sie um, Wachtürme schiessen auf sie. Kein Gebäude geht dauerhaft kaputt, eingerissene Mauern stehen danach wieder.

### Held und Aufgaben
- Erfahrung für besiegte Gegner, Burgen, Truhen und abgewehrte Überfälle. 10 Stufen, jede bringt mehr Schaden und Leben.
- Schlachtruf ab Heldenstufe 3: Truppen in der Nähe werden etwas geheilt und kämpfen 8 Sekunden lang stärker und schneller, danach 45 Sekunden Pause.
- Nach dem Tutorial 34 Aufgaben mit Belohnung. Wer alle Burgen erobert, sieht einmal den Abschluss mit seiner Bilanz und kann weiterspielen. Ein Wegweiser zeigt zum aktuellen Ziel, bei Burgen immer zur schwächsten freien.

### Erkunden
- Unentdecktes liegt auf der Karte im Nebel und wird beim Erkunden aufgedeckt.
- Burgen erscheinen erst auf der Karte, wenn man in ihrer Nähe war.
- Dazu Schatztruhen, Rohstoffe und kleine Gegnerlager.
- Auf der Karte: Klick aufs Dorf oder eine eigene Burg zum Reisen (nicht im Kampf), Klick auf eine freie Stelle für einen Wegpunkt.

### Burgen und Kampf
- 10 Burgen (5 davon in den neuen Gebieten). Je weiter vom Dorf entfernt, desto stärker.
- Vor dem Angriff anzeigen: Stufe, Verteidigung, mögliche Beute.
- Truppen: Schwertkämpfer, Bogenschütze, Schildträger, Rammbock, Heilerin, jede mit klaren Stärken und Schwächen. Die Heilerin greift nicht an, sie heilt die am stärksten verletzte Truppe oder den Helden.
- Kampf direkt in der Welt. Truppen folgen dem Spieler und greifen selbst an. Befehle: Angreifen, Folgen, Rückzug. Der Spieler kämpft mit: jeder dritte Hieb ist stärker, die Ausweichrolle macht kurz unverwundbar.
- Der Burgherr holt zu einem Wuchtschlag aus. Ein roter Kreis warnt, dann ausweichen. Ab Burgstufe 3 ruft er bei halbem Leben Wachen zu Hilfe, ab Stufe 4 gerät er kurz vor dem Ende in Raserei.
- Burgen haben Mauern, Tor, Türme, Wachen und einen Burgherrn als Boss.
- Sieg: Beute, und die Burg bringt laufend Gold. Niederlage: Truppen verloren, Dorf bleibt unbeschädigt.
- Eigene Burgen lassen sich in 3 Stufen ausbauen, jede bringt mehr Gold.
- Endlos-Modus: An jeder eigenen Burg kann man einen neuen Burgherrn herausfordern. Jeder Sieg bringt Beute und 1 Ruhm, die nächste Herausforderung an dieser Burg ist stärker. Wer verliert oder sich zurückzieht, behält die Burg. Mit dem Ruhm werden auch die Überfälle stärker.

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
