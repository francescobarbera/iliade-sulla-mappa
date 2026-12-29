import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const errors = [];

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else acc.push(path);
  }
  return acc;
}

const files = walk(root);
const bannedExt = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".tif",
  ".tiff",
  ".heic",
  ".pdf",
];
for (const file of files) {
  const lower = file.toLowerCase();
  if (bannedExt.some((ext) => lower.endsWith(ext))) {
    errors.push(`file immagine non consentito: ${file.slice(root.length + 1)}`);
  }
}

const html = readFileSync(join(root, "index.html"), "utf8");
const cspMatch = html.match(
  /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/i,
);
if (!cspMatch) {
  errors.push("manca il meta CSP");
}
const csp = cspMatch ? cspMatch[1] : "";
const expectedCsp =
  "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
if (csp !== expectedCsp) {
  errors.push("CSP meno stretta della v1");
}
if (csp.includes("unsafe-inline") || csp.includes("unsafe-eval")) {
  errors.push("CSP contiene unsafe-inline o unsafe-eval");
}
if (!html.includes('name="referrer"')) errors.push("manca la referrer policy");
if (!html.includes('name="robots"') || !html.includes("noindex")) {
  errors.push("manca il meta robots noindex");
}
if (!html.includes('type="range"') || !html.includes('id="slider"')) {
  errors.push("manca lo slider input[type=range]");
}
if (!html.includes('id="btnHelp"') || !html.includes('aria-label="Come si usa"')) {
  errors.push("manca il pulsante Come si usa");
}
if (!html.includes('id="welcomeDlg"') || !html.includes('id="btnStart"')) {
  errors.push("manca la scheda di benvenuto");
}
if (!html.includes('id="caption"') || !html.includes("Cosa vedi")) {
  errors.push("manca la didascalia Cosa vedi");
}
if (!html.includes('id="sliderHint"') || !html.includes("Trascina")) {
  errors.push("manca il suggerimento del cursore");
}
if (
  !html.includes("Questa è la mappa dell'Iliade, come la racconta il tuo libro.") ||
  !html.includes("Trascina il cerchio in basso per andare avanti nei giorni.") ||
  !html.includes("Tocca un personaggio per sapere chi è.")
) {
  errors.push("testo di benvenuto incompleto");
}
if (/<script(?![^>]*\bsrc=)/i.test(html)) errors.push("script inline in index.html");
if (/fonts\.googleapis|fonts\.gstatic|google-analytics|googletagmanager/i.test(html)) {
  errors.push("riferimento di rete di terze parti in index.html");
}

const jsFiles = files.filter(
  (file) => file.endsWith(".js") && !file.includes("/tests/"),
);
for (const file of jsFiles) {
  const text = readFileSync(file, "utf8");
  if (/\binnerHTML\b/.test(text)) {
    errors.push(`innerHTML in ${file.slice(root.length + 1)}`);
  }
}

const cname = readFileSync(join(root, "CNAME"), "utf8").trim();
if (cname !== "iliade.barbera.me") errors.push(`CNAME inatteso: ${cname}`);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Controlli statici ok.");
