# KI-Job-Check

Beruf eingeben und sehen: welche Aufgaben generative KI heute übernehmen kann, was beim Menschen bleibt, wie sich die Beschäftigung entwickelt und welche verwandten Berufe weniger betroffen sind. Ohne Anmeldung, ohne Cookies, ohne Verbindung zu anderen Servern.

Die Seite liegt fertig in `docs/` und braucht keinen Bauschritt. Ansehen: `npm start`, dann <http://localhost:8000>.

## Quellen

| Quelle                                                                                                                                                                                                                                 | Art und Umfang                                            | Stand                   | Rhythmus                                  | Lizenz                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------- | ----------------------------------------- | ------------------------- |
| [ILO Working Paper 140](https://webapps.ilo.org/static/english/intserv/working-papers/wp140/index.html), DOI 10.54394/HETP0387                                                                                                         | HTML und JSON, 427 Berufe, rund 3.200 Aufgaben            | Mai 2025                | unregelmäßig (2023, 2025)                 | CC BY 4.0                 |
| [Bundesagentur für Arbeit, Beschäftigte nach Berufen](https://statistik.arbeitsagentur.de/SiteGlobals/Forms/Suche/Einzelheftsuche_Formular.html?topic_f=beschaeftigung-sozbe-bo-heft)                                                  | Excel, je Stichtag eine Datei für Deutschland und je Land | 31. März 2026           | vierteljährlich, rund sechs Monate später | Nutzung mit Quellenangabe |
| [Bundesagentur für Arbeit, Umsteigeschlüssel und Berufsbenennungen](https://statistik.arbeitsagentur.de/DE/Navigation/Grundlagen/Klassifikationen/Klassifikation-der-Berufe/KldB2010-Fassung2020/Arbeitsmittel/Arbeitsmittel-Nav.html) | Excel, rund 18.900 Berufsbezeichnungen                    | KldB 2010, Fassung 2020 | bei neuer Klassifikation                  | Nutzung mit Quellenangabe |
| [BKG, Verwaltungsgebiete 1:2.500.000](https://gdz.bkg.bund.de/)                                                                                                                                                                        | Umrisse der Länder, vereinfacht                           | Dezember 2023           | jährlich                                  | dl-de/by-2-0              |

Die Studien stehen mit Links in `docs/werte.json`.

## So entsteht das Ergebnis

1. Die Berufsbezeichnung führt über das amtliche Verzeichnis zu einer von rund 1.300 Berufsgattungen (KldB 2010).
2. Der amtliche Umsteigeschlüssel führt zum internationalen Beruf (ISCO-08). Bei mehreren gilt der Schwerpunkt, die übrigen stehen zur Auswahl.
3. Aufgaben mit einem ILO-Wert ab 0,5 zählen als „kann viel übernehmen“, ab 0,25 als „kann unterstützen“. Die Stufe folgt der Klasse der ILO.

## Bekannte Grenzen

- **Übersetzung:** Die 3.154 deutschen Kurztexte in `daten/quelle/aufgaben-*.txt` sind mit KI-Unterstützung entstanden. 45 zufällig gewählte wurden mit dem Original verglichen. Eine vollständige Durchsicht durch einen Menschen steht aus.
- **Zuordnung:** Der Umsteigeschlüssel ist grob. Bankkaufleute etwa landen beim Schalterdienst, Projektleitung bei der Leitung von Sekretariaten. Die Seite nennt deshalb den Vergleichsberuf.
- **Ohne Wert:** 18 kleine Berufsgattungen haben keinen ILO-Wert und erscheinen nicht. Abgedeckt sind 99 Prozent der Beschäftigten.
- **Vergleich ab März 2022 statt 2019:** Die BA hat die Zuordnung der Berufe 2021 umgestellt, einzelne Reihen springen dort. März 2022 ist zudem der letzte März vor ChatGPT.
- **Ebene der Reihen:** Entwicklung und Länderzahlen gelten für die Berufsuntergruppe (4-Steller). Bei einzelnen Anforderungsniveaus verschieben Umbuchungen das Bild. Kranken- und Altenpflege sind aus demselben Grund zusammengefasst. Von der BA gesperrte Einzelwerte fehlen in den Summen.
- **Länder statt Kreise:** Zahlen je Beruf und Kreis veröffentlicht die BA nicht frei.
- **Kein Kausalbeleg:** Die Beschäftigung zeigt nicht, ob KI die Ursache ist.

## Aktualisierung

Jeden Montag sucht GitHub Actions nach einem neuen Stichtag, baut die Daten, prüft sie gegen die letzte Fassung und veröffentlicht nur nach bestandenen Tests. Der monatliche Lauf meldet überfällige Studien. Sind Hauptdaten zu alt, scheitern die Tests und die Seite zeigt selbst einen Hinweis. Von Hand: [docs/werte-aktualisieren.md](docs/werte-aktualisieren.md).

Die Seite der BA erlaubt nur etwa einen Abruf in 30 Sekunden. Ein voller Lauf dauert deshalb rund zwölf Minuten.

## Prüfen

```sh
npm ci && pip install -r requirements.txt
npm run format:pruefen && npm test && npm run test:python
npx playwright install chromium webkit && npm run test:browser
```

## Einbetten

Im iframe meldet die Seite nur ihre Höhe: `{ typ: "ki-job-check:hoehe", hoehe: 1234 }` per `postMessage`.
