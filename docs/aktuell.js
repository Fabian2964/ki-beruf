// Alter der Daten prüfen. Jede Quelle nennt in werte.json Stand (JJJJ-MM) und höchstes Alter in Monaten.
export function alterMonate(stand, heute = new Date()) {
  const [j, m] = stand.split("-").map(Number);
  return (heute.getFullYear() - j) * 12 + heute.getMonth() + 1 - m;
}
export const zuAlt = (quelle, heute) => quelle.rolle === "Hauptdaten" && alterMonate(quelle.stand, heute) > quelle.maxAlterMonate;
export const ueberfaellig = (eintrag, heute = new Date()) => eintrag.pruefenBis < heute.toISOString().slice(0, 10);
export const standText = stand => {
  const [j, m] = stand.split("-").map(Number);
  return m ? new Date(j, m - 1).toLocaleDateString("de-DE", { month: "long", year: "numeric" }) : String(j);
};
