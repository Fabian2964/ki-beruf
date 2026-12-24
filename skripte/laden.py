"""Lädt die Beschäftigtenzahlen der Bundesagentur für Arbeit (BA) nach .cache/.

Je Stichtag gibt es eine Excel-Datei für Deutschland (Kennung d) und je Land (01 bis 16).
Die Seite der BA sperrt schnelle Abrufe (HTTP 429, robots.txt: 30 Sekunden Abstand),
deshalb wartet das Skript zwischen zwei Dateien und bricht bei anhaltender Sperre ab.
"""

import datetime
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

CACHE = Path(__file__).resolve().parent.parent / ".cache" / "ba"
ADRESSE = (
    "https://statistik.arbeitsagentur.de/Statistikdaten/Detail/{s}/iiia6/"
    "beschaeftigung-sozbe-bo-heft/bo-heft-{l}-0-{s}-xlsx.xlsx"
)
LAENDER = [f"{i:02d}" for i in range(1, 17)]
PAUSE = 33


def kandidaten(heute):
    """Quartalsstichtage, neueste zuerst. Die BA veröffentlicht rund sechs Monate später."""
    j, m = heute.year, (heute.month - 1) // 3 * 3
    if m == 0:
        j, m = j - 1, 12
    aus = []
    while len(aus) < 6:
        aus.append(f"{j}{m:02d}")
        m -= 3
        if m == 0:
            j, m = j - 1, 12
    return aus


def vergleichsjahre(stichtag):
    """Gleicher Monat ab dem letzten Jahr vor dem Start von ChatGPT (30. November 2022)."""
    jahr, monat = int(stichtag[:4]), stichtag[4:]
    erstes = 2022 if int(monat) < 11 else 2021
    return [f"{j}{monat}" for j in range(erstes, jahr + 1)]


def hole(kennung, stichtag, versuche=(90, 180, 300, 600)):
    """True, wenn die Datei da ist; False, wenn es sie (noch) nicht gibt."""
    ziel = CACHE / f"{kennung}-{stichtag}.xlsx"
    if ziel.exists():
        return True
    CACHE.mkdir(parents=True, exist_ok=True)
    for warten in (*versuche, None):
        time.sleep(PAUSE)
        anfrage = urllib.request.Request(
            ADRESSE.format(s=stichtag, l=kennung), headers={"User-Agent": "Mozilla/5.0 (compatible; Datenabruf)"}
        )
        try:
            with urllib.request.urlopen(anfrage, timeout=60) as antwort:
                inhalt = antwort.read()
        except urllib.error.HTTPError as fehler:
            if fehler.code == 404:
                return False
            if fehler.code not in (429, 503) or warten is None:
                raise
            print(f"{kennung} {stichtag}: HTTP {fehler.code}, warte {warten} s", flush=True)
            time.sleep(warten)
            continue
        if inhalt[:2] != b"PK":  # keine Excel-Datei, etwa eine Fehlerseite
            return False
        ziel.write_bytes(inhalt)
        print(f"{kennung} {stichtag}: {len(inhalt)} Bytes", flush=True)
        return True


def main():
    bekannt = sys.argv[1] if len(sys.argv) > 1 else ""  # Stand der veröffentlichten Fassung
    for stichtag in kandidaten(datetime.datetime.now(datetime.UTC).date()):
        if stichtag <= bekannt:
            print("Kein neuer Stichtag.")
            return
        if hole("d", stichtag):
            break
    else:
        raise SystemExit("Kein Stichtag der letzten sechs Quartale gefunden. Adresse prüfen.")
    for s in vergleichsjahre(stichtag):
        if not hole("d", s):
            raise SystemExit(f"Deutschland {s} fehlt")
    for land in LAENDER:
        if not hole(land, stichtag):
            raise SystemExit(f"Land {land} {stichtag} fehlt")
    print(f"Vollständig: {stichtag}")


if __name__ == "__main__":
    main()
