import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on("pageerror", console.error);
  await page.addInitScript(() => {
    window.pressed = [];
    navigator.getGamepads = () => [
      {
        buttons: Array.from({ length: 16 }, (_, i) => ({
          pressed: pressed.includes(i),
          value: +pressed.includes(i),
        })),
        axes: [0],
      },
    ];
  });
  await page.goto(process.env.URL || "http://localhost:5173/");
  await page.waitForSelector("#model:not(:empty)");
  await page.selectOption("#rounds", "1");
  await page.evaluate(() => (window.pressed = [5]));
  await page.waitForSelector('#model:text("Pulse R")');
  await page.evaluate(() => (window.pressed = [9, 3, 7]));
  await page.waitForSelector("#hud:not(:empty)");
  await page.waitForFunction(
    () => document.querySelector("#damage").textContent.match(/[1-9]\d* KM/),
    null,
    { timeout: 60000 },
  );
  console.log(await page.innerText("#damage"));
  await page.waitForTimeout(1400);
  await page.screenshot({ path: "/tmp/chase.jpg" });
  await page.evaluate(() => (window.pressed = []));
  await page.waitForFunction(
    () =>
      document.querySelector("#message").textContent.includes("match") ||
      document.querySelector("#message").textContent.includes("tied"),
    null,
    { timeout: 150000 },
  );
  console.log(await page.innerText("#message"));
  await page.waitForSelector("#model:not(:empty)");
} finally {
  await browser.close();
}
