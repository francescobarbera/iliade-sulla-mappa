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

async function layoutReport(page) {
  return page.evaluate(() => {
    const problems = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1) {
      problems.push(`scroll orizzontale ${doc.scrollWidth}>${doc.clientWidth}`);
    }
    const visible = (node) => {
      const style = getComputedStyle(node);
      const box = node.getBoundingClientRect();
      return (
        style.visibility !== "hidden" &&
        style.display !== "none" &&
        Number(style.opacity) >= 0.5 &&
        box.width > 2 &&
        box.height > 2
      );
    };
    const overlap = (a, b) =>
      !(
        a.right <= b.left ||
        a.left >= b.right ||
        a.bottom <= b.top ||
        a.top >= b.bottom
      );
    const tokens = [...document.querySelectorAll(".token")]
      .filter(visible)
      .map((node) => ({
        id: node.dataset.char,
        box: node.getBoundingClientRect(),
        label: node.querySelector(".nm")?.getBoundingClientRect(),
      }));
    const places = [...document.querySelectorAll(".place")]
      .filter(visible)
      .map((node) => ({ text: node.textContent, box: node.getBoundingClientRect() }));
    const events = [...document.querySelectorAll(".event")]
      .filter(visible)
      .map((node) => ({ text: node.textContent, box: node.getBoundingClientRect() }));
    for (let i = 0; i < tokens.length; i += 1) {
      for (let j = i + 1; j < tokens.length; j += 1) {
        if (overlap(tokens[i].box, tokens[j].box)) {
          problems.push(`token ${tokens[i].id}/${tokens[j].id}`);
        }
        if (
          tokens[i].label &&
          tokens[j].label &&
          overlap(tokens[i].label, tokens[j].label)
        ) {
          problems.push(`label ${tokens[i].id}/${tokens[j].id}`);
        }
      }
      if (tokens[i].box.width < 43.5 || tokens[i].box.height < 43.5) {
        problems.push(`token piccolo ${tokens[i].id}`);
      }
    }
    for (const token of tokens) {
      if (!token.label) continue;
      for (const place of places) {
        if (overlap(token.label, place.box)) {
          problems.push(`label ${token.id} su ${place.text}`);
        }
      }
      for (const event of events) {
        if (overlap(token.label, event.box)) {
          problems.push(`label ${token.id} su evento`);
        }
      }
    }
    for (let i = 0; i < places.length; i += 1) {
      for (let j = i + 1; j < places.length; j += 1) {
        if (overlap(places[i].box, places[j].box)) {
          problems.push(`luogo ${places[i].text}/${places[j].text}`);
        }
      }
    }
    const targets = [
      ...document.querySelectorAll("button, input[type=range], .pchip, .close"),
    ].filter(visible);
    for (const node of targets) {
      const box = node.getBoundingClientRect();
      if (box.width < 43.5 || box.height < 43.5) {
        problems.push(`bersaglio piccolo ${node.id || node.className}`);
      }
    }
    return problems;
  });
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
  await page.waitForSelector("#slider");
  const rangeType = await page.$eval("#slider", (node) => node.getAttribute("type"));
  if (rangeType !== "range") failures.push("lo slider non è input[type=range]");
  const startText = await page.$eval("#slider", (node) =>
    node.getAttribute("aria-valuetext"),
  );
  if (!startText || !startText.includes("Antefatto")) {
    failures.push(`aria-valuetext iniziale inatteso: ${startText}`);
  }

  await page.focus("#slider");
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() =>
    document
      .querySelector("#slider")
      ?.getAttribute("aria-valuetext")
      ?.toLowerCase()
      .includes("mela"),
  );
  await page.keyboard.press("Home");
  await page.waitForFunction(() =>
    document.querySelector("#subtitle")?.textContent.includes("banchetto"),
  );
  await page.keyboard.press("End");
  await page.waitForSelector("#sheet.ask");
  const endAsk = await page.$eval("#sheetTitle", (node) => node.textContent);
  if (!endAsk.includes("Paride")) {
    failures.push(`End non si ferma sulla prima domanda: ${endAsk}`);
  }
  await page.click('[data-action="continue"]');
  await page.goto(`${origin}/?day=51`, { waitUntil: "networkidle0" });
  await page.focus("#slider");
  await page.keyboard.press("End");
  await page.waitForFunction(() =>
    document.querySelector("#day")?.textContent.includes("Fine"),
  );
  await page.keyboard.press("Home");
  await page.waitForFunction(() =>
    document.querySelector("#subtitle")?.textContent.includes("banchetto"),
  );
  await page.keyboard.press("PageUp");
  await page.waitForFunction(() =>
    document.querySelector("#subtitle")?.textContent.toLowerCase().includes("mela"),
  );
  await page.keyboard.press("PageDown");
  await page.waitForFunction(() =>
    document.querySelector("#subtitle")?.textContent.includes("banchetto"),
  );

  await page.goto(`${origin}/?day=18`, { waitUntil: "networkidle0" });
  const wrap = await page.$("#sliderWrap");
  const box = await wrap.boundingBox();
  await page.mouse.move(box.x + box.width * 0.55, box.y + 22);
  await page.mouse.down();
  const afterDown = await page.$eval("#slider", (node) => Number(node.value));
  await page.mouse.move(box.x + box.width * 0.72, box.y + 22, { steps: 12 });
  const afterMove = await page.$eval("#slider", (node) => Number(node.value));
  await page.mouse.up();
  if (!(afterMove > afterDown + 5)) {
    failures.push(`trascinamento senza avanzamento: ${afterDown} -> ${afterMove}`);
  }
  const dragged = await page.$eval("#day", (node) => node.textContent);
  if (!/Giorno/.test(dragged))
    failures.push(`trascinamento slider fallito: ${dragged}`);

  await page.goto(`${origin}/?day=31&why=1`, { waitUntil: "networkidle0" });
  await page.waitForSelector("#why:not([hidden])");
  const whyText = await page.$eval("#why", (node) => node.textContent);
  if (!whyText.includes("Ettore uccide Patroclo") || !whyText.includes("p. 75")) {
    failures.push(`scheda perché inattesa: ${whyText}`);
  }
  const whyUrl = await page.evaluate(() => location.search);
  if (!whyUrl.includes("day=31") || !whyUrl.includes("why=1")) {
    failures.push(`URL perché inatteso: ${whyUrl}`);
  }

  await page.goto(`${origin}/?day=11&why=1&ask=achille`, { waitUntil: "networkidle0" });
  await page.waitForSelector("#sheet.ask");
  const askTitle = await page.$eval("#sheetTitle", (node) => node.textContent);
  if (!askTitle.includes("Achille")) failures.push(`domanda inattesa: ${askTitle}`);
  const askFocus = await page.evaluate(() => document.activeElement?.id === "sheet");
  if (!askFocus) failures.push("focus non passa alla domanda");
  await page.click('[data-action="reveal"]');
  await page.waitForSelector("#answer");
  const answer = await page.$eval("#answer", (node) => node.textContent);
  if (!answer.includes("Mirmidoni")) failures.push(`risposta inattesa: ${answer}`);
  const answerFocus = await page.evaluate(
    () => document.activeElement?.id === "answer",
  );
  if (!answerFocus) failures.push("focus non passa alla risposta");
  await page.click('[data-action="continue"]');
  await page.waitForFunction(() => document.querySelector("#sheet")?.hidden);
  const afterAsk = await page.evaluate(() => document.activeElement?.id);
  if (afterAsk !== "slider") failures.push(`focus dopo Continua: ${afterAsk}`);

  await page.goto(`${origin}/?ask=paride`, { waitUntil: "networkidle0" });
  await page.waitForSelector("#sheet.ask");
  await page.click('[data-action="continue"]');
  await page.waitForFunction(() => document.querySelector("#sheet")?.hidden);

  await page.goto(`${origin}/?day=0`, { waitUntil: "networkidle0" });
  const dayZero = await page.evaluate(() => ({
    search: location.search,
    subtitle: document.querySelector("#subtitle")?.textContent,
  }));
  if (!dayZero.search.includes("day=0") || !dayZero.subtitle.includes("spedizione")) {
    failures.push(`day=0 non resta sulla spedizione: ${JSON.stringify(dayZero)}`);
  }

  await page.goto(`${origin}/?details=1`, { waitUntil: "networkidle0" });
  const detailsUrlFocus = await page.evaluate(
    () => document.activeElement?.id === "sheet",
  );
  if (!detailsUrlFocus) failures.push("focus non passa ai dettagli aperti da URL");

  await page.goto(`${origin}/?day=18`, { waitUntil: "networkidle0" });
  await page.click("#btnDetails");
  await page.waitForSelector("#sheet:not([hidden])");
  const detailsFocus = await page.evaluate(
    () => document.activeElement?.id === "sheet",
  );
  if (!detailsFocus) failures.push("focus non passa ai dettagli");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("#sheet")?.hidden);
  const detailsBack = await page.evaluate(() => document.activeElement?.id);
  if (detailsBack !== "btnDetails") failures.push(`focus dettagli: ${detailsBack}`);

  await page.click("#btnPers");
  await page.waitForSelector("#sheet:not([hidden])");
  await page.keyboard.press("Escape");
  const persBack = await page.evaluate(() => document.activeElement?.id);
  if (persBack !== "btnPers") failures.push(`focus Personaggi: ${persBack}`);

  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  await page.goto(`${origin}/?day=28&why=1`, { waitUntil: "networkidle0" });
  const motion = await page.evaluate(() => {
    const why = document.querySelector("#why");
    const token = document.querySelector(".token .face");
    return {
      whyAnim: why ? getComputedStyle(why).animationName : "none",
      tokenTrans: token ? getComputedStyle(token).transitionDuration : "0s",
    };
  });
  if (motion.whyAnim !== "none") failures.push("animazione perché con reduced motion");
  if (motion.tokenTrans !== "0s") failures.push("transizione token con reduced motion");

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewport(viewport);
    const days = [0, 1, 11, 18, 21, 28, 31, 43, 51];
    for (const day of days) {
      const url = day === 0 ? `${origin}/` : `${origin}/?day=${day}`;
      await page.goto(url, { waitUntil: "networkidle0" });
      await page.waitForSelector("#slider");
      const problems = await layoutReport(page);
      if (problems.length) {
        failures.push(`${viewport.width}px giorno ${day}: ${problems.join(", ")}`);
      }
    }
    await page.goto(`${origin}/?ask=achille`, { waitUntil: "networkidle0" });
    const askLayout = await layoutReport(page);
    if (askLayout.length) {
      failures.push(`${viewport.width}px domanda: ${askLayout.join(", ")}`);
    }
    await page.goto(`${origin}/?day=31&why=1`, { waitUntil: "networkidle0" });
    const whyLayout = await layoutReport(page);
    if (whyLayout.length) {
      failures.push(`${viewport.width}px perché: ${whyLayout.join(", ")}`);
    }
  }

  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(`${origin}/`, { waitUntil: "networkidle0" });
  await page.focus('.token[data-char="teti"]');
  await page.keyboard.press("Enter");
  await page.waitForSelector("#sheet:not([hidden])");
  await page.keyboard.press("Escape");
  const tokenFocus = await page.evaluate(
    () => document.activeElement?.dataset?.char === "teti",
  );
  if (!tokenFocus) failures.push("focus non torna al token");

  const priamo = await page.evaluate(async () => {
    const response = await fetch("/data/iliade.json");
    const payload = await response.json();
    return payload.characters.find((character) => character.id === "priamo").bio;
  });
  if (!priamo.includes("re di Troia")) failures.push("scheda Priamo incompleta");

  if (consoleErrors.length) {
    failures.push(`errori console: ${consoleErrors.join(" | ")}`);
  }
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
