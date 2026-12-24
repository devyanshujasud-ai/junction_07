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

  // A large zoom can send the bottom corners of the previous image
  // through the perspective horizon even when the viewport stays covered.
  const large = await browser.newPage({
    viewport: { width: 1920, height: 990 },
  });
  await large.goto(process.env.BASE_URL || "http://localhost:3000");
  await large.waitForFunction(
    () => document.querySelector(".city > canvas")?.width > 1920,
  );
  await large.evaluate(() => {
    const canvas = document.querySelector(".city > canvas");
    window.bounds = { changes: 0, max: 0 };
    new MutationObserver(() => {
      if (!canvas.style.transform) return;
      const rect = canvas.getBoundingClientRect();
      window.bounds.changes++;
      window.bounds.max = Math.max(
        window.bounds.max,
        rect.width / canvas.clientWidth,
        rect.height / canvas.clientHeight,
      );
    }).observe(canvas, { attributes: true, attributeFilter: ["style"] });
  });
  await large.mouse.move(1450, 510);
  for (const direction of [-1, 1, -1, 1]) {
    for (let i = 0; i < 10; i++) await large.mouse.wheel(0, direction * 200);
    await large.waitForTimeout(450);
  }
  await large.waitForFunction(
    () => !document.querySelector(".city > canvas").style.transform,
  );
  const bounds = await large.evaluate(() => window.bounds);
  assert(bounds.changes > 0);
  assert(bounds.max <= 2.01, JSON.stringify(bounds));
  await large.close();
} finally {
  await browser.close();
}
