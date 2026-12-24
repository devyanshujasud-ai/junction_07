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
  for (const worker of [true, false]) {
    const page = await browser.newPage({
      viewport: { width: 1024, height: 720 },
    });
    if (!worker)
      await page.addInitScript(() => {
        window.OffscreenCanvas = undefined;
      });
    await page.goto(
      (process.env.BASE_URL || "http://localhost:3000") + "/?fallback=1",
    );
    await page.waitForFunction(
      () => document.querySelector(".city > canvas")?.width > 1000,
    );
    const canvas = page.locator(".city > canvas");
    const before = await canvas.evaluate((c) => {
      window.motion = false;
      new MutationObserver(() => {
        if (c.style.transform) window.motion = true;
      }).observe(c, { attributes: true, attributeFilter: ["style"] });
      return Array.from(
        c.getContext("2d").getImageData(750, 420, 24, 24).data,
      ).join();
    });
    await page.mouse.move(710, 340);
    await page.mouse.wheel(0, -100);
    await page.waitForFunction(
      (before) => {
        const c = document.querySelector(".city > canvas");
        return (
          !c.style.transform &&
          Array.from(
            c.getContext("2d").getImageData(750, 420, 24, 24).data,
          ).join() !== before
        );
      },
      before,
      { polling: 250 },
    );
    assert.equal(await page.evaluate(() => window.motion), worker);
    assert.equal(await canvas.evaluate((c) => c.width / c.clientWidth), 1.5);
    await page.close();
  }
} finally {
  await browser.close();
}
