import {
  KENNUNGEN,
  LAENDER,
  NIVEAUS,
  STUFEN,
  art,
  erklaerung,
  klasse,
  klassen,
  mitVorzeichen,
  monat,
  prozent,
  rangsatz,
  rund,
  veraenderung,
  zaehle,
  zahl,
} from "./rechnen.js";
import { index, suche } from "./suche.js";
import { standText, ueberfaellig, zuAlt } from "./aktuell.js";

const $ = id => document.getElementById(id);
const SVG = "http://www.w3.org/2000/svg";
const BEISPIELE = [
  ["Bürokaufmann/-frau", "71402"],
  ["Pflegefachkraft", "81302"],
  ["Softwareentwickler/in", "43414"],
  ["Verkäufer/in", "62102"],
  ["Kfz-Mechatroniker/in", "25212"],
  ["Erzieher/in", "83113"],
];

function el(name, eigenschaften = {}, ...kinder) {
  const e = document.createElement(name);
  for (const [k, v] of Object.entries(eigenschaften)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  e.append(...kinder.filter(k => k != null));
  return e;
}
function svg(name, eigenschaften = {}, ...kinder) {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(eigenschaften)) e.setAttribute(k, v);
  e.append(...kinder);
  return e;
}

let D, B, I, T, K, W; // Deutschland, Berufe, internationale Berufe, Titel, Karte, Werte
let liste = [],
  beruf = null,
  isco = null,
  abgewaehlt = new Set(),
  land = "";

async function lade() {
  const hole = async pfad => {
    const a = await fetch(pfad);
    if (!a.ok) throw new Error(`${pfad}: ${a.status}`);
    return a.json();
  };
  let berufe;
  [D, berufe, T, K, W] = await Promise.all(
    ["daten/deutschland.json", "daten/berufe.json", "daten/titel.json", "daten/karte.json", "werte.json"].map(hole),
  );
  B = berufe.berufe;
  I = berufe.isco;
  W.quellen["ba-berufe"].stand = `${D.stand.slice(0, 4)}-${D.stand.slice(4)}`;
  W.quellen["ba-berufe"].abruf = D.abruf;
  liste = index(T, k => B[k].e);
}

// ---------- Suche ----------
let treffer = [],
  aktiv = -1;

function schliesse() {
  $("treffer").hidden = true;
  $("beruf").setAttribute("aria-expanded", "false");
  $("beruf").removeAttribute("aria-activedescendant");
  aktiv = -1;
}
function markiere(i) {
  aktiv = i;
  [...$("treffer").children].forEach((li, j) => li.setAttribute("aria-selected", String(j === i)));
  $("beruf").setAttribute("aria-activedescendant", `treffer-${i}`);
  $("treffer").children[i].scrollIntoView({ block: "nearest" });
}
const gruppenname = k => `${B[k].n}, ${NIVEAUS[k[4]]}`;

function zeigeTreffer() {
  const text = $("beruf").value;
  treffer = suche(liste, text);
  $("treffer").replaceChildren(
    ...treffer.map((t, i) => {
      const li = el(
        "li",
        { id: `treffer-${i}`, role: "option", "aria-selected": "false" },
        el("span", {}, t.name),
        el("small", {}, gruppenname(t.kldb)),
      );
      li.addEventListener("pointerdown", e => e.preventDefault()); // Eingabefeld behält den Fokus
      li.addEventListener("click", () => uebernimm(t));
      return li;
    }),
  );
  aktiv = -1;
  $("beruf").removeAttribute("aria-activedescendant");
  $("treffer").hidden = !treffer.length;
  $("beruf").setAttribute("aria-expanded", String(!!treffer.length));
  $("suche-status").textContent =
    text.trim().length < 2
      ? ""
      : treffer.length
        ? treffer.length === 1
          ? "1 Vorschlag"
          : `${treffer.length} Vorschläge`
        : "Nichts gefunden. Versuchen Sie eine allgemeinere Bezeichnung.";
}
function uebernimm(t) {
  if (!B[t.kldb].g.length) {
    schliesse();
    $("suche-status").textContent = `Für „${t.name}“ enthält der KI-Index keinen Wert. Versuchen Sie eine verwandte Bezeichnung.`;
    return;
  }
  location.hash = adresse(t.kldb, t.name);
}
const adresse = (kldb, name) => `#${kldb}~${encodeURIComponent(name)}`;

function ausAdresse() {
  const m = /^#(\d{5})(?:~(.*))?$/.exec(location.hash);
  if (!m || !B[m[1]]?.g.length) {
    beruf = null;
    $("ergebnis").hidden = true;
    $("kartenwahl").hidden = true;
    zeigeLand();
    return;
  }
  let name = "";
  try {
    name = decodeURIComponent(m[2] ?? "");
  } catch {
    /* unlesbare Adresse: Name der Berufsgattung */
  }
  // Nur Namen aus dem Verzeichnis anzeigen, keinen beliebigen Text aus der Adresse
  const bekannt = (T[m[1]] ?? []).includes(name);
  beruf = { kldb: m[1], name: bekannt ? name : B[m[1]].n };
  isco = B[m[1]].g[0];
  abgewaehlt = new Set();
  $("beruf").value = beruf.name;
  $("suche-status").textContent = "";
  schliesse();
  zeigeBeruf();
}

// ---------- Ergebnis ----------
function zeigeBeruf() {
  const b = B[beruf.kldb];
  $("ergebnis").hidden = false;
  $("titel").textContent = beruf.name;
  $("gruppe").textContent = `Berufsgattung: ${gruppenname(beruf.kldb)}`;
  $("wahl").hidden = b.g.length < 2;
  $("vergleichsberuf").replaceChildren(...b.g.map(k => el("option", { value: k }, I[k].n)));
  $("vergleichsberuf").value = isco;
  $("kartenwahl").hidden = false;
  document.querySelector("[name=kartenart][value=beruf]").checked = true;
  document.title = `${beruf.name}: KI-Job-Check`;
  zeigeIndex();
  zeigeTrend();
  zeigeLand();
  $("titel").focus({ preventScroll: true });
  $("ergebnis").scrollIntoView({ block: "start" });
}

function zeigeIndex() {
  const i = I[isco];
  zeigeZahl();
  $("stufen").replaceChildren(
    ...STUFEN.map((s, k) =>
      el(
        "li",
        { className: `s${k}${k === i.s ? " hier" : ""}` },
        el("span", { className: "nurvorlesen" }, k === i.s ? `${s} (dieser Beruf)` : s),
      ),
    ),
  );
  $("urteil").textContent = STUFEN[i.s];
  $("rang").textContent = rangsatz(i.w, D.rang) + ".";
  $("grundlage").textContent =
    `Grundlage: Aufgaben des internationalen Berufs „${i.n}“ (ISCO ${isco}). Die Beschreibung gilt weltweit und passt nicht immer genau.`;

  const gruppen = [
    ["viel", "KI kann viel übernehmen"],
    ["etwas", "KI kann unterstützen"],
    ["kaum", "Bleibt vor allem bei Ihnen"],
  ];
  $("aufgaben").replaceChildren(
    ...gruppen.flatMap(([a, titel]) => {
      const auswahl = i.a.map((x, n) => [x, n]).filter(([x]) => art(x[0]) === a);
      if (!auswahl.length) return [];
      return [
        el(
          "fieldset",
          { className: `aufgaben ${a}` },
          el("legend", {}, titel),
          ...auswahl.map(([x, n]) => {
            const kasten = el("input", { type: "checkbox", checked: !abgewaehlt.has(n) });
            kasten.addEventListener("change", () => {
              kasten.checked ? abgewaehlt.delete(n) : abgewaehlt.add(n);
              zeigeZahl();
              zeigeTipps();
            });
            return el("label", {}, kasten, el("span", {}, x[1]));
          }),
        ),
      ];
    }),
  );
  zeigeTipps();
  zeigeAlternativen();
}

function zeigeZahl() {
  const z = zaehle(I[isco].a, n => !abgewaehlt.has(n));
  $("zahl").textContent = z.alle ? `${z.viel} von ${z.alle}` : "–";
  $("erklaerung").textContent = erklaerung(z, abgewaehlt.size > 0);
  $("alle").hidden = !abgewaehlt.size;
}

function zeigeTipps() {
  const a = I[isco].a.filter((_, n) => !abgewaehlt.has(n));
  const oben = a[0],
    unten = a.at(-1);
  const tipps = [];
  if (oben && art(oben[0]) !== "kaum")
    tipps.push([
      "Ausprobieren",
      `Testen Sie KI zuerst hier: „${oben[1]}“. Prüfen Sie das Ergebnis selbst und geben Sie keine vertraulichen Daten ein.`,
    ]);
  else
    tipps.push([
      "Gelassen bleiben",
      "Generative KI nimmt Ihnen heute kaum Aufgaben ab. Nützlich kann sie bei Schriftlichem und beim Planen sein.",
    ]);
  if (unten && art(unten[0]) === "kaum")
    tipps.push(["Stärken", `„${unten[1]}“ bleibt vor allem Ihre Sache. Hier lohnt es sich besonders, Erfahrung auszubauen.`]);
  else
    tipps.push([
      "Stärken",
      "KI kann bei fast allen Aufgaben helfen. Gefragt bleibt, wer Ergebnisse prüft, Sonderfälle löst und mit Menschen spricht.",
    ]);
  tipps.push(["Nachfragen", "Klären Sie im Betrieb, welche KI-Werkzeuge erlaubt sind und welche Schulung es gibt."]);
  $("tipps").replaceChildren(...tipps.map(([t, s]) => el("li", {}, el("strong", {}, t), el("span", {}, s))));
}

function zeigeAlternativen() {
  const b = B[beruf.kldb],
    stufe = I[B[beruf.kldb].g[0]].s;
  $("alternativen").hidden = stufe < 2;
  const v = b.v ?? [];
  $("alternativliste").replaceChildren(
    ...v.map(k => {
      const x = B[k],
        i = I[x.g[0]],
        p = veraenderung(x.b);
      return el(
        "li",
        {},
        el("a", { href: `#${k}` }, x.n),
        el(
          "span",
          { className: "leise" },
          `${NIVEAUS[k[4]]} · ${STUFEN[i.s].toLowerCase()} · ${rund(x.e)} Beschäftigte${p == null ? "" : ` · Entwicklung ${mitVorzeichen(p)}`}`,
        ),
      );
    }),
  );
  $("alternativliste").hidden = !v.length;
  $("alternativen-hinweis").textContent = v.length
    ? `Fachlich verwandt laut amtlicher Systematik. Oft ist eine Weiterbildung nötig. Entwicklung seit ${monat(D.stichtage[0])}.`
    : "In derselben Berufsfamilie finden wir keinen größeren Beruf, der weniger betroffen ist. Umso mehr zählt, KI im eigenen Beruf früh zu nutzen.";
}

function zeigeTrend() {
  const b = B[beruf.kldb],
    p = veraenderung(b.b),
    alle = veraenderung(D.gesamt),
    seit = monat(D.stichtage[0]);
  const gibt = p != null;
  $("trend").hidden = !gibt;
  $("trend-tabelle").parentElement.hidden = !gibt;
  $("trend-satz").replaceChildren(
    ...(gibt
      ? [
          el("strong", { className: "mittel" }, mitVorzeichen(p)),
          ` seit ${seit}, dem letzten ${seit.split(" ")[0]} vor ChatGPT. Alle Berufe zusammen: ${mitVorzeichen(alle)}.`,
        ]
      : ["Für diesen Beruf veröffentlicht die Bundesagentur keine durchgehenden Zahlen."]),
  );
  $("trend-hinweis").textContent =
    `${b.b.at(-1) ? `${rund(b.b.at(-1))} Beschäftigte im ${monat(D.stand)}` : `Stand ${monat(D.stand)}`}: ${b.z ?? `${B[beruf.kldb].n}, alle Anforderungsniveaus`}. Ohne Beamte und Selbstständige. Warum sich die Zahl ändert, sagt sie nicht.`;
  if (!gibt) return;

  const eigene = b.b.map(x => x && (x / b.b[0]) * 100),
    gesamt = D.gesamt.map(x => (x / D.gesamt[0]) * 100);
  const werte = [...eigene, ...gesamt].filter(Boolean);
  const u = Math.min(95, Math.floor(Math.min(...werte) / 5) * 5),
    o = Math.max(105, Math.ceil(Math.max(...werte) / 5) * 5);
  const w = 360,
    h = 170,
    l = 34,
    r = 12,
    ob = 10,
    un = 24;
  const x = i => l + (i * (w - l - r)) / (gesamt.length - 1),
    y = v => ob + ((o - v) * (h - ob - un)) / (o - u);
  const linie = (reihe, k) => {
    const punkte = reihe.map((v, i) => v && `${x(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean);
    return [
      svg("polyline", { points: punkte.join(" "), class: k }),
      ...reihe.flatMap((v, i) =>
        v ? [svg("circle", { cx: x(i), cy: y(v), r: i === reihe.length - 1 ? 5 : 3.5, class: k })] : [],
      ),
    ];
  };
  const schritt = o - u > 60 ? 50 : o - u > 25 ? 10 * Math.ceil((o - u) / 40) : 5;
  const gitter = [];
  for (let v = 100 - Math.floor((100 - u) / schritt) * schritt; v <= o; v += schritt)
    gitter.push(
      svg("line", { x1: l, x2: w - r, y1: y(v), y2: y(v), class: v === 100 ? "basis" : "gitter" }),
      svg("text", { x: l - 6, y: y(v) + 4, class: "achse rechts" }, String(v)),
    );
  const jahre = D.stichtage.map((s, i) =>
    svg("text", { x: x(i), y: h - 6, class: `achse ${i === D.stichtage.length - 1 ? "rechts" : "mitte"}` }, s.slice(0, 4)),
  );
  const flaechen = D.stichtage.map((s, i) => {
    const f = svg(
      "rect",
      { x: x(i) - 30, y: 0, width: 60, height: h, class: "flaeche" },
      svg("title", {}, `${monat(s)}: ${b.b[i] ? zahl(b.b[i]) : "keine Angabe"} Beschäftigte`),
    );
    return f;
  });
  $("trend").replaceChildren(
    svg(
      "svg",
      {
        viewBox: `0 0 ${w} ${h}`,
        role: "img",
        "aria-label": `Verlauf ab ${seit}, Startwert 100: dieser Beruf ${Math.round(eigene.at(-1) ?? 0)}, alle Berufe ${Math.round(gesamt.at(-1))}`,
      },
      ...gitter,
      ...jahre,
      ...linie(gesamt, "alle"),
      ...linie(eigene, "eigene"),
      ...flaechen,
    ),
    el(
      "figcaption",
      {},
      el("span", { className: "marke eigene" }, "Dieser Beruf"),
      el("span", { className: "marke alle" }, "Alle Berufe"),
      ` ${seit} = 100`,
    ),
  );
  $("trend-tabelle").replaceChildren(
    el(
      "table",
      {},
      el("thead", {}, el("tr", {}, ...["Stichtag", "Dieser Beruf", "Alle Berufe"].map(t => el("th", { scope: "col" }, t)))),
      el(
        "tbody",
        {},
        ...D.stichtage.map((s, i) =>
          el(
            "tr",
            {},
            el("th", { scope: "row" }, monat(s)),
            el("td", {}, b.b[i] ? zahl(b.b[i]) : "–"),
            el("td", {}, zahl(D.gesamt[i])),
          ),
        ),
      ),
    ),
  );
}

// ---------- Länder ----------
const starkAnteil = s => ((s[3] + s[4]) / s.reduce((a, b) => a + b, 0)) * 100;

function zeigeLand() {
  const eigene = beruf && document.querySelector("[name=kartenart]:checked").value === "beruf";
  const b = beruf && B[beruf.kldb];
  const werte = eigene
    ? b.l.map((n, i) => (n == null ? null : (n / D.laender[KENNUNGEN[i]].gesamt) * 1000))
    : KENNUNGEN.map(k => starkAnteil(D.laender[k].stufen));
  const grenzen = klassen(werte);
  const text = w =>
    w == null ? "keine Angabe" : eigene ? w.toLocaleString("de-DE", { maximumFractionDigits: w < 10 ? 1 : 0 }) : prozent(w, 1);

  $("karten-erklaerung").textContent = eigene
    ? "Beschäftigte in diesem Beruf je 1.000 Beschäftigte im Land."
    : "Anteil der Beschäftigten in Berufen, die stark oder sehr stark von KI betroffen sind.";
  $("landkarte").setAttribute("viewBox", `-4 -4 ${K.breite + 8} ${K.hoehe + 8}`);
  $("landkarte").replaceChildren(
    ...KENNUNGEN.map((k, i) => {
      const p = svg(
        "path",
        { d: K.laender[k], "data-id": k, class: werte[i] == null ? "leer" : `s${klasse(werte[i], grenzen)}` },
        svg("title", {}, `${LAENDER[k]}: ${text(werte[i])}`),
      );
      p.addEventListener("click", () => {
        land = k;
        $("land").value = k;
        zeigeLand();
      });
      return p;
    }),
    ...(land ? [svg("path", { d: K.laender[land], class: "umriss" })] : []),
  );
  const von = [Math.min(...werte.filter(w => w != null)), ...grenzen];
  $("legende").replaceChildren(...von.map((g, i) => el("li", { className: `s${i}` }, `ab ${text(g)}`)));

  if (!land) {
    $("landsatz").textContent = "Wählen Sie ein Land aus oder tippen Sie auf die Karte.";
    return;
  }
  const i = KENNUNGEN.indexOf(land),
    rangplatz = werte.filter(w => w > werte[i]).length + 1;
  const platz =
    werte[i] == null
      ? ""
      : rangplatz === 1
        ? "Das ist der höchste Wert aller Länder."
        : rangplatz === 16
          ? "Das ist der niedrigste Wert aller Länder."
          : `Platz ${rangplatz} von 16.`;
  if (eigene) {
    const de = (b.b.at(-1) / D.gesamt.at(-1)) * 1000;
    $("landsatz").textContent =
      werte[i] == null
        ? `${LAENDER[land]}: Für diesen Beruf gibt es hier keine Angabe.`
        : `${LAENDER[land]}: ${rund(b.l[i])} Beschäftigte, ${text(werte[i])} von 1.000 (Deutschland: ${text(de)}). ${platz}`;
  } else
    $("landsatz").textContent =
      `${LAENDER[land]}: ${text(werte[i])} (Deutschland: ${prozent(starkAnteil(D.stufen), 1)}). ${platz}`;
}

// ---------- Überblick, Studien, Quellen ----------
function zeigeUeberblick() {
  const summe = D.stufen.reduce((a, b) => a + b, 0),
    stark = starkAnteil(D.stufen);
  $("deutschland-satz").textContent =
    `${(D.stufen[3] + D.stufen[4]).toLocaleString("de-DE", { notation: "compact", maximumFractionDigits: 1 })} Beschäftigte arbeiten in Berufen, die stark oder sehr stark von KI betroffen sind. Das sind ${Math.round(stark)} von 100.`;
  $("verteilung").replaceChildren(
    ...STUFEN.map((s, i) => {
      const p = (D.stufen[i] / summe) * 100,
        balken = el("span", { className: `s${i}` });
      balken.style.width = `${p}%`;
      return el(
        "li",
        {},
        el(
          "div",
          {},
          el("span", { className: "name" }, s),
          el("strong", {}, prozent(p)),
          el("span", { className: "spur" }, balken),
        ),
      );
    }).reverse(),
  );
  $("deutschland-trend").textContent =
    `Seit ${monat(D.stichtage[0])} wuchs die Beschäftigung in stark betroffenen Berufen um ${prozent(veraenderung(D.trend.stark))}, in den übrigen um ${prozent(veraenderung(D.trend.uebrige))}. Stand ${monat(D.stand)}.`;

  $("studien").replaceChildren(
    ...W.studien.map(s => {
      const q = W.quellen[s.quelle];
      return el(
        "li",
        {},
        el("strong", {}, s.titel),
        el("span", {}, s.text),
        el(
          "a",
          { href: q.url, className: "quelle" },
          `${q.titel.split(":")[0]}, ${q.stand.length > 4 ? standText(q.stand) : `Daten von ${q.stand}`}`,
        ),
      );
    }),
  );
  $("quellen").replaceChildren(
    ...Object.values(W.quellen).map(q =>
      el(
        "li",
        {},
        el("a", { href: q.url }, q.titel),
        `. ${q.zweck}. Stand ${standText(q.stand)}, abgerufen ${new Date(q.abruf).toLocaleDateString("de-DE")}.`,
      ),
    ),
  );

  const alt = Object.values(W.quellen).some(q => zuAlt(q)),
    pruefen = ueberfaellig(W);
  $("warnung").hidden = !alt && !pruefen;
  $("warnung").textContent = alt
    ? "Diese Daten sind älter als vorgesehen. Bitte nutzen Sie das Ergebnis nur als Anhaltspunkt."
    : "Die Studien auf dieser Seite werden gerade auf Aktualität geprüft.";
}

try {
  await lade();
  $("beispiele").append(...BEISPIELE.map(([name, kldb]) => el("a", { href: adresse(kldb, name) }, name)));
  $("land").append(
    el("option", { value: "" }, "Bitte wählen"),
    ...KENNUNGEN.map(k => [k, LAENDER[k]])
      .sort((a, b) => a[1].localeCompare(b[1], "de"))
      .map(([k, n]) => el("option", { value: k }, n)),
  );
  zeigeUeberblick();
  ausAdresse();

  addEventListener("hashchange", ausAdresse);
  $("form").addEventListener("submit", e => e.preventDefault());
  $("beruf").addEventListener("input", zeigeTreffer);
  $("beruf").addEventListener("focus", () => $("beruf").select());
  $("beruf").addEventListener("blur", schliesse);
  $("beruf").addEventListener("keydown", e => {
    if (e.key === "Escape") return schliesse();
    if (e.key === "Enter") {
      e.preventDefault();
      if (!$("treffer").hidden && treffer.length) uebernimm(treffer[Math.max(aktiv, 0)]);
      return;
    }
    if (!["ArrowDown", "ArrowUp"].includes(e.key) || $("treffer").hidden) return;
    e.preventDefault();
    markiere((aktiv + (e.key === "ArrowDown" ? 1 : aktiv < 0 ? 0 : -1) + treffer.length) % treffer.length);
  });
  $("alle").addEventListener("click", () => {
    abgewaehlt.clear();
    zeigeIndex();
    $("aufgaben").querySelector("input").focus();
  });
  $("vergleichsberuf").addEventListener("change", () => {
    isco = $("vergleichsberuf").value;
    abgewaehlt.clear();
    zeigeIndex();
  });
  $("land").addEventListener("change", () => {
    land = $("land").value;
    zeigeLand();
  });
  $("kartenwahl").addEventListener("change", zeigeLand);
  document.documentElement.dataset.bereit = "ja";
} catch (fehler) {
  console.error(fehler);
  $("warnung").hidden = false;
  $("warnung").textContent = "Die Daten konnten nicht geladen werden. Bitte laden Sie die Seite neu.";
}

// In einem iframe meldet die Seite nur ihre Höhe.
if (parent !== window)
  new ResizeObserver(() => parent.postMessage({ typ: "ki-job-check:hoehe", hoehe: document.body.scrollHeight }, "*")).observe(
    document.body,
  );
