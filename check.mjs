import { chromium } from "playwright";
let browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--disable-features=WebRtcHideLocalIpsWithMdns",
    "--enable-unsafe-swiftshader",
  ],
});
let ctx = await browser.newContext();
if (!process.env.REAL)
  await ctx.route("**/*peerjs*", (r) =>
    r.fulfill({
      path: "local-peer.fixture.js",
      contentType: "application/javascript",
    }),
  );
let a = await ctx.newPage(),
  b = await ctx.newPage();
const errors = [];
if (process.env.NO_WEBGL_GUEST) {
  await b.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : original.call(this, type, ...args);
    };
  });
}
for (let p of [a, b]) {
  p.on("pageerror", (error) => errors.push(error));
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  p.setDefaultTimeout(30000);
}
try {
  let url = process.env.URL || "http://localhost:5173/";
  await a.goto(url);
  await a.waitForSelector("#model:not(:empty)");
  await a.waitForTimeout(500);
  await a.screenshot({ path: "/tmp/menu.jpg" });
  await a.click("#host");
  await a.waitForSelector('#status:text("1/8")');
  let code = (await a.innerText("#title")).split(" ").pop();
  await b.goto(url + "#" + code);
  await b.waitForSelector('#status:text("2/8")');
  if (process.env.NO_WEBGL_GUEST) {
    await a.waitForSelector('canvas[data-renderer="webgl2"]');
    await b.waitForSelector('canvas[data-renderer="canvas"]');
  }
  await a.selectOption("#map", { label: "Glacier Pass" });
  await b.waitForSelector('#layout[data-map="5"]');
  await a.selectOption("#frequency", "4");
  await a.click("#powerRules summary");
  await a.selectOption("#duration", "10");
  await a.click("#powerTypes input");
  await b.waitForFunction(
    () =>
      document.querySelector("#frequency").disabled &&
      document.querySelector("#frequency").value === "4" &&
      document.querySelector("#duration").value === "10" &&
      !document.querySelector("#powerTypes input").checked &&
      document.querySelector("#powerTypes input").disabled,
  );
  await a.click("#powerRules summary");
  await a.click("#classes button");
  await b.click("#next");
  await a.waitForTimeout(500);
  console.log(await a.innerText("#roster"));
  await b.click("#layout");
  await b.waitForSelector('#atlas[open] #arenaName:text("Glacier Pass")');
  await a.click("#start");
  await b.waitForSelector("#hud:not(:empty)");
  await b.waitForSelector("#atlas", { state: "hidden" });
  await b.keyboard.down("w");
  await b.waitForTimeout(4300);
  await b.screenshot({ path: "/tmp/game.jpg" });
  console.log(await b.innerText("#hud"));
  await a.click("#exit");
  await b.waitForSelector("#model");
  await b.setViewportSize({ width: 390, height: 844 });
  await b.waitForTimeout(450);
  await b.screenshot({ path: "/tmp/mobile.jpg", fullPage: true });
  if (errors.length) throw errors[0];
} finally {
  await browser.close();
}
