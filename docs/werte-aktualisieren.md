# Werte aktualisieren

## Beschäftigtenzahlen

Läuft automatisch jeden Montag. Von Hand:

```sh
python skripte/laden.py    # rund zwölf Minuten
python skripte/bauen.py
npm test
```

Bricht `bauen.py` ab, hat sich der Aufbau der Excel-Datei geändert. Dann Spalten in `lies_heft` anpassen, nicht die Prüfung lockern.

## Studien (Prüftermin `pruefenBis` in `docs/werte.json`)

1. Jeden Link öffnen und Aussage und Zahl mit dem Original vergleichen.
2. Neuere Studien suchen, vor allem bei IAB und IW. Überholte ersetzen.
3. `stand` und `abruf` anpassen, `pruefenBis` um höchstens sechs Monate verschieben.
4. `npm test` und `npm run faellig` ausführen.

## KI-Index der ILO

Der Index vom Mai 2025 darf höchstens 24 Monate alt sein. Ab Juni 2027 scheitern die Tests, wenn bis dahin keine neue Fassung eingebaut ist.

1. Auf der Seite der ILO nach einer neuen Fassung des „Global Index of Occupational Exposure“ suchen.
2. Dateien nach `.cache/` laden und `python skripte/quellen_vorbereiten.py` ausführen.
3. Geänderte Aufgaben in `daten/quelle/aufgaben-*.txt` neu übersetzen und prüfen.
4. Erwartete Werte in `tests/daten.test.js` aus der neuen Veröffentlichung übernehmen.
