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

const relationPairs = new Set();
for (const [index, rel] of data.relations.entries()) {
  needSource(rel, `relazione ${index}`);
  if (!characterIds.has(rel.a) || !characterIds.has(rel.b)) {
    errors.push(`relazione ${index}: id inesistente (${rel.a}, ${rel.b})`);
  }
  if (!rel.fromA || !rel.fromB) errors.push(`relazione ${index}: etichette mancanti`);
  const pair = [rel.a, rel.b].sort().join("-");
  if (relationPairs.has(pair)) errors.push(`relazione duplicata: ${pair}`);
  relationPairs.add(pair);
}

function checkPlaces(list, label) {
  const ids = new Set();
  for (const place of list) {
    if (!place.id || ids.has(place.id)) errors.push(`${label}: id luogo non valido`);
    ids.add(place.id);
    needSource(place, `${label} ${place.id}`);
    if (!place.name || !place.description)
      errors.push(`${label} ${place.id}: testo mancante`);
    for (const who of place.who || []) {
      if (!characterIds.has(who))
        errors.push(`${label} ${place.id}: personaggio ${who} inesistente`);
    }
  }
}

checkPlaces(data.placesAegean, "luogo Egeo");
checkPlaces(data.placesTroy, "luogo Troia");

function checkStages(list, label) {
  const ids = new Set();
  for (const stage of list) {
    if (!stage.id || ids.has(stage.id)) errors.push(`${label}: id tappa non valido`);
    ids.add(stage.id);
    needSource(stage, `${label} ${stage.id}`);
    if (
      !stage.title ||
      !stage.quiz ||
      !stage.quizAnswer ||
      !Array.isArray(stage.lines)
    ) {
      errors.push(`${label} ${stage.id}: titolo, testo o quiz mancanti`);
    }
    if (!stage.quizAnswer.trim())
      errors.push(`${label} ${stage.id}: risposta quiz vuota`);
    for (const id of Object.keys(stage.positions || {})) {
      if (!characterIds.has(id))
        errors.push(`${label} ${stage.id}: posizione di ${id} inesistente`);
    }
    for (const id of Object.keys(stage.where || {})) {
      if (!characterIds.has(id))
        errors.push(`${label} ${stage.id}: where di ${id} inesistente`);
    }
    for (const id of stage.dead || []) {
      if (!characterIds.has(id))
        errors.push(`${label} ${stage.id}: dead ${id} inesistente`);
    }
  }
}

checkStages(data.stagesAegean, "tappa Egeo");
checkStages(data.stagesTroy, "tappa Troia");

for (const id of Object.keys(data.relationLayout)) {
  if (!characterIds.has(id)) errors.push(`layout relazioni: ${id} inesistente`);
}
for (const id of characterIds) {
  if (!data.relationLayout[id]) errors.push(`layout relazioni: manca ${id}`);
}

const blob = JSON.stringify(data).toLowerCase();
for (const banned of [
  "monte ida",
  "cavallo di troia e la morte",
  "ftia: la città di achille",
]) {
  if (blob.includes(banned))
    errors.push(`contenuto non verificato presente: ${banned}`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log(
  `Dati validi: ${data.characters.length} personaggi, ${data.relations.length} relazioni, ${
    data.stagesAegean.length + data.stagesTroy.length
  } tappe.`,
);
