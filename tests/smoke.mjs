import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join, normalize, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
};

function startServer() {
  const server = createServer((req, res) => {
    const url = new URL(req.url || "/", "http://127.0.0.1");
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/") pathname = "/index.html";
    const file = normalize(join(root, pathname));
    const rel = relative(root, file);
    if (
      rel.startsWith("..") ||
      rel.includes(`..${sep}`) ||
      !existsSync(file) ||
      !statSync(file).isFile()
    ) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "content-type": mime[extname(file)] || "application/octet-stream",
    });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find((path) => existsSync(path));
  if (!found) throw new Error("Chrome/Chromium non trovato per lo smoke test.");
  return found;
}

const { server, origin } = await startServer();
const browser = await puppeteer.launch({
  executablePath: chromePath(),
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const failures = [];
try {
  const page = await browser.newPage();
  const consoleErrors = [];
  const external = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(origin) && !url.startsWith("data:")) external.push(url);
  });

  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(origin + "/", { waitUntil: "networkidle0" });
  await page.waitForSelector("#stagecard h2");

  const title = await page.$eval("#stagecard h2", (node) => node.textContent);
  if (!title.includes("Teti")) failures.push(`titolo iniziale inatteso: ${title}`);

  await page.click("#next");
  await page.waitForFunction(() =>
    document.querySelector("#stagecard h2")?.textContent.includes("Eris"),
  );
  await page.click("#prev");
  await page.waitForFunction(() =>
    document.querySelector("#stagecard h2")?.textContent.includes("Teti"),
  );

  await page.setViewport({ width: 390, height: 844 });
  await page.goto(origin + "/?level=2&stage=1&expand=1", { waitUntil: "networkidle0" });
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
    };
  });
  if (overflow.scrollWidth > overflow.clientWidth + 1) {
    failures.push(
      `scroll orizzontale a 390px: ${overflow.scrollWidth} > ${overflow.clientWidth}`,
    );
  }

  const navi = await page.evaluate(() => {
    const label = [...document.querySelectorAll(".place .lbl")].find((node) =>
      /Navi/.test(node.textContent || ""),
    );
    if (!label) return { missing: true };
    const box = label.getBoundingClientRect();
    const map = document.querySelector("#mapwrap").getBoundingClientRect();
    return {
      missing: false,
      clipped:
        box.left < map.left - 1 ||
        box.right > map.right + 1 ||
        box.top < map.top - 1 ||
        box.bottom > map.bottom + 1 ||
        box.width < 8,
    };
  });
  if (navi.missing) failures.push("etichetta Navi achee assente a 390px");
  else if (navi.clipped) failures.push("etichetta Navi achee tagliata a 390px");

  if (consoleErrors.length)
    failures.push(`errori console: ${consoleErrors.join(" | ")}`);
  if (external.length) failures.push(`richieste esterne: ${external.join(", ")}`);
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("Smoke test ok.");
