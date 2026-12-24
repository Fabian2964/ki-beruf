"""Einmalige Vorbereitung der festen Quellen (ILO-Index, Umsteigeschlüssel, Berufsbenennungen, Karte).

Liest die Originale aus .cache/ und legt schlanke Fassungen in daten/quelle/ ab.
Nur nötig, wenn eine dieser Quellen neu erscheint. Adressen: README.md, Abschnitt Quellen.
"""

import csv
import html
import json
import re
from pathlib import Path

import openpyxl

WURZEL = Path(__file__).resolve().parent.parent
CACHE = WURZEL / ".cache"
ZIEL = WURZEL / "daten" / "quelle"

KLASSEN = ["Not Exposed", "Minimal Exposure", "Gradient 1", "Gradient 2", "Gradient 3", "Gradient 4"]


def schreibe_csv(name, kopf, zeilen):
    with open(ZIEL / name, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(kopf)
        w.writerows(zeilen)
    print(name, len(zeilen))


def ilo_tabelle(text):
    """Tabelle mit Klasse, ISCO-Code, Name, Mittelwert und Streuung aus dem ILO-Papier."""
    zellen = [
        html.unescape(re.sub(r"<[^>]+>", " ", z)).strip() for z in re.findall(r"<td[^>]*>(.*?)</td>", text, re.DOTALL)
    ]
    zellen = [re.sub(r"\s+", " ", z) for z in zellen]
    zeilen = []
    for i, z in enumerate(zellen[:-4]):
        if re.fullmatch(r"\d{4}", zellen[i + 1]) and re.fullmatch(r"\d(\.\d+)?", zellen[i + 3]):
            klasse = next((k for k, n in enumerate(KLASSEN) if z.lower().endswith(n.lower())), None)
            if klasse is None:
                continue  # andere Tabelle im Papier
            zeilen.append([zellen[i + 1], zellen[i + 2], klasse, float(zellen[i + 3]), float(zellen[i + 4])])
    if len(zeilen) != 427 or len({z[0] for z in zeilen}) != 427:
        raise SystemExit(f"ILO-Tabelle hat {len(zeilen)} statt 427 Berufe")
    return sorted(zeilen)


def ilo_aufgaben(baum):
    zeilen = []

    def lauf(knoten, tiefe):
        if tiefe == 4:
            for i, k in enumerate(knoten.get("children", [])):
                m = re.match(r"\( ([\d.]+) \) - (.*)", k["name"], re.DOTALL)
                text = re.sub(r"\s+", " ", m.group(2)).replace("‚Äô", "'").replace("¬¥", "'").strip(" ;.")
                zeilen.append([knoten["name"][:4], i, float(m.group(1)), text])
        else:
            for k in knoten.get("children", []):
                lauf(k, tiefe + 1)

    lauf(baum, 0)
    return zeilen


def main():
    ZIEL.mkdir(parents=True, exist_ok=True)
    schreibe_csv(
        "ilo-berufe.csv",
        ["isco", "name_en", "klasse", "mittel", "streuung"],
        ilo_tabelle((CACHE / "ilo-wp140.html").read_text(encoding="utf-8")),
    )
    schreibe_csv(
        "ilo-aufgaben.csv",
        ["isco", "nr", "wert", "text_en"],
        ilo_aufgaben(json.loads((CACHE / "ilo-aufgaben.json").read_text(encoding="utf-8"))),
    )

    blatt = openpyxl.load_workbook(CACHE / "umsteiger.xlsx", read_only=True).worksheets[1]
    zeilen = [r for r in blatt.iter_rows(values_only=True)]
    if not str(zeilen[4][0]).startswith("KldB 2010") or not str(zeilen[4][3]).startswith("ISCO-08"):
        raise SystemExit("Umsteigeschlüssel hat einen neuen Aufbau")
    schreibe_csv(
        "umsteiger.csv",
        ["kldb", "kldb_name", "isco", "isco_name", "rang"],
        [[r[0], r[1].strip(), r[3], r[4].strip(), r[7]] for r in zeilen[5:] if r[0] and r[3]],
    )

    blatt = openpyxl.load_workbook(CACHE / "benennungen.xlsx", read_only=True).worksheets[1]
    zeilen = [r for r in blatt.iter_rows(values_only=True)]
    if zeilen[4][0] != "Berufsbenennungen":
        raise SystemExit("Verzeichnis der Berufsbenennungen hat einen neuen Aufbau")
    schreibe_csv("benennungen.csv", ["name", "kldb"], [[r[0].strip(), r[1]] for r in zeilen[5:] if r[0] and r[1]])

    karte(json.loads((CACHE / "vg2500_lan.json").read_text(encoding="utf-8")))


def karte(geo, breite=400):
    """Grenzen auf ein festes Raster runden: gemeinsame Grenzen bleiben deckungsgleich."""
    geo = {"features": [f for f in geo["features"] if f["properties"]["gf"] == 9]}  # nur Land, keine Seeflächen
    punkte = [p for f in geo["features"] for poly in f["geometry"]["coordinates"] for ring in poly for p in ring]
    x0, x1 = min(p[0] for p in punkte), max(p[0] for p in punkte)
    y0, y1 = min(p[1] for p in punkte), max(p[1] for p in punkte)
    k = breite / (x1 - x0)
    pfade = {}
    for f in geo["features"]:
        d = ""
        for poly in f["geometry"]["coordinates"]:
            for ring in poly:
                r = []
                for x, y in ((p[0], p[1]) for p in ring):
                    q = (round((x - x0) * k), round((y1 - y) * k))
                    if not r or r[-1] != q:
                        r.append(q)
                if len(r) > 4:
                    d += "M" + "L".join(f"{a} {b}" for a, b in r[:-1]) + "Z"
        e = f["properties"]
        pfade[e["ags"]] = pfade.get(e["ags"], "") + d
    if len(pfade) != 16:
        raise SystemExit(f"Karte hat {len(pfade)} statt 16 Länder")
    (ZIEL / "karte.json").write_text(
        json.dumps({"breite": breite, "hoehe": round((y1 - y0) * k), "laender": dict(sorted(pfade.items()))}),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
