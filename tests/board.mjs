import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ reducedMotion: "reduce" });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "serial", {
      value: {
        async requestPort() {
          return {
            async open({ baudRate }) {
              window.baud = baudRate;
            },
            readable: new ReadableStream({
              start(controller) {
                window.send = (s) =>
                  controller.enqueue(new TextEncoder().encode(s));
                window.unplug = () => controller.close();
              },
            }),
            async close() {
              window.closedPort = true;
            },
          };
        },
      },
    });
  });
  const base = process.env.BASE_URL || "http://localhost:3000";
  await p.goto(base + "/hardware");
  const board = p.locator(".bill");
  const expect = (label) => board.getByText(label, { exact: true }).waitFor();
  const send = (s) => p.evaluate((x) => window.send(x), s);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await expect("OFFLINE");
  await click("Preview animation");
  await expect("SAMPLE DATA");
  await click("Connect ESP32");
  await expect("WAITING");
  assert.equal(await p.evaluate(() => window.baud), 115200);
  await send("boot\nGG1,14,");
  await send("15,0,1\r\n");
  await expect("● LIVE USB");
  await expect("1 VACANT · 2 PARKED");
  assert.deepEqual(await p.locator(".billSlots strong").allTextContents(), [
    "Parked",
    "Vacant",
    "Parked",
  ]);
  await send("GG1,-1,30,1,0\n");
  await expect("2 VACANT · 0 PARKED · 1 UNKNOWN");
  await send("garbage\n");
  await expect("SIGNAL LOST");
  await expect("AWAITING SENSOR DATA");
  await send("GG1,30,30,1,1\n");
  await expect("3 VACANT · 0 PARKED");
  await p.evaluate(() => window.unplug());
  await expect("OFFLINE");
  await click("Connect ESP32");
  await expect("WAITING");
  await click("Disconnect");
  await expect("OFFLINE");
  for (const width of [360, 390, 768, 1366]) {
    await p.setViewportSize({ width, height: 800 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const sketch = await p.request.get(
    base + "/firmware/GalliGrid/GalliGrid.ino",
  );
  assert.equal(sketch.status(), 200);
  assert.match(await sketch.text(), /Serial.begin\(115200\)/);
  assert.deepEqual(errors, []);
  console.log(
    "USB preview, mocked serial, timeout, recovery, disconnect, download and responsive layout passed",
  );
} finally {
  await browser.close();
}
