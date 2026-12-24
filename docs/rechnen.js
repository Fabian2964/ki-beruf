// Reine Rechen- und Textfunktionen, ohne Zugriff auf die Seite.
export const VIEL = 0.5,
  ETWAS = 0.25;
export const STUFEN = ["Kaum betroffen", "Wenig betroffen", "Teilweise betroffen", "Stark betroffen", "Sehr stark betroffen"];
export const NIVEAUS = { 1: "Helfer", 2: "Fachkraft", 3: "Spezialist", 4: "Experte" };
export const LAENDER = {
  "01": "Schleswig-Holstein",
  "02": "Hamburg",
  "03": "Niedersachsen",
  "04": "Bremen",
  "05": "Nordrhein-Westfalen",
  "06": "Hessen",
  "07": "Rheinland-Pfalz",
  "08": "Baden-Württemberg",
  "09": "Bayern",
  10: "Saarland",
  11: "Berlin",
  12: "Brandenburg",
  13: "Mecklenburg-Vorpommern",
  14: "Sachsen",
  15: "Sachsen-Anhalt",
  16: "Thüringen",
};

const zahlform = new Intl.NumberFormat("de-DE");
export const zahl = n => zahlform.format(n);

// "10" bis "16" sortiert JavaScript als Zahlen vor "01": Reihenfolge der Daten ausdrücklich herstellen.
export const KENNUNGEN = Object.keys(LAENDER).sort();

/** Ab 10.000 auf Tausend, ab 1.000 auf Hundert gerundet. */
export function rund(n) {
  const k = n >= 10000 ? 1000 : n >= 1000 ? 100 : 1;
  return zahl(Math.round(n / k) * k);
}

export const prozent = (p, stellen = 0) =>
  `${p.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen })} %`;

/** Veränderung vom ersten zum letzten Wert in Prozent, null bei Lücken. */
export function veraenderung(reihe) {
  const [a, b] = [reihe[0], reihe.at(-1)];
  if (!a || !b) return null;
  return (b / a - 1) * 100;
}
/** Mit Vorzeichen, "±0 %" bei gerundet null. */
export function mitVorzeichen(p) {
  const r = Math.round(p);
  return r === 0 ? "±0 %" : `${r > 0 ? "+" : "−"}${Math.abs(r)} %`;
}

export const art = wert => (wert >= VIEL ? "viel" : wert >= ETWAS ? "etwas" : "kaum");

/** Zählt die ausgewählten Aufgaben je Art. */
export function zaehle(aufgaben, gewaehlt = () => true) {
  const z = { viel: 0, etwas: 0, kaum: 0, alle: 0 };
  aufgaben.forEach(([wert], i) => {
    if (!gewaehlt(i)) return;
    z[art(wert)]++;
    z.alle++;
  });
  return z;
}

export function erklaerung(z, eigene) {
  if (!z.alle) return "Wählen Sie unten mindestens eine Aufgabe aus.";
  const wort = eigene ? "Ihrer" : "typischen";
  return `${wort} Aufgaben kann KI heute zu einem großen Teil übernehmen.`;
}

/** Vergleich mit allen Beschäftigten. rang: aufsteigend [Indexwert, Anteil der Beschäftigten mit kleinerem Wert]. */
export function rangsatz(wert, rang) {
  const i = rang.findIndex(r => r[0] === wert);
  if (i < 0) return "";
  const kleiner = Math.round(rang[i][1]);
  const groesser = Math.round(100 - (rang[i + 1]?.[1] ?? 100));
  return kleiner >= groesser
    ? `Stärker betroffen als ${kleiner} von 100 Beschäftigten in Deutschland`
    : `Weniger betroffen als ${groesser} von 100 Beschäftigten in Deutschland`;
}

/** Grenzen für fünf möglichst gleich große Gruppen. */
export function klassen(werte) {
  const s = werte.filter(w => w != null).sort((a, b) => a - b);
  return [1, 2, 3, 4].map(i => s[Math.min(s.length - 1, Math.floor((i * s.length) / 5))]);
}
export const klasse = (w, grenzen) => grenzen.filter(g => w >= g).length;

export const monat = s =>
  new Date(+s.slice(0, 4), +s.slice(4) - 1).toLocaleDateString("de-DE", { month: "long", year: "numeric" });
