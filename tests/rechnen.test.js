import assert from "node:assert/strict";
import test from "node:test";
import * as r from "../docs/rechnen.js";
import { index, norm, suche } from "../docs/suche.js";
import { alterMonate, ueberfaellig, zuAlt } from "../docs/aktuell.js";

test("Aufgaben zählen, auch mit eigener Auswahl", () => {
  const a = [
    [0.6, "a"],
    [0.5, "b"],
    [0.49, "c"],
    [0.25, "d"],
    [0.24, "e"],
  ];
  assert.deepEqual(r.zaehle(a), { viel: 2, etwas: 2, kaum: 1, alle: 5 });
  assert.deepEqual(
    r.zaehle(a, i => i > 0),
    { viel: 1, etwas: 2, kaum: 1, alle: 4 },
  );
  assert.match(
    r.erklaerung(
      r.zaehle(a, () => false),
      true,
    ),
    /mindestens eine Aufgabe/,
  );
});

test("Zahlen in deutscher Schreibweise", () => {
  assert.equal(r.rund(318850), "319.000");
  assert.equal(r.rund(1549), "1.500");
  assert.equal(r.rund(87), "87");
  assert.equal(r.mitVorzeichen(-4.6), "−5 %");
  assert.equal(r.mitVorzeichen(-0.3), "±0 %");
  assert.equal(r.veraenderung([200, null, 250]), 25);
  assert.equal(r.veraenderung([null, 5]), null);
  assert.equal(r.monat("202603"), "März 2026");
});

test("Vergleich mit allen Beschäftigten", () => {
  const rang = [
    [0.1, 0],
    [0.3, 40],
    [0.6, 90],
  ];
  assert.match(r.rangsatz(0.6, rang), /^Stärker betroffen als 90 /);
  assert.match(r.rangsatz(0.1, rang), /^Weniger betroffen als 60 /);
});

test("Kartenklassen und Reihenfolge der Länder", () => {
  const g = r.klassen([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, null]);
  assert.deepEqual(
    [1, 10].map(w => r.klasse(w, g)),
    [0, 4],
  );
  assert.equal(r.KENNUNGEN[0], "01");
  assert.equal(r.KENNUNGEN.at(-1), "16");
});

test("Suche findet Schreibweisen des Alltags", () => {
  const liste = index({
    10001: ["Bürokaufmann/-frau"],
    10002: ["Koch/Köchin"],
    10003: ["Lehrer/in - Grundschulen"],
    10004: ["Kfz-Mechatroniker/in"],
  });
  const erster = q => suche(liste, q)[0]?.kldb;
  assert.equal(norm("Bürokaufmann/-frau"), "buerokaufmann buerokauffrau");
  assert.equal(erster("Bürokauffrau"), "10001");
  assert.equal(erster("köchin"), "10002");
  assert.equal(erster("Lehrerin"), "10003");
  assert.equal(erster("KFZ Mechatronikerin"), "10004");
  assert.equal(erster("xyzxyz"), undefined);
});

test("Alter der Daten", () => {
  const heute = new Date(2026, 11, 24);
  assert.equal(alterMonate("2026-03", heute), 9);
  const q = { rolle: "Hauptdaten", stand: "2025-05", maxAlterMonate: 24 };
  assert.equal(zuAlt(q, heute), false);
  assert.equal(zuAlt(q, new Date(2027, 5, 1)), true);
  assert.equal(ueberfaellig({ pruefenBis: "2026-12-23" }, new Date(Date.UTC(2026, 11, 24))), true);
});
