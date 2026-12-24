"""Baut aus den Quellen die Daten der Seite (docs/daten/*.json) und prüft sie dabei."""

import csv
import datetime
import json
import re
from collections import defaultdict
from pathlib import Path

WURZEL = Path(__file__).resolve().parent.parent
QUELLE = WURZEL / "daten" / "quelle"
CACHE = WURZEL / ".cache" / "ba"
ZIEL = WURZEL / "docs" / "daten"
LAENDER = [f"{i:02d}" for i in range(1, 17)]

# ILO-Klassen: 0 Not Exposed, 1 Minimal, 2 bis 5 Gradient 1 bis 4.
# Die Seite zeigt fünf Stufen: Gradient 1 und 2 (beide mit starken Unterschieden zwischen den
# Aufgaben) sind zusammengefasst.
STUFE = {0: 0, 1: 1, 2: 2, 3: 2, 4: 3, 5: 4}
STARK = 3  # ab hier zählt ein Beruf als "stark betroffen" (Gradient 3 und 4)
VIEL = 0.5  # ILO: mittleres und hohes Automatisierungspotenzial einer Aufgabe
ETWAS = 0.25

NIVEAU_SPALTE = {"1": 4, "2": 5, "3": 6, "4": 7}

# Entwicklung und Länderzahlen stehen auf der Ebene der Berufsuntergruppe (4-Steller, alle
# Anforderungsniveaus zusammen): Die BA warnt, dass sich Beschäftigte seit der Überarbeitung der
# Klassifikation 2021 zwischen den Niveaus verschieben. Einzelne 5-Steller springen dadurch stark.
# Kranken- und Altenpflege lassen sich laut BA seit der gemeinsamen Ausbildung (2020) nicht mehr
# trennscharf unterscheiden und werden deshalb gemeinsam ausgewiesen.
ZUSAMMEN = [(("8130", "8210"), "Kranken- und Altenpflege zusammen")]


def lies_csv(name):
    with open(QUELLE / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def lies_heft(pfad):
    """Tabelle II der BA: Beschäftigte je Berufsuntergruppe (4-Steller) und Anforderungsniveau."""
    import openpyxl

    mappe = openpyxl.load_workbook(pfad, read_only=True)
    return heft_zeilen(list(mappe["SVB - Tabelle II"].iter_rows(values_only=True)))


def heft_zeilen(zeilen):
    kopf = next(i for i, r in enumerate(zeilen) if str(r[0] or "").startswith("ausgeübte Tätigkeit"))
    stichtag = next(m for r in zeilen[:kopf] if (m := re.search(r"Stichtag (\d\d)\.(\d\d)\.(\d{4})", str(r[0] or ""))))
    namen = [str(x or "").strip() for x in zeilen[kopf + 2][4:8]]
    if zeilen[kopf][1] != "Insgesamt" or namen != ["Helfer", "Fachkraft", "Spezialist", "Experte"]:
        raise ValueError(f"Die BA-Tabelle hat einen neuen Aufbau: {namen}")
    werte, gesamt = {}, None
    for r in zeilen[kopf + 3 :]:
        if r[0] == "Insgesamt":
            gesamt = r[1]
        m = re.match(r"(\d{4}) \S", str(r[0] or ""))
        if not m:
            continue
        for niveau, spalte in NIVEAU_SPALTE.items():
            w = r[spalte]
            if w == "*":  # aus Datenschutzgründen gesperrt
                werte[m[1] + niveau] = None
            elif isinstance(w, (int, float)) and w > 0:
                werte[m[1] + niveau] = int(w)
            elif w not in (0, None, "-", "x"):
                raise ValueError(f"Unerwarteter Wert {w!r} bei {r[0]}")
    if len(werte) < 1000 or not gesamt:
        raise ValueError(f"Nur {len(werte)} Berufe gelesen")
    return stichtag[3] + stichtag[2], gesamt, werte


def lies_aufgaben():
    wert = {(r["isco"], int(r["nr"])): float(r["wert"]) for r in lies_csv("ilo-aufgaben.csv")}
    aufgaben = defaultdict(list)
    for datei in sorted(QUELLE.glob("aufgaben-*.txt")):
        for zeile in datei.read_text(encoding="utf-8").splitlines():
            isco, *teile = zeile.split("|")
            for teil in teile:
                nr, text = teil.split(" ", 1)
                if text != "-":  # im Original keine Aufgabe, sondern ein Satzrest
                    aufgaben[isco].append((wert[isco, int(nr)], text))
    return {k: [[round(w, 2), t] for w, t in sorted(v, key=lambda x: (-x[0], x[1]))] for k, v in aufgaben.items()}


NIVEAU_TEXT = {"1": "Helfer", "2": "Fachkraft", "3": "Spezialist", "4": "Experte"}


def kurzname(name):
    """'Berufe in der Softwareentwicklung - hoch komplexe Tätigkeiten' wird 'Softwareentwicklung'."""
    name = re.sub(
        r"\s+[-–]\s*(Helfer-/Anlerntätigkeiten|fachlich ausgerichtete Tätigkeiten|"
        r"(hoch )?komplexe (Spezialisten)?[tT]ätigkeiten)\s*$",
        "",
        name,
    )
    voll = name.replace("(ohne Spezialisierung)", "").replace("(sonstige spezifische Tätigkeitsangabe)", "(sonstige)")
    name = re.sub(r"^Berufe (in|im|für|der|in der|in den) (der |den |dem )?", "", name)
    name = re.sub(r"\((ohne Spezialisierung)\)", "", name)
    name = name.replace("(sonstige spezifische Tätigkeitsangabe)", "(sonstige)")
    kurz = re.sub(r"\s+", " ", name).strip()
    return kurz if kurz[:1].isupper() else re.sub(r"\s+", " ", voll).strip()  # "Berufe in der öffentlichen Verwaltung"


def summe(werte, untergruppen):
    teile = [werte.get(u + n) for u in untergruppen for n in "1234"]
    return None if all(t is None for t in teile) else sum(t or 0 for t in teile)


def alternativen(kldb, berufe, isco, anzahl=4):
    """Fachlich verwandte Berufe mit geringerer Betroffenheit.

    Verwandt: gleiche Berufshauptgruppe (KldB-2-Steller), gleiches Anforderungsniveau oder eins höher.
    Geringer: mindestens eine Stufe tiefer. Mindestens 5.000 Beschäftigte. Nähere zuerst
    (gleicher 3-Steller), dann größere Berufe. Je Berufsuntergruppe höchstens ein Vorschlag.
    """
    ich = berufe[kldb]
    if not ich["g"]:
        return []
    meine = isco[ich["g"][0]]["s"]
    liste = []
    for k, b in berufe.items():
        if k[:4] == kldb[:4] or not b["g"] or k[:2] != kldb[:2] or (b["e"] or 0) < 5000:
            continue
        if int(k[4]) - int(kldb[4]) not in (0, 1) or k[3] == "9" or isco[b["g"][0]]["s"] >= meine:
            continue
        liste.append((k[:3] != kldb[:3], -b["e"], k))
    aus = {}
    for *_, k in sorted(liste):
        aus.setdefault(k[:4], k)
    return list(aus.values())[:anzahl]


def baue(hefte, laender, titel, umsteiger, ilo, aufgaben):
    """hefte: {Stichtag: (gesamt, werte)}, laender: {Land: (gesamt, werte)}, beide wie lies_heft."""
    stichtage = sorted(hefte)
    neu = hefte[stichtage[-1]][1]

    isco = {}
    for r in ilo:
        if r["isco"] in aufgaben:
            k = int(r["klasse"])
            isco[r["isco"]] = {"w": float(r["mittel"]), "s": STUFE[k], "a": aufgaben[r["isco"]]}

    zuordnung, namen = defaultdict(list), {}
    for r in sorted(umsteiger, key=lambda r: (r["kldb"], int(r["rang"]))):
        namen[r["kldb"]] = kurzname(r["kldb_name"])
        if r["isco"] in isco:
            isco[r["isco"]]["n"] = r["isco_name"]
            zuordnung[r["kldb"]].append(r["isco"])
    isco = {k: v for k, v in isco.items() if "n" in v}

    gruppe = {}
    for codes, name in ZUSAMMEN:
        for c in codes:
            gruppe[c] = (codes, name)

    berufe = {}
    for kldb, name in namen.items():
        if kldb[0] == "0":  # Soldatinnen und Soldaten sind nicht sozialversicherungspflichtig
            continue
        codes, zusatz = gruppe.get(kldb[:4], ((kldb[:4],), None))
        b = {
            "n": name,
            "g": zuordnung[kldb],
            "e": neu.get(kldb),
            "b": [summe(hefte[s][1], codes) for s in stichtage],
            "l": [summe(laender[x][1], codes) for x in LAENDER],
        }
        if zusatz:
            b["z"] = zusatz
        berufe[kldb] = b
    for kldb, b in berufe.items():
        a = alternativen(kldb, berufe, isco)
        if a:
            b["v"] = a

    def verteilung(werte):
        """Beschäftigte je Stufe; dazu Wert -> Beschäftigte für den Vergleich mit allen."""
        stufen, nach_wert = [0] * 5, defaultdict(int)
        for k, n in werte.items():
            g = berufe.get(k, {}).get("g")
            if n and g:
                stufen[isco[g[0]]["s"]] += n
                nach_wert[isco[g[0]]["w"]] += n
        return stufen, nach_wert

    stufen, nach_wert = verteilung(neu)
    land = {}
    for x in LAENDER:
        s, _ = verteilung(laender[x][1])
        land[x] = {"gesamt": laender[x][0], "stufen": s}

    # Entwicklung nach Betroffenheit: je Berufsuntergruppe mit der heutigen Verteilung auf die
    # Anforderungsniveaus, damit Umbuchungen zwischen den Niveaus das Ergebnis nicht verfälschen.
    trend = {"stark": [], "uebrige": []}
    for s in stichtage:
        summen = {"stark": 0.0, "uebrige": 0.0}
        for u in {k[:4] for k in berufe}:
            damals, heute = summe(hefte[s][1], (u,)), summe(neu, (u,))
            for n in "1234":
                b = berufe.get(u + n)
                if damals and heute and b and b["g"]:
                    art = "stark" if isco[b["g"][0]]["s"] >= STARK else "uebrige"
                    summen[art] += damals * (neu.get(u + n) or 0) / heute
        for art, wert in summen.items():
            trend[art].append(round(wert))

    kum, summe_alle = [], sum(nach_wert.values())
    lauf = 0
    for w in sorted(nach_wert):
        kum.append([w, round(lauf / summe_alle * 100, 1)])  # Anteil mit kleinerem Wert
        lauf += nach_wert[w]

    titelliste = defaultdict(list)
    for r in titel:
        if r["kldb"] in berufe:
            titelliste[r["kldb"]].append(r["name"])

    return {
        "berufe": {"stichtage": stichtage, "berufe": berufe, "isco": isco},
        "titel": titelliste,
        "deutschland": {
            "stand": stichtage[-1],
            "stichtage": stichtage,
            "gesamt": [hefte[s][0] for s in stichtage],
            "zugeordnet": summe_alle,
            "stufen": stufen,
            "trend": trend,
            "rang": kum,
            "laender": land,
        },
    }


def pruefe(neu, alt=None):
    """Bricht ab, wenn die Daten unplausibel sind oder gegenüber der letzten Fassung einbrechen."""
    d, b = neu["deutschland"], neu["berufe"]
    fehler = []
    if d["zugeordnet"] < 0.97 * d["gesamt"][-1]:
        fehler.append(f"Nur {d['zugeordnet'] / d['gesamt'][-1]:.1%} der Beschäftigten zugeordnet")
    if abs(sum(l["gesamt"] for l in d["laender"].values()) / d["gesamt"][-1] - 1) > 0.005:
        fehler.append("Summe der Länder passt nicht zu Deutschland")
    if len(b["berufe"]) < 1250 or len(b["isco"]) < 400:
        fehler.append("Zu wenige Berufe")
    if any(not i["a"] for i in b["isco"].values()):
        fehler.append("Beruf ohne Aufgaben")
    if alt:
        if d["stand"] < alt["stand"]:
            fehler.append(f"Stand {d['stand']} ist älter als {alt['stand']}")
        if abs(d["gesamt"][-1] / alt["gesamt"][-1] - 1) > 0.05:
            fehler.append("Zahl der Beschäftigten weicht um mehr als 5 % von der letzten Fassung ab")
    if fehler:
        raise SystemExit("Daten nicht übernommen: " + "; ".join(fehler))


def main():
    dateien = sorted(CACHE.glob("d-*.xlsx"))
    laenderdateien = sorted(CACHE.glob("01-*.xlsx"))
    if not dateien or not laenderdateien:
        raise SystemExit("Erst laden: python skripte/laden.py")
    stand = laenderdateien[-1].stem.split("-")[1]
    from laden import vergleichsjahre

    hefte = {}
    for s in vergleichsjahre(stand):
        stichtag, gesamt, werte = lies_heft(CACHE / f"d-{s}.xlsx")
        if stichtag != s:
            raise SystemExit(f"d-{s}.xlsx enthält den Stichtag {stichtag}")
        hefte[s] = (gesamt, werte)
    laender = {x: lies_heft(CACHE / f"{x}-{stand}.xlsx")[1:] for x in LAENDER}
    neu = baue(
        hefte,
        laender,
        lies_csv("benennungen.csv") + lies_csv("weitere-benennungen.csv"),
        lies_csv("umsteiger.csv"),
        lies_csv("ilo-berufe.csv"),
        lies_aufgaben(),
    )
    neu["deutschland"]["abruf"] = (
        datetime.datetime.fromtimestamp((CACHE / f"d-{stand}.xlsx").stat().st_mtime, datetime.UTC).date().isoformat()
    )
    pfad = ZIEL / "deutschland.json"
    pruefe(neu, json.loads(pfad.read_text(encoding="utf-8")) if pfad.exists() else None)
    ZIEL.mkdir(parents=True, exist_ok=True)
    neu["karte"] = json.loads((QUELLE / "karte.json").read_text(encoding="utf-8"))
    for name, inhalt in neu.items():
        (ZIEL / f"{name}.json").write_text(
            json.dumps(inhalt, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
        )
    print(f"Stand {stand}: {len(neu['berufe']['berufe'])} Berufe, {len(neu['berufe']['isco'])} Vergleichsberufe")


if __name__ == "__main__":
    main()
