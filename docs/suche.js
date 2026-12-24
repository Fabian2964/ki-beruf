// Suche in den Berufsbenennungen der Bundesagentur für Arbeit.
/** Kleinbuchstaben, Umlaute aufgelöst; "Kaufmann/-frau" wird auch als "kauffrau" gefunden. */
export function norm(text) {
  return (
    text
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/é|è/g, "e")
      .replace(/(\w*)mann\/-?\w*frau/g, "$1mann $1frau")
      // "Sozialpädagoge/-pädagogin": gemeinsamen Anfang ergänzen
      .replace(/(\w+)\/-(\w{4,})/g, (alles, a, b) => {
        const i = a.lastIndexOf(b.slice(0, 3));
        return i > 0 ? `${a} ${a.slice(0, i)}${b}` : alles;
      })
      .replace(/(\w*)arzt\/-?aerztin/g, "$1arzt $1aerztin")
      .replace(/schwester\/-pfleger/g, "schwester $&")
      .replace(/[/*:](in|r|n|innen)\b/g, "$1")
      .replace(/call-center/g, "callcenter")
      .replace(/[^a-z0-9§+#]+/g, " ")
      .trim()
  );
}

export function index(titel, beschaeftigte = () => 0) {
  const liste = [];
  for (const [kldb, namen] of Object.entries(titel))
    for (const name of namen) liste.push({ name, kldb, n: norm(name), g: beschaeftigte(kldb) || 0 });
  return liste;
}

function punkte(n, worte) {
  let p = 0;
  for (const w of worte) {
    if (n.startsWith(w)) p += 0;
    else if (n.includes(" " + w)) p += 1;
    else if (n.includes(w)) p += 3;
    else return Infinity;
  }
  // ganzes Wort oder nur die weibliche Form davon
  const erstes = n.split(" ")[0];
  if (erstes === worte[0] || erstes === worte[0] + "in" || erstes === worte[0] + "r") p -= 0.9;
  return p;
}

/** Benennungen ohne Zusatz wie "- Fechten" oder "(Banken)" stehen vor den speziellen. */
const kurz = e => -(e.name.match(/ - | \(/g)?.length ?? 0);

export function suche(liste, eingabe, anzahl = 8) {
  const n = norm(eingabe);
  if (n.length < 2) return [];
  const finde = worte =>
    liste
      .map(e => ({ e, p: punkte(e.n, worte) }))
      .filter(t => t.p < Infinity)
      .sort(
        (a, b) =>
          a.p - b.p || kurz(b.e) - kurz(a.e) || b.e.g - a.e.g || a.e.n.length - b.e.n.length || a.e.n.localeCompare(b.e.n),
      )
      .slice(0, anzahl)
      .map(t => t.e);
  const worte = n.split(" ").filter(w => !["im", "in", "fuer", "der", "die", "und", "als"].includes(w));
  if (!worte.length) return [];
  let treffer = finde(worte);
  // Nichts gefunden: Endungen kürzen, dann nur das längste Wort, dann dessen Anfang.
  if (!treffer.length) treffer = finde(worte.map(w => w.replace(/(innen|in|er|e|r|n)$/, "")).filter(w => w.length > 2));
  if (!treffer.length) {
    const lang = [...worte].sort((a, b) => b.length - a.length)[0];
    treffer = finde([lang]);
    for (let k = lang.length - 1; !treffer.length && k >= 5; k--) treffer = finde([lang.slice(0, k)]);
  }
  return treffer;
}
