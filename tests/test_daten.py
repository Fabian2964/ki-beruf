"""Tests der Aufbereitung mit fiktiven Zahlen, ohne Netz."""

import datetime
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "skripte"))
import bauen
import laden


def beispiel():
    """Zwei verwandte Berufe: 99902 stark betroffen, 99812 kaum betroffen."""
    damals = {"99902": 100, "99903": 100, "99812": 6000}
    heute = {"99902": 150, "99903": 150, "99812": 9000}
    hefte = {"202203": (6300, damals), "202603": (9400, heute)}
    laender = {x: (600, {"99902": 10}) for x in bauen.LAENDER}
    titel = [{"name": "Testschreiber/in", "kldb": "99902"}, {"name": "Unbekannt", "kldb": "11111"}]
    umsteiger = [
        {"kldb": k, "kldb_name": n, "isco": i, "isco_name": i, "rang": r}
        for k, n, i, r in [
            ("99902", "Berufe in der Testschreiberei - fachlich ausgerichtete Tätigkeiten", "0001", "2"),
            ("99902", "Berufe in der Testschreiberei - fachlich ausgerichtete Tätigkeiten", "0002", "1"),
            ("99903", "Berufe in der Testschreiberei - komplexe Spezialistentätigkeiten", "0002", "1"),
            ("99812", "Berufe im Testbau - fachlich ausgerichtete Tätigkeiten", "0001", "1"),
        ]
    ]
    ilo = [{"isco": "0001", "klasse": "0", "mittel": "0.1"}, {"isco": "0002", "klasse": "4", "mittel": "0.6"}]
    aufgaben = {"0001": [[0.1, "Bauen"]], "0002": [[0.6, "Schreiben"]]}
    return hefte, laender, titel, umsteiger, ilo, aufgaben


class Bauen(unittest.TestCase):
    def setUp(self):
        self.neu = bauen.baue(*beispiel())
        self.berufe = self.neu["berufe"]["berufe"]

    def test_schwerpunkt_steht_vorn(self):
        self.assertEqual(self.berufe["99902"]["g"], ["0002", "0001"])
        self.assertEqual(self.berufe["99902"]["n"], "Testschreiberei")

    def test_entwicklung_ueber_alle_niveaus(self):
        self.assertEqual(self.berufe["99902"]["b"], [200, 300])
        self.assertEqual(self.berufe["99902"]["e"], 150)

    def test_weniger_betroffener_verwandter_beruf(self):
        self.assertEqual(self.berufe["99902"]["v"], ["99812"])
        self.assertNotIn("v", self.berufe["99812"])

    def test_verteilung_und_rang(self):
        d = self.neu["deutschland"]
        self.assertEqual(d["stufen"], [9000, 0, 0, 300, 0])
        self.assertEqual(d["rang"], [[0.1, 0.0], [0.6, 96.8]])
        self.assertEqual(d["trend"], {"stark": [200, 300], "uebrige": [6000, 9000]})

    def test_nur_titel_bekannter_berufe(self):
        self.assertEqual(dict(self.neu["titel"]), {"99902": ["Testschreiber/in"]})

    def test_unplausible_daten_brechen_ab(self):
        with self.assertRaisesRegex(SystemExit, "Summe der Länder.*Zu wenige Berufe"):
            bauen.pruefe(self.neu)

    def test_aelterer_stand_bricht_ab(self):
        alt = {"stand": "202606", "gesamt": [9400]}
        with self.assertRaisesRegex(SystemExit, "ist älter als"):
            bauen.pruefe(self.neu, alt)


class Laden(unittest.TestCase):
    def test_kandidaten_neueste_zuerst(self):
        self.assertEqual(laden.kandidaten(datetime.date(2026, 12, 24))[:3], ["202609", "202606", "202603"])
        self.assertEqual(laden.kandidaten(datetime.date(2027, 1, 5))[0], "202612")

    def test_vergleich_beginnt_vor_chatgpt(self):
        self.assertEqual(laden.vergleichsjahre("202603")[0], "202203")
        self.assertEqual(laden.vergleichsjahre("202612")[0], "202112")


if __name__ == "__main__":
    unittest.main()
