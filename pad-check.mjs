import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1024, height: 640 },
    ignoreHTTPSErrors: true,
  });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(75000);
  await p.addInitScript(() => {
    window.pads = [0, 1].map((index) => ({
      id: "Test Pad " + index,
      index,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    }));
    navigator.getGamepads = () => pads;
  });
  await p.goto(process.env.URL || "http://localhost:4210/");
  await p.waitForSelector("#model:not(:empty)");
  await p.screenshot({ path: "/tmp/car.jpg" });
  await p.evaluate(() => (pads[1].buttons[5].value = 1));
  await p.waitForSelector('#model:text("Pulse R")');
  await p.evaluate(() => (pads[1].buttons[5].value = 0));
  assert.match(await p.innerText("#controller"), /2/);
  await p.click("#controller");
  await p.click("#bind button:first-child");
  await p.evaluate(() => (pads[1].axes[3] = 1));
  await p.waitForSelector('#bind button:text("A3")');
  await p.evaluate(() => (pads[1].axes[3] = 0));
  await p.click("#closePad");
  await p.evaluate(() => {
    pads[1].buttons[9].value = 1;
    pads[1].axes[3] = 1;
    pads[1].buttons[6].value = 1;
  });
  await p.waitForSelector('#damage:text("BURNOUT")');
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "/tmp/burn.jpg" });
  console.log(await p.innerText("#damage"));
  await p.evaluate(() => (pads[1].buttons[6].value = 0));
  await p.waitForFunction(() =>
    /[1-9]\d* KM/.test(document.querySelector("#damage").textContent),
  );
  console.log(await p.innerText("#damage"));
} finally {
  await browser.close();
}
