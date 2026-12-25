import { chromium } from "playwright";
import assert from "node:assert/strict";
(async () => {
  let b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 800, height: 500 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      const native = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (node, ...args) {
        if (node === this.context.destination && !window.meter) {
          window.meter = this.context.createAnalyser();
          meter.fftSize = 8192;
          native.call(this, meter);
          return native.call(meter, node);
        }
        return native.call(this, node, ...args);
      };
      window.peak = () => {
        let a = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(a);
        return Math.max(...a.map(Math.abs));
      };
    });
    await p.goto(process.env.URL || "http://localhost:5173/");
    await p.waitForSelector("#model:not(:empty)");
    await p.click("#sound");
    await p.fill("#level", "58").catch(async () =>
      p.evaluate(() => {
        level.value = 58;
        level.dispatchEvent(new Event("input"));
      }),
    );
    await p.click("#audioDone");
    console.log(await p.evaluate(() => localStorage.getItem("overdrop.sfx")));
    await p.click("#start");
    await p.waitForSelector("#hud:not(:empty)");
    await p.keyboard.down("w");
    const sample = async () => {
      await p.waitForTimeout(650);
      const val = await p.evaluate(() => peak());
      console.log(val);
      return val;
    };
    assert.ok((await sample()) > 0.001);
    await p.keyboard.press("m");
    assert.ok((await sample()) < 0.0001);
    await p.click("#quiet");
    assert.ok((await sample()) > 0.001);
    await p.click("#exit");
    assert.ok((await sample()) < 0.0001);
    await p.reload();
    await p.waitForSelector("#model:not(:empty)");
    assert.equal(await p.inputValue("#level"), "58");
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await b.close();
  }
})();
