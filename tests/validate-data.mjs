import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(join(root, "data/iliade.json"), "utf8"));

const errors = [];
const sourceOk = /^(p\. 7[2-5]|pp\. 7[2-5](, 7[2-5])*|pp\. 72–75)$/;

function needSource(entry, label) {
  if (!entry || typeof entry.source !== "string" || !sourceOk.test(entry.source)) {
    errors.push(`${label}: source mancante o non valida`);
  }
}

needSource(data.meta, "meta");

const characterIds = new Set();
for (const character of data.characters) {
  if (!character.id || characterIds.has(character.id)) {
    errors.push(`personaggio duplicato o senza id: ${character.id}`);
  }
  characterIds.add(character.id);
  needSource(character, `personaggio ${character.id}`);
  if (!character.name || !character.bio || !character.faction) {
    errors.push(`personaggio ${character.id}: campi obbligatori mancanti`);
  }
}

function checkPlaces(list, label) {
  const ids = new Set();
  for (const place of list) {
    if (!place.id || ids.has(place.id)) errors.push(`${label}: id luogo non valido`);
    ids.add(place.id);
    needSource(place, `${label} ${place.id}`);
    if (!place.name || !Array.isArray(place.desktop) || !Array.isArray(place.mobile)) {
      errors.push(`${label} ${place.id}: testo o posizione mancanti`);
    }
  }
}

checkPlaces(data.placesAegean, "luogo Egeo");
checkPlaces(data.placesTroy, "luogo Troia");

const stageIds = new Set();
if (!Array.isArray(data.stages) || data.stages.length !== 14) {
  errors.push("servono 14 tappe sulla linea del tempo");
}
for (const stage of data.stages || []) {
  if (!stage.id || stageIds.has(stage.id)) errors.push(`tappa: id non valido`);
  stageIds.add(stage.id);
  needSource(stage, `tappa ${stage.id}`);
  if (!stage.title || !Array.isArray(stage.lines) || !stage.lines.length) {
    errors.push(`tappa ${stage.id}: titolo o testo mancanti`);
  }
  if (typeof stage.caption !== "string" || !stage.caption.trim()) {
    errors.push(`tappa ${stage.id}: caption mancante`);
  }
  if (typeof stage.captionSource !== "string" || !stage.captionSource.trim()) {
    errors.push(`tappa ${stage.id}: captionSource mancante`);
  }
  needSource({ source: stage.captionSource }, `didascalia ${stage.id}`);
  if (
    typeof stage.caption === "string" &&
    stage.caption.trim().split(/[.!?]/).filter(Boolean).length > 2
  ) {
    errors.push(`tappa ${stage.id}: caption troppo lunga`);
  }
  if (typeof stage.t !== "number" || (stage.map !== 1 && stage.map !== 2)) {
    errors.push(`tappa ${stage.id}: tempo o mappa non validi`);
  }
  for (const id of Object.keys(stage.positions || {})) {
    if (!characterIds.has(id)) {
      errors.push(`tappa ${stage.id}: posizione di ${id} inesistente`);
    } else if (
      !Array.isArray(stage.positions[id]) ||
      stage.positions[id].length !== 4
    ) {
      errors.push(`tappa ${stage.id}: posizione di ${id} incompleta`);
    }
  }
  for (const id of stage.extra || []) {
    if (!characterIds.has(id))
      errors.push(`tappa ${stage.id}: extra ${id} inesistente`);
  }
  for (const id of stage.dead || []) {
    if (!characterIds.has(id)) errors.push(`tappa ${stage.id}: dead ${id} inesistente`);
  }
  if (stage.event) needSource(stage.event, `evento ${stage.id}`);
}

const expectedWhy = [
  "mela",
  "zeus",
  "elena",
  "guerra",
  "peste",
  "ira",
  "perdite",
  "patroclo",
  "vendetta",
  "dei",
  "restituzione",
];
if (!Array.isArray(data.whyLinks) || data.whyLinks.length !== 11) {
  errors.push("servono esattamente 11 collegamenti perché");
}
const whyIds = new Set();
for (const [index, link] of (data.whyLinks || []).entries()) {
  needSource(link, `collegamento ${link.id || index}`);
  if (!link.id || whyIds.has(link.id))
    errors.push(`collegamento ${index}: id non valido`);
  whyIds.add(link.id);
  if (link.id !== expectedWhy[index]) {
    errors.push(
      `collegamento ${index}: atteso ${expectedWhy[index]}, trovato ${link.id}`,
    );
  }
  if (!stageIds.has(link.to))
    errors.push(`collegamento ${link.id}: tappa ${link.to} inesistente`);
  if (!link.cause || !link.effect || !link.quote) {
    errors.push(`collegamento ${link.id}: causa, effetto o citazione mancanti`);
  }
}

const expectedAsk = ["paride", "achille", "patroclo", "priamo"];
if (!Array.isArray(data.questions) || data.questions.length !== 4) {
  errors.push("servono esattamente 4 domande");
}
const askIds = new Set();
for (const [index, question] of (data.questions || []).entries()) {
  needSource(question, `domanda ${question.id || index}`);
  if (!question.id || askIds.has(question.id)) {
    errors.push(`domanda ${index}: id non valido`);
  }
  askIds.add(question.id);
  if (question.id !== expectedAsk[index]) {
    errors.push(
      `domanda ${index}: atteso ${expectedAsk[index]}, trovato ${question.id}`,
    );
  }
  if (!stageIds.has(question.stage)) {
    errors.push(`domanda ${question.id}: tappa ${question.stage} inesistente`);
  }
  if (!question.question || !question.answer || !question.intro || !question.quote) {
    errors.push(`domanda ${question.id}: testo incompleto`);
  }
}

const blob = JSON.stringify(data).toLowerCase();
for (const banned of [
  "monte ida",
  "olimpo",
  "ftia",
  "itaca",
  "aulide",
  "peleo è padre",
  "padre di achille",
  "ecuba è madre di paride",
  "madre di paride",
  "morte di achille",
]) {
  if (blob.includes(banned)) {
    errors.push(`contenuto non verificato presente: ${banned}`);
  }
}

const priamo = data.characters.find((character) => character.id === "priamo");
const ecuba = data.characters.find((character) => character.id === "ecuba");
const nozze = data.stages.find((stage) => stage.id === "nozze");
if (!priamo?.bio.includes("re di Troia") || !priamo.bio.includes("padre di Paride")) {
  errors.push("Priamo deve essere re di Troia e padre di Paride");
}
if (!priamo?.bio.includes("Ettore")) {
  errors.push("Priamo deve essere padre di Ettore");
}
if (!ecuba?.bio.includes("regina") || !ecuba.bio.includes("genitore di Ettore")) {
  errors.push("Ecuba deve essere la regina e genitore di Ettore");
}
if (ecuba?.bio.toLowerCase().includes("paride")) {
  errors.push("Ecuba non deve essere collegata a Paride");
}
if (!nozze?.lines.join(" ").includes("matrimonio di Teti e Peleo")) {
  errors.push("la prima tappa deve nominare il matrimonio di Teti e Peleo");
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(
  `Dati validi: ${data.characters.length} personaggi, ${data.stages.length} tappe, ${data.whyLinks.length} collegamenti, ${data.questions.length} domande.`,
);
