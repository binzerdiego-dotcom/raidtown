# Raidtown

3D-Spiel im Browser: Dorf aufbauen, Insel erkunden, Burgen angreifen.

Der ganze Spielplan, die Regeln und der aktuelle Stand stehen in [CLAUDE.md](CLAUDE.md).

## Spielen

Das Spiel braucht keinen Build-Schritt, aber einen kleinen Webserver (per Doppelklick auf `index.html` laden die Module nicht):

```bash
python3 -m http.server 8000
```

Danach im Browser `http://localhost:8000` öffnen. Three.js wird von cdn.jsdelivr.net geladen, beim ersten Start braucht es also Internet.

Steuerung am PC: WASD laufen, Shift rennen, Klick ins Bild für die Maus-Kamera (oder rechte Maustaste halten), E Aktion, F oder Klick angreifen, Leertaste ausweichen, B Baumenü, M Karte (Klick aufs Dorf oder eine eigene Burg reist dorthin), J Aufgabenbuch, Z letzten Abriss zurücknehmen, Esc Menü. Am Handy: links wischen zum Laufen, rechts wischen für die Kamera, Knöpfe rechts.

## Mitmachen

1. Einladung zum Repository annehmen.
2. In Claude Code das eigene GitHub-Konto verbinden und `raidtown` auswählen.
3. Aufgabe schreiben, zum Beispiel: "Lies CLAUDE.md und baue Schritt 1."
4. Den Pull Request auf GitHub prüfen und mit "Merge" übernehmen.

Vorher absprechen, wer woran arbeitet, und pro Aufgabe einen neuen Chat starten.
