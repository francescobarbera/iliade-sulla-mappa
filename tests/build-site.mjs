import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "_site");
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
for (const name of ["index.html", "CNAME", ".nojekyll", "favicon.svg"]) {
  cpSync(join(root, name), join(site, name));
}
for (const name of ["css", "js", "data", "fonts"]) {
  cpSync(join(root, name), join(site, name), { recursive: true });
}
console.log("Sito statico pronto in _site.");
