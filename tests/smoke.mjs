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

  const ids = await page.evaluate(async () => {
    const response = await fetch("/data/iliade.json");
    const payload = await response.json();
    return payload.characters.map((character) => character.id);
  });

  await page.setViewport({ width: 1280, height: 800 });
  for (const id of ids) {
    await page.goto(`${origin}/?rel=1&sel=${id}`, { waitUntil: "networkidle0" });
    const report = await page.evaluate(() => {
      const pills = [...document.querySelectorAll("#dlgRel .relnode")].map((node) =>
        node.getBoundingClientRect(),
      );
      const labels = [...document.querySelectorAll("#dlgRel g.rel-label rect")].map(
        (node) => node.getBoundingClientRect(),
      );
      const headings = [...document.querySelectorAll("#dlgRel .relwrap svg text")]
        .filter((node) => !node.closest("g.rel-label"))
        .map((node) => node.getBoundingClientRect());
      const hits = [];
      const overlap = (a, b) =>
        !(
          a.right <= b.left ||
          a.left >= b.right ||
          a.bottom <= b.top ||
          a.top >= b.bottom
        );
      for (let i = 0; i < pills.length; i += 1) {
        for (let j = i + 1; j < pills.length; j += 1) {
          if (overlap(pills[i], pills[j])) hits.push("pill-pill");
        }
      }
      for (const label of labels) {
        for (const pill of pills) if (overlap(label, pill)) hits.push("label-pill");
        for (const heading of headings)
          if (overlap(label, heading)) hits.push("label-heading");
      }
      for (let i = 0; i < labels.length; i += 1) {
        for (let j = i + 1; j < labels.length; j += 1) {
          if (overlap(labels[i], labels[j])) hits.push("label-label");
        }
      }
      return hits;
    });
    if (report.length) failures.push(`relazioni ${id}: ${report.join(", ")}`);
  }

  await page.setViewport({ width: 390, height: 844 });
  for (const [level, count] of [
    [1, 5],
    [2, 11],
  ]) {
    for (let stage = 1; stage <= count; stage += 1) {
      await page.goto(`${origin}/?level=${level}&stage=${stage}`, {
        waitUntil: "networkidle0",
      });
      const mobile = await page.evaluate(() => {
        const map = document.querySelector("#mapwrap").getBoundingClientRect();
        const labels = [...document.querySelectorAll(".place .lbl")].map((node) => ({
          text: node.textContent,
          box: node.getBoundingClientRect(),
        }));
        const events = [...document.querySelectorAll(".event")].map((node) =>
          node.getBoundingClientRect(),
        );
        const dots = [...document.querySelectorAll(".place .dot")].map((node) =>
          node.getBoundingClientRect(),
        );
        const ticks = [...document.querySelectorAll(".tick")].map((node) =>
          node.getBoundingClientRect(),
        );
        const problems = [];
        const overlap = (a, b) =>
          !(
            a.right <= b.left ||
            a.left >= b.right ||
            a.bottom <= b.top ||
            a.top >= b.bottom
          );
        for (let i = 0; i < labels.length; i += 1) {
          const box = labels[i].box;
          if (box.left < map.left - 1 || box.right > map.right + 1)
            problems.push(`label clip ${labels[i].text}`);
          for (let j = i + 1; j < labels.length; j += 1) {
            if (overlap(box, labels[j].box))
              problems.push(`label overlap ${labels[i].text}/${labels[j].text}`);
          }
          for (const dot of dots) {
            if (
              overlap(box, dot) &&
              Math.hypot(
                (box.left + box.right) / 2 - (dot.left + dot.right) / 2,
                (box.top + box.bottom) / 2 - (dot.top + dot.bottom) / 2,
              ) > 28
            )
              problems.push(`label on other dot ${labels[i].text}`);
          }
        }
        for (const event of events) {
          if (event.right > map.right + 1 || event.left < map.left - 1)
            problems.push("event clip");
        }
        for (const tick of ticks) {
          if (tick.width < 44 || tick.height < 44) problems.push("tick small");
        }
        for (let i = 1; i < ticks.length; i += 1) {
          if (ticks[i].left < ticks[i - 1].right - 0.5) problems.push("tick overlap");
        }
        const scroller = document.querySelector(".ticks").getBoundingClientRect();
        const current = document
          .querySelector('.tick[aria-current="step"]')
          .getBoundingClientRect();
        if (current.left < scroller.left - 1 || current.right > scroller.right + 1)
          problems.push("active tick fuori dalla timeline");
        return problems;
      });
      if (mobile.length)
        failures.push(`mobile ${level}/${stage}: ${mobile.join(", ")}`);
    }
  }

  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(`${origin}/`, { waitUntil: "networkidle0" });
  await page.focus('.token[data-char="teti"]');
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  const tokenFocus = await page.evaluate(
    () => document.activeElement?.dataset?.char === "teti",
  );
  if (!tokenFocus) failures.push("focus non torna al token");

  await page.focus('.place[data-place="itaca"]');
  await page.keyboard.press("Enter");
  const placeFocus = await page.evaluate(
    () => document.activeElement?.dataset?.place === "itaca",
  );
  if (!placeFocus) failures.push("focus non resta sul luogo");

  await page.click("#btnPers");
  await page.click('#dlgPers [data-char="achille"]');
  await page.keyboard.press("Escape");
  const persFocus = await page.evaluate(() => {
    const active = document.activeElement;
    return {
      id: active && active.id,
      hidden: Boolean(active && active.closest("[hidden]")),
    };
  });
  if (persFocus.hidden || persFocus.id !== "btnPers")
    failures.push("focus Personaggi finisce in overlay nascosto");

  await page.goto(`${origin}/?rel=1&sel=nonexistent`, { waitUntil: "networkidle0" });
  const unknownSel = await page.$eval("#ovRel", (node) => !node.hidden);
  if (!unknownSel) failures.push("sel sconosciuto non apre le relazioni");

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
