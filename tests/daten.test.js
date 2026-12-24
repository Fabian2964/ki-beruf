// Prüft die veröffentlichten Daten und Belege.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { index, suche } from "../docs/suche.js";
import { zaehle } from "../docs/rechnen.js";
import { zuAlt } from "../docs/aktuell.js";

const text = name => readFileSync(new URL(`../docs/${name}`, import.meta.url), "utf8");
const lies = name => JSON.parse(text(name));
const D = lies("daten/deutschland.json"),
  { berufe, isco, stichtage } = lies("daten/berufe.json");
const titel = lies("daten/titel.json"),
  werte = lies("werte.json");

test("Jede Studie nennt eine Quelle, jede Quelle ist vollständig und wird genutzt", () => {
  for (const s of werte.studien) assert.ok(werte.quellen[s.quelle], s.titel);
  const daten = ["ilo-2025", "ba-berufe", "ba-umsteiger", "bkg"]; // Datengrundlage der Seite
  const genutzt = new Set([...daten, ...werte.studien.map(s => s.quelle)]);
  for (const [id, q] of Object.entries(werte.quellen)) {
    assert.ok(genutzt.has(id), `ungenutzte Quelle ${id}`);
    assert.match(q.url, /^https:\/\//);
    for (const feld of ["titel", "zweck", "rolle", "stand", "abruf", "rhythmus"]) assert.ok(q[feld], `${id}: ${feld} fehlt`);
    if (q.rolle === "Hauptdaten") assert.ok(q.maxAlterMonate <= 24, id);
  }
});

test("Hauptdaten sind nicht zu alt", () => {
  const ba = { ...werte.quellen["ba-berufe"], stand: `${D.stand.slice(0, 4)}-${D.stand.slice(4)}` };
  for (const q of [ba, werte.quellen["ilo-2025"]]) assert.equal(zuAlt(q), false, `${q.titel} ist zu alt`);
});

test("Stichtage: gleicher Monat, beginnend vor ChatGPT (30.11.2022)", () => {
  assert.deepEqual(stichtage, D.stichtage);
  assert.ok(stichtage[0] < "202211");
  assert.equal(new Set(stichtage.map(s => s.slice(4))).size, 1);
});

test("Summen stimmen", () => {
  const n = D.stufen.reduce((a, b) => a + b, 0);
  assert.equal(n, D.zugeordnet);
  assert.ok(n / D.gesamt.at(-1) > 0.97);
  const laender = Object.values(D.laender).reduce((a, l) => a + l.gesamt, 0);
  assert.ok(Math.abs(laender / D.gesamt.at(-1) - 1) < 0.001);
});

test("Jeder Verweis führt zu einem vorhandenen Beruf mit Aufgaben", () => {
  for (const [k, b] of Object.entries(berufe)) {
    for (const g of b.g) assert.ok(isco[g]?.a.length && isco[g].n, `${k} ${g}`);
    for (const v of b.v ?? []) assert.ok(isco[berufe[v].g[0]].s < isco[b.g[0]].s, `${k} ${v}`);
    assert.equal(b.l.length, 16);
    assert.equal(b.b.length, stichtage.length);
  }
});

test("Index stimmt mit der Veröffentlichung der ILO überein", () => {
  // Tabelle in https://webapps.ilo.org/static/english/intserv/working-papers/wp140/index.html
  const erwartet = { 4132: [0.7, 4], 4131: [0.65, 4], 3311: [0.63, 4], 2512: [0.53, 3], 4222: [0.58, 3], 9112: [0.12, 0] };
  for (const [k, [w, s]] of Object.entries(erwartet)) assert.deepEqual([isco[k].w, isco[k].s], [w, s], k);
  // Der Mittelwert der Aufgaben muss zum veröffentlichten Wert des Berufs passen (7126 weicht schon im Original ab).
  for (const [k, i] of Object.entries(isco)) {
    if (k === "7126") continue;
    const m = i.a.reduce((a, [w]) => a + w, 0) / i.a.length;
    assert.ok(Math.abs(m - i.w) < 0.02, `${k}: ${m} statt ${i.w}`);
  }
  // Laut Studie im Mittel aller 427 Berufe 0,29
  const zeilen = readFileSync(new URL("../daten/quelle/ilo-berufe.csv", import.meta.url), "utf8")
    .trim()
    .split("\n")
    .slice(1);
  const mittel = zeilen.map(z => Number(z.split(",").at(-2)));
  assert.equal(mittel.length, 427);
  assert.ok(Math.abs(mittel.reduce((a, w) => a + w, 0) / 427 - 0.29) < 0.01);
});

test("Häufig gesuchte Berufe werden gefunden", () => {
  const liste = index(titel, k => berufe[k].e);
  const erwartet = {
    Krankenschwester: "81302",
    Pflegefachkraft: "81302",
    Altenpflegerin: "82102",
    "Lkw-Fahrer": "52122",
    Polizistin: "53212",
    Lehrerin: "84124",
    Grundschullehrerin: "84114",
    Sekretärin: "71402",
    Bürokauffrau: "71402",
    Projektmanagerin: "71393",
    Softwareentwickler: "43414",
    Programmierer: "43414",
    Webentwicklerin: "43153",
    MFA: "81102",
    PTA: "81822",
    Anwältin: "73134",
    Ärztin: "81404",
    Köchin: "29302",
    Verkäuferin: "62102",
    Steuerfachangestellte: "72302",
    Erzieherin: "83113",
    Sozialpädagogin: "83124",
    Verwaltungsfachangestellter: "73202",
    Gärtnerin: "12102",
    Übersetzerin: "71424",
    Friseur: "82312",
    Zahnärztin: "81474",
  };
  for (const [q, k] of Object.entries(erwartet)) assert.equal(suche(liste, q)[0]?.kldb, k, q);
});

test("Beispiele der Startseite führen zu Ergebnissen", () => {
  const block = /const BEISPIELE = \[([\s\S]*?)\];/.exec(text("app.js"))[1];
  const paare = [...block.matchAll(/\["([^"]+)", "(\d{5})"/g)];
  assert.equal(paare.length, 6);
  for (const [, name, k] of paare) {
    assert.ok(titel[k].includes(name), name);
    assert.ok(zaehle(isco[berufe[k].g[0]].a).alle > 0);
  }
});

test("Seite verbindet sich nirgendwohin", () => {
  assert.match(text("index.html"), /default-src 'self'/);
  for (const f of ["app.js", "rechnen.js", "suche.js", "aktuell.js"])
    assert.doesNotMatch(text(f), /localStorage|cookie|sendBeacon|https?:\/\/(?!www\.w3\.org)/);
});
