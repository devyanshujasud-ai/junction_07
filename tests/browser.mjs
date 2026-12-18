import { chromium } from "playwright";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
const origin = process.env.BASE_URL || "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({
  viewport: { width: 1366, height: 768 },
  reducedMotion: "reduce",
});
p.setDefaultTimeout(10000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const by = (name) => p.getByRole("button", { name, exact: true });
const click = async (name) => by(name).first().click();
const expect = async (text) =>
  p.getByText(text, { exact: true }).first().waitFor();
const go = async (path) => {
  const response = await p.goto(origin + path);
  assert.equal(response.status(), 200);
  await p.locator(".topBar").waitFor();
};
const pathIs = async (path) => p.waitForURL(origin + path);
const mapReady = async () =>
  p.locator(".city[data-engine=MapLibre],.city[data-engine=Canvas]").waitFor();
const overflow = async () =>
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Overflow on " + p.url() + " at " + p.viewportSize().width,
  );
const download = async (name) => {
  const [file] = await Promise.all([p.waitForEvent("download"), click(name)]);
  assert(file.suggestedFilename().endsWith(".png"));
  assert.equal(await file.failure(), null);
};
try {
  await go("/");
  await mapReady();
  console.log(
    "Starting map",
    await p.locator(".city").getAttribute("data-engine"),
  );
  await click("Language");
  await p.locator(".flyout.lang [aria-pressed=true]:focus").waitFor();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await expect("पार्किंग खोजें");
  await click("मेन्यू");
  await expect("पार्किंग का नक्शा");
  await p.keyboard.press("Escape");
  const search = p.getByLabel("गंतव्य खोजें");
  await search.fill("सदर बाजार");
  await search.press("Enter");
  await p.waitForFunction(
    () => document.querySelector(".searchBox input").value === "सदर बाज़ार",
  );
  await click("भाषा");
  await click("मराठी");
  await p.reload();
  await mapReady();
  assert.equal(await p.locator("html").getAttribute("lang"), "mr");
  assert.equal(await p.getByLabel("गंतव्य शोधा").inputValue(), "सदर बाजार");
  await expect("पार्किंग शोधा");
  await click("भाषा");
  await click("English");
  await click("Sitabuldi");
  console.log("Header language, search and persistence passed");
  await click("Zoom in");
  await click("3D");
  await by("2D").waitFor();
  await click("2D");
  await click("Dharampeth");
  await expect("West High Court Rd");
  await p.getByLabel("Destination search").fill("Sadar Baz");
  await p.keyboard.press("Enter");
  await expect("Sadar Bazaar");
  await click("Sitabuldi");
  await click("Filters");
  await click("Free");
  await p.getByRole("button", { name: /Show .* eligible lanes/ }).click();
  assert(!(await p.locator(".cards").innerText()).includes("₹"));
  await p.locator(".filterBtn").click();
  await click("Reset");
  await p.getByRole("button", { name: /Show .* eligible lanes/ }).click();
  await click("Find best parking");
  assert.equal(await p.locator(".laneCard").count(), 3);
  await expect("Top matches");
  await p.locator(".laneCard").first().getByText("View details").click();
  await pathIs("/lane/01");
  await click("Check in");
  await pathIs("/pass");
  await expect("Active");
  await click("Extend 1h");
  await download("Download pass");
  await p.reload();
  await expect("Active");
  await click("End parking");
  await expect("Session ended");
  console.log("Discovery, filters, pass, download and persistence passed");
  await go("/simulator");
  const beacon = () => p.locator(".beacon strong").innerText();
  const start = await beacon();
  await click("Vehicle entered");
  assert.equal(await beacon(), start);
  await click("Confirm parked");
  assert.match(await beacon(), /11 SPACES/);
  const confidence = async () =>
    parseInt(await p.locator(".confidence").innerText());
  const before = await confidence();
  await click("Sensor online");
  assert((await confidence()) < before);
  await go("/");
  await mapReady();
  assert(
    (
      await p
        .locator(".laneCard")
        .filter({ hasText: "Variety Square Lane" })
        .innerText()
    ).includes("11"),
  );
  await go("/dashboard");
  await expect("Municipal Dashboard — Simulation");
  await p.locator('select[aria-label="Area"]').selectOption("Sitabuldi");
  await click("Manage");
  await p.locator("dialog select").selectOption("Restricted");
  await click("Save lane");
  await go("/lane/01");
  await expect("Restricted");
  assert(await by("Check in").isDisabled());
  await click("Road blocked");
  await expect("Report recorded · Road blocked");
  console.log("Sensor, shared inventory, restriction and community passed");
  await go("/find");
  await click("हिन्दी");
  await expect("1 · भाषा चुनें");
  await click("मराठी");
  await click("3 · जवळची पार्किंग शोधा");
  await expect("चालण्याचा मार्ग पहा");
  await click("English");
  await download("Download roadside QR sign");
  await go("/owner");
  await click("List new space");
  await p.getByPlaceholder("e.g. Garden Court").fill("Parkview Demo");
  await click("Continue");
  await click("Continue");
  await click("Publish listing");
  await expect("Parkview Demo");
  await go("/");
  await mapReady();
  await p
    .getByRole("button", { name: /Parkview Demo/ })
    .first()
    .waitFor();
  await go("/share");
  await expect("Parkview Demo");
  await p
    .locator("section")
    .filter({ hasText: "Parkview Demo" })
    .getByText("View & reserve")
    .click();
  await p.getByLabel("Reserve from now").selectOption("2");
  await click("Reserve space");
  await click("Confirm demo UPI · ₹40");
  await pathIs("/pass");
  await expect("Demo UPI confirmed");
  await click("End parking");
  await go("/owner");
  await p
    .locator(".blockPanel")
    .filter({ hasText: "Booking history" })
    .getByText(/₹40/)
    .waitFor();
  console.log(
    "Languages, listing, reservation, payment and owner history passed",
  );
  await go("/impact");
  await expect("72 on main road");
  await click("Without GalliGrid");
  await expect("120 on main road");
  await click("With GalliGrid");
  await p.locator("input[type=range]").nth(3).press("Home");
  await expect("120 on main road");
  await click("Reset scenario");
  await click("Replay");
  await expect("72 on main road");
  await go("/about");
  await expect("Proposed pilot");
  await click("Menu");
  await p.locator(".flyout.nav").waitFor();
  await click("Menu");
  await p.locator(".flyout.nav").waitFor({ state: "hidden" });
  await click("Menu");
  await click("Reset Demo");
  await p.locator("dialog").getByText("Reset Demo", { exact: true }).click();
  await pathIs("/");
  await mapReady();
  assert.equal(await p.locator(".mapPin").count(), 11);
  console.log("Impact, about and reset passed");
  await click("Start Live Demo");
  await click("Pause");
  for (const [n, path] of [
    "/",
    "/",
    "/lane/01",
    "/",
    "/pass",
    "/simulator",
    "/simulator",
    "/dashboard",
    "/impact",
  ].entries()) {
    await pathIs(path);
    await expect("Live demo · " + (n + 1) + " / 9");
    if (n === 4) await expect("Active");
    if (n === 6) assert.match(await beacon(), /10 SPACES/);
    await click(n === 8 ? "Finish" : "Next");
  }
  await pathIs("/");
  await mapReady();
  await click("Start Live Demo");
  await click("Restart");
  await click("Skip");
  await go("/?fallback");
  await mapReady();
  assert.equal(await p.locator(".city").getAttribute("data-engine"), "Canvas");
  await click("Zoom out");
  await p.locator(".mapPin").first().click();
  await p.locator(".routeCallout").waitFor();
  console.log("Walkthrough and fallback passed");
  for (const [width, height] of [
    [360, 740],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1366, 768],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    await go("/");
    await mapReady();
    await overflow();
    if (width < 740) {
      await click("Find best parking");
      await p.locator(".raised").waitFor();
      await p.locator(".laneCard").first().getByText("Navigate").click();
      await p.locator(".routeCallout").waitFor();
    }
    if (width === 360 || width === 768 || width === 1366) {
      for (const path of [
        "/lane/01",
        "/pass",
        "/simulator",
        "/share",
        "/find",
        "/owner",
        "/dashboard",
        "/impact",
        "/about",
      ]) {
        await go(path);
        await p.locator("main,.ticket,.page").first().waitFor();
        await overflow();
      }
    }
    console.log("Layout passed", width);
  }
  assert.deepEqual(errors, []);
  console.log("No browser errors");
} catch (e) {
  console.log(
    p.url(),
    (await p.locator("body").innerText()).slice(-1100),
    errors,
  );
  throw e;
} finally {
  await browser.close();
}
