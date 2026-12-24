import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const REGELN = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const BUERO = "/#71402~" + encodeURIComponent("Bürokaufmann/-frau");

test.beforeEach(({ page }) => {
  page.on("pageerror", e => {
    throw e;
  });
});

for (const farbe of ["light", "dark"])
  test(`barrierefrei (${farbe})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: farbe });
    await page.goto("/");
    await expect(page.locator("#verteilung li")).toHaveCount(5);
    expect((await new AxeBuilder({ page }).withTags(REGELN).analyze()).violations).toEqual([]);
    await page.goto(BUERO);
    await expect(page.locator("#titel")).toHaveText("Bürokaufmann/-frau");
    for (const d of await page.locator("details").all()) await d.evaluate(e => (e.open = true));
    await page.locator("#aufgaben input").first().uncheck();
    expect((await new AxeBuilder({ page }).withTags(REGELN).analyze()).violations).toEqual([]);
  });

test("mit der Tastatur suchen, auswählen und Aufgaben anpassen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#beispiele a")).toHaveCount(6);
  const feld = page.getByRole("combobox", { name: "Ihr Beruf" });
  await feld.focus();
  await page.keyboard.type("softwareentwicklerin");
  await expect(page.getByRole("option").first()).toContainText("Softwareentwickler/in");
  await page.keyboard.press("ArrowDown");
  await expect(feld).toHaveAttribute("aria-activedescendant", "treffer-0");
  await page.keyboard.press("Enter");
  await expect(page.locator("#titel")).toBeFocused();
  await expect(page.locator("#zahl")).toHaveText("6 von 8");
  await expect(page.locator("#urteil")).toHaveText("Stark betroffen");

  await page.locator("#aufgaben input").first().focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#zahl")).toHaveText("5 von 7");
  await expect(page.locator("#erklaerung")).toContainText("Ihrer Aufgaben");
  await page.getByRole("button", { name: "Alle Aufgaben wieder auswählen" }).press("Enter");
  await expect(page.locator("#zahl")).toHaveText("6 von 8");
});

test("Beispiel, verwandter Beruf und Zurück", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Bürokaufmann/-frau" }).click();
  await expect(page.locator("#zahl")).toHaveText("7 von 8");
  await page.locator("#alternativliste a").first().click();
  await expect(page.locator("#titel")).not.toHaveText("Bürokaufmann/-frau");
  await page.goBack();
  await expect(page.locator("#titel")).toHaveText("Bürokaufmann/-frau");
});

test("Länderkarte zeigt den eigenen Beruf und die Betroffenheit", async ({ page }) => {
  await page.goto("/#43414");
  await page.getByLabel("Bundesland").selectOption({ label: "Berlin" });
  await expect(page.locator("#landsatz")).toContainText("höchste Wert aller Länder");
  await page.getByRole("radio", { name: "KI-Betroffenheit" }).check();
  await expect(page.locator("#landsatz")).toContainText(/Berlin: \d+,\d % \(Deutschland/);
});

test("fremder Text aus der Adresse erscheint nicht", async ({ page }) => {
  await page.goto("/#43414~" + encodeURIComponent("Gefälschter Titel"));
  await expect(page.locator("#titel")).toHaveText("Softwareentwicklung");
  await page.goto("/#99999~x");
  await expect(page.locator("#ergebnis")).toBeHidden();
});

test("unbekannter Beruf wird erklärt", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#beispiele a")).toHaveCount(6);
  await page.getByRole("combobox", { name: "Ihr Beruf" }).fill("qqqqqq");
  await expect(page.locator("#suche-status")).toContainText("Nichts gefunden");
  await page.getByRole("combobox", { name: "Ihr Beruf" }).fill("Tätowierer");
  await page.keyboard.press("Enter");
  await expect(page.locator("#suche-status")).toContainText("keinen Wert");
});

test("passt auf 320 Pixel und meldet im iframe nur die Höhe", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(BUERO);
  await expect(page.locator("#zahl")).toHaveText("7 von 8");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const meldung = await page.evaluate(
    () =>
      new Promise(ok => {
        addEventListener("message", e => ok(e.data), { once: true });
        document.body.append(Object.assign(document.createElement("iframe"), { src: "index.html" }));
      }),
  );
  expect(Object.keys(meldung)).toEqual(["typ", "hoehe"]);
});

test("warnt selbst, wenn die Daten zu alt sind", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2029-01-01"));
  await page.goto("/");
  await expect(page.locator("#warnung")).toContainText("älter als vorgesehen");
});
