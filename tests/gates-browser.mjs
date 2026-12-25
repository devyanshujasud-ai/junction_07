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
const page = await browser.newPage({
  viewport: { width: 1366, height: 860 },
  reducedMotion: "reduce",
});
page.setDefaultTimeout(12000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const see = (text) => page.getByText(text, { exact: true }).first().waitFor();
const free = async (n) =>
  assert.equal(
    await page.locator(".gsNumbers strong").last().innerText(),
    String(n),
  );
const go = async (path) => {
  const response = await page.goto(origin + path);
  assert.equal(response.status(), 200);
  await page.locator(".topBar").waitFor();
};
const verify = async () => {
  await click("Verify clearance");
  await click("Confirm clear");
  await see("Access restored");
};
async function approve() {
  await click("Submit for review");
  await click("Review as operator");
  await click("Approve gate");
  await click("Confirm approval");
  await see("Unblock my gate");
}
try {
  await go("/about");
  await click("Menu");
  await page.getByRole("link", { name: "GateShield", exact: true }).click();
  await see("Mark your entrance");
  await free(12);
  await click("Bay A06");
  assert.equal(await page.getByLabel("Gate position").inputValue(), "10");
  await click("Bay A05");
  await page.getByLabel("Street width (m)").fill("6");
  assert(
    await page.getByRole("button", { name: "Submit for review" }).isDisabled(),
  );
  await page.getByLabel("Street width (m)").fill("7.5");
  await click("Test exit");
  await approve();
  await free(9);
  await page.getByLabel("Simulate a registered driver").check();
  await click("Unblock my gate");
  await click("View driver alert");
  await see("Nearest available bay");
  await click("I moved to A06");
  await free(8);
  await page.reload();
  await see("Check clearance");
  await verify();
  await free(9);
  console.log("Approval, sample alert, relocation and persistence passed");
  for (const width of [320, 360, 390, 768, 1366, 1920]) {
    await page.setViewportSize({ width, height: 840 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow at " + width,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Unblock my gate");
  await click("Review as operator");
  await verify();
  await page.getByRole("link", { name: "Lane details" }).click();
  await see("3 protected bays excluded · Suggested bay A06");
  await click("Check in");
  await see("GateShield · Bay A06");
  console.log("Layouts, unknown vehicle and exclusion on check-in passed");
  await go("/gates");
  await click("Bay A06");
  await approve();
  await click("Unblock my gate");
  await go("/pass");
  await page.getByRole("link", { name: "Gate blocked · Review alert" }).click();
  await see("Nearest available bay");
  await page.getByRole("button", { name: /I moved to / }).click();
  await click("Return to resident");
  await verify();
  await go("/pass");
  await page.getByRole("link", { name: /GateShield · Bay/ }).waitFor();
  assert.equal(await page.getByText("GateShield · Bay A06").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Active pass routing and verified clearance passed");
} catch (e) {
  console.log(
    page.url(),
    (await page.locator("body").innerText()).slice(-850),
    errors,
  );
  throw e;
} finally {
  await browser.close();
}
