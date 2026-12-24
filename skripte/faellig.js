// Meldet Quellen, deren Prüftermin vorbei ist oder die zu alt sind. Beendet sich dann mit Fehler,
// damit GitHub eine Nachricht schickt.
import { readFileSync } from "node:fs";
import { alterMonate, ueberfaellig, zuAlt } from "../docs/aktuell.js";

const lies = name => JSON.parse(readFileSync(new URL(`../docs/${name}`, import.meta.url), "utf8"));
const werte = lies("werte.json");
const { stand } = lies("daten/deutschland.json");
werte.quellen["ba-berufe"].stand = `${stand.slice(0, 4)}-${stand.slice(4)}`;

const meldungen = Object.values(werte.quellen)
  .filter(q => zuAlt(q))
  .map(q => `Zu alt (${alterMonate(q.stand)} Monate, höchstens ${q.maxAlterMonate}): ${q.titel}`);
if (ueberfaellig(werte)) meldungen.push(`Prüftermin ${werte.pruefenBis} ist vorbei: siehe docs/werte-aktualisieren.md`);

if (meldungen.length) {
  console.error(meldungen.join("\n"));
  process.exit(1);
}
console.log("Alles aktuell.");
