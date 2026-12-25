import { defineConfig } from "vite";
import { readFileSync, writeFileSync } from "node:fs";

// Both Pages publishing folders use the same compiled assets.
export default defineConfig({
  root: "src",
  publicDir: "../public",
  base: "./",
  build: { outDir: "../docs", emptyOutDir: true },
  plugins: [{
    name: "pages-root-entry",
    apply: "build",
    writeBundle() {
      const html = readFileSync("docs/index.html", "utf8");
      writeFileSync("index.html", html.replace("<head>", '<head>\n    <base href="./docs/" />'));
    },
  }],
});
