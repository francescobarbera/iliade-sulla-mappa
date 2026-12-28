import { $, clear, el, icon, setPct, svgEl } from "./dom.js";
import { buildAegeanMap, buildTroyMap, eventIcon } from "./maps.js";

const state = {
  level: 1,
  stage: 1,
  filter: "tutti",
  ripasso: false,
  revealed: false,
  selected: null,
  place: null,
  expanded: false,
};

let data = null;
let characters = new Map();
let lastFocus = null;
let lastFocusHint = null;
let relSel = null;
let routeTimer = 0;
let troyTimer = 0;
let troyFadeTimer = 0;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

function stages() {
  return state.level === 1 ? data.stagesAegean : data.stagesTroy;
}

function current() {
  return stages()[state.stage - 1];
}

function factionLabel(character) {
  if (character.faction === "dei") return character.female ? "Dea" : "Dio";
  if (character.faction === "neutro") return "";
  const faction = data.factions[character.faction];
  return character.female ? faction.oneFem : faction.one;
}

function routeColor(level, faction) {
  if (level === 1) {
    if (faction === "achei") return "#DCE9F7";
    if (faction === "troiani") return "#FFD2C7";
    return "#FFE29A";
  }
  if (faction === "achei") return "#24578A";
  if (faction === "troiani") return "#A83B2B";
  return "#8A5E10";
}

function characterChip(id) {
  const character = characters.get(id);
  const chip = el("button", {
    type: "button",
    className: `pchip f-${character.faction}`,
    dataset: { char: id },
  });
  chip.append(
    el("span", { className: "av", "aria-hidden": "true", text: character.initials }),
    document.createTextNode(character.name),
  );
  if (character.faction !== "neutro") chip.append(icon(character.faction));
  return chip;
}

function renderMap(animate) {
  const stage = current();
  const layer1 = $("#layer1");
  const layer2 = $("#layer2");
  const layer = state.level === 1 ? layer1 : layer2;
  layer1.hidden = state.level !== 1;
  layer2.hidden = state.level !== 2;
  for (const currentLayer of [layer1, layer2]) {
    currentLayer
      .querySelectorAll(".place, .token, .event")
      .forEach((node) => node.remove());
  }

  const routes = layer.querySelector(state.level === 1 ? "#routes1" : "#routes2");
  clear(routes);
  for (const path of stage.paths || []) {
    const route = svgEl("path", {
      className: `route${animate ? " draw" : ""}`,
      d: path.d,
      stroke: routeColor(state.level, path.faction),
    });
    if (path.loop) route.setAttribute("stroke-width", "3.5");
    routes.append(route);
  }
  if (routeTimer) window.clearTimeout(routeTimer);
  if (animate && stage.paths && stage.paths.length) {
    const drawn = [...routes.querySelectorAll(".route")];
    routeTimer = window.setTimeout(() => {
      drawn.forEach((route) => route.classList.remove("draw"));
      routeTimer = 0;
    }, 1450);
  }

  const places = state.level === 1 ? data.placesAegean : data.placesTroy;
  for (const place of places) {
    const button = el("button", {
      type: "button",
      className: `place${place.labelPos ? ` ${place.labelPos}` : ""}`,
      dataset: { place: place.id },
      "aria-pressed": state.place === place.id ? "true" : "false",
      "aria-label": `Luogo: ${place.name}`,
    });
    setPct(button, place.x, place.y);
    const label = el("span", { className: "lbl" });
    label.append(el("span", { className: "full", text: place.name }));
    if (place.short)
      label.append(el("span", { className: "short", text: place.short }));
    button.append(el("span", { className: "dot", "aria-hidden": "true" }), label);
    layer.append(button);
  }

  for (const [id, [x, y]] of Object.entries(stage.positions || {})) {
    const character = characters.get(id);
    const labelPos = (stage.labels || {})[id];
    const button = el("button", {
      type: "button",
      className: `token f-${character.faction}${animate ? " tok-appear" : ""}${
        labelPos ? ` lbl-${labelPos}` : ""
      }`,
      dataset: { char: id },
      "aria-label": `${character.name}${
        character.faction !== "neutro" ? `, ${factionLabel(character)}` : ""
      }. Apri la scheda`,
    });
    if ((stage.dead || []).includes(id)) button.classList.add("dead");
    if (state.selected === id) button.classList.add("sel");
    if (state.filter !== "tutti" && character.faction !== state.filter) {
      button.classList.add("dim");
    }
    setPct(button, x, y);
    button.append(
      el("span", {
        className: "disc",
        "aria-hidden": "true",
        text: character.initials,
      }),
    );
    if (character.faction !== "neutro") {
      const sym = el("span", { className: "sym", "aria-hidden": "true" });
      const svg = svgEl("svg");
      svg.append(svgEl("use", { href: `#i-${character.faction}` }));
      sym.append(svg);
      button.append(sym);
    }
    button.append(
      el("span", { className: "nm", "aria-hidden": "true", text: character.name }),
    );
    layer.append(button);
  }

  for (const event of stage.events || []) {
    const node = el("div", { className: "event" });
    setPct(node, event.x, event.y);
    node.append(eventIcon(event.kind), el("span", { text: event.text }));
    layer.append(node);
  }

  $("#scalebadge").textContent =
    state.level === 1 ? "Egeo · Antefatto" : "Troia · 51 giorni";
  $("#mapwrap").setAttribute(
    "aria-label",
    state.level === 1 ? "Mappa dell'Egeo, antefatto" : "Mappa di Troia, i 51 giorni",
  );
}

function renderCard() {
  const stage = current();
  const card = $("#stagecard");
  card.classList.toggle("open", state.expanded);
  card.classList.toggle("warn", Boolean(stage.closing));
  clear(card);

  const head = el("div", { className: "stagehead" });
  head.append(
    el("span", { className: "badge", text: stage.badge }),
    el("span", {
      className: "stagecount",
      text: `${state.stage} di ${stages().length}`,
    }),
  );
  card.append(head);

  if (state.ripasso) {
    const quiz = el("div", { className: "quiz" });
    quiz.append(
      el("p", { className: "kicker quiz-kicker", text: "Domanda lampo" }),
      el("p", { className: "q", text: stage.quiz }),
    );
    const reveal = el("button", {
      type: "button",
      className: "btn primary",
      id: "reveal",
      "aria-expanded": state.revealed ? "true" : "false",
      "aria-controls": "answer",
      text: state.revealed ? "Nascondi risposta" : "Mostra risposta",
    });
    const answer = el("div", { className: "a", id: "answer" });
    if (!state.revealed) answer.hidden = true;
    const list = el("ul", { className: "lines" });
    list.append(el("li", { text: stage.quizAnswer }));
    answer.append(el("p", { text: stage.title }), list);
    quiz.append(reveal, answer);
    card.append(quiz);
  }
  card.append(el("h2", { text: stage.title }));

  if (!state.ripasso) {
    const expand = el("button", {
      type: "button",
      className: "expand",
      id: "expand",
      "aria-expanded": state.expanded ? "true" : "false",
      text: state.expanded ? "Riduci ▴" : "Mostra dettagli ▾",
    });
    card.append(expand);
  }

  const details = el("div", { className: "details" });
  if (state.ripasso) details.hidden = true;
  if (!state.ripasso) {
    const list = el("ul", { className: "lines" });
    for (const line of stage.lines) list.append(el("li", { text: line }));
    details.append(list);
  }
  const ids = Object.keys(stage.positions || {});
  if (ids.length) {
    details.append(
      el("p", { className: "kicker", text: "Personaggi in questa tappa" }),
    );
    const chips = el("div", { className: "chips" });
    for (const id of ids) chips.append(characterChip(id));
    details.append(chips);
  }
  card.append(details);

  if (state.level === 1 && state.stage === data.stagesAegean.length) {
    const enter = el("div", { className: "enter" });
    enter.append(
      el("button", {
        type: "button",
        className: "btn primary",
        id: "enterTroy",
        text: "Entra a Troia (i 51 giorni) →",
      }),
    );
    card.append(enter);
  }
  if (state.level === 2 && state.stage === data.stagesTroy.length - 1) {
    const enter = el("div", { className: "enter" });
    enter.append(
      el("button", {
        type: "button",
        className: "btn",
        id: "toClose",
        text: "Vai al box finale →",
      }),
    );
    card.append(enter);
  }
}

function renderTicks() {
  const ticks = $("#ticks");
  clear(ticks);
  stages().forEach((stage, index) => {
    const n = index + 1;
    const button = el("button", {
      type: "button",
      className: `tick${n < state.stage ? " done" : ""}${stage.closing ? " closing" : ""}`,
      dataset: { stage: String(n) },
      "aria-label": `${stage.badge}${stage.closing ? "" : `: ${stage.title}`}`,
    });
    if (n === state.stage) button.setAttribute("aria-current", "step");
    const label = el("span", { className: "l", "aria-hidden": "true" });
    label.append(el("b", { text: stage.tick[0] }));
    if (stage.tick[1])
      label.append(el("span", { className: "bk", text: stage.tick[1] }));
    button.append(
      el("span", {
        className: "t",
        "aria-hidden": "true",
        text: stage.closing ? "!" : String(n),
      }),
      label,
    );
    ticks.append(button);
  });
  $("#prev").disabled = state.level === 1 && state.stage === 1;
  $("#next").disabled = state.level === 2 && state.stage === data.stagesTroy.length;
  $("#lv1").setAttribute("aria-pressed", state.level === 1 ? "true" : "false");
  $("#lv2").setAttribute("aria-pressed", state.level === 2 ? "true" : "false");
  const active = ticks.querySelector('[aria-current="step"]');
  if (active) {
    active.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: reduceMotion.matches ? "auto" : "smooth",
    });
  }
}

function renderPlace() {
  const box = $("#placeinfo");
  if (!state.place) {
    box.hidden = true;
    clear(box);
    return;
  }
  const place = [...data.placesAegean, ...data.placesTroy].find(
    (item) => item.id === state.place,
  );
  if (!place) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  clear(box);
  box.append(el("h3", { text: place.name }), el("p", { text: place.description }));
  if (place.who && place.who.length) {
    const chips = el("div", { className: "chips" });
    chips.style.marginTop = "10px";
    for (const id of place.who) chips.append(characterChip(id));
    box.append(chips);
  }
  const close = el("button", {
    type: "button",
    className: "btn",
    id: "closePlace",
    text: "Chiudi",
  });
  close.style.marginTop = "10px";
  box.append(close);
}

function renderAll(animate) {
  renderMap(animate);
  renderCard();
  renderTicks();
  renderPlace();
}

function announce() {
  const stage = current();
  $("#live").textContent =
    `${stage.badge}. ${state.ripasso ? "Domanda di ripasso." : stage.title}`;
}

function cancelTroyTransition() {
  if (troyTimer) window.clearTimeout(troyTimer);
  if (troyFadeTimer) window.clearTimeout(troyFadeTimer);
  troyTimer = 0;
  troyFadeTimer = 0;
  const layer1 = $("#layer1");
  if (layer1) {
    layer1.style.transition = "";
    layer1.style.transform = "";
  }
}

function go(level, stage, animate, keepTransition = false) {
  if (!keepTransition) cancelTroyTransition();
  state.level = level;
  const max = (level === 1 ? data.stagesAegean : data.stagesTroy).length;
  state.stage = Math.max(1, Math.min(stage, max));
  state.revealed = false;
  state.place = null;
  state.selected = null;
  renderAll(animate);
  announce();
}

function enterTroy() {
  cancelTroyTransition();
  if (reduceMotion.matches) {
    go(2, 1, true);
    return;
  }
  const wrap = $("#mapwrap").getBoundingClientRect();
  const scale = 3.2;
  const tx = wrap.width / 2 - (812 / 1000) * wrap.width * scale;
  const ty = wrap.height / 2 - (248 / 720) * wrap.height * scale;
  const layer1 = $("#layer1");
  layer1.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
  troyTimer = window.setTimeout(() => {
    troyTimer = 0;
    go(2, 1, true, true);
    const layer2 = $("#layer2");
    layer2.style.transition = "none";
    layer2.style.opacity = "0";
    requestAnimationFrame(() => {
      layer2.style.transition = "opacity .6s ease";
      layer2.style.opacity = "1";
    });
    troyFadeTimer = window.setTimeout(() => {
      troyFadeTimer = 0;
      layer1.style.transition = "none";
      layer1.style.transform = "";
      requestAnimationFrame(() => {
        layer1.style.transition = "";
      });
    }, 650);
  }, 1300);
}

function next() {
  if (state.level === 1) {
    if (state.stage < data.stagesAegean.length) go(1, state.stage + 1, true);
    else enterTroy();
  } else if (state.stage < data.stagesTroy.length) {
    go(2, state.stage + 1, true);
  }
}

function prev() {
  if (state.stage > 1) go(state.level, state.stage - 1, false);
  else if (state.level === 2) go(1, data.stagesAegean.length, false);
}

function appearances(id) {
  const out = [];
  [
    [1, data.stagesAegean],
    [2, data.stagesTroy],
  ].forEach(([level, list]) => {
    list.forEach((stage, index) => {
      if (stage.positions && stage.positions[id]) {
        out.push({
          level,
          n: index + 1,
          label: level === 1 ? `Antefatto · Tappa ${index + 1}` : stage.badge,
        });
      }
    });
  });
  return out;
}

function whereIs(id) {
  const stage = current();
  if (stage.where && stage.where[id]) return stage.where[id];
  if (stage.closing) return "Il racconto dell'Iliade è finito.";
  return "Non compare in questa tappa.";
}

function rememberFocus(node) {
  lastFocus = node;
  lastFocusHint = node
    ? {
        id: node.id || "",
        char: node.dataset ? node.dataset.char || "" : "",
        place: node.dataset ? node.dataset.place || "" : "",
      }
    : null;
}

function restoreFocus() {
  const hidden = (node) => Boolean(node && node.closest("[hidden]"));
  if (lastFocus && document.contains(lastFocus) && !hidden(lastFocus)) {
    lastFocus.focus();
    return;
  }
  if (!lastFocusHint) return;
  let next = null;
  if (lastFocusHint.id) next = document.getElementById(lastFocusHint.id);
  if (!next && lastFocusHint.char) {
    next =
      document.querySelector(`.token[data-char="${lastFocusHint.char}"]`) ||
      document.querySelector(`.pchip[data-char="${lastFocusHint.char}"]`);
  }
  if (!next && lastFocusHint.place) {
    next = document.querySelector(`.place[data-place="${lastFocusHint.place}"]`);
  }
  if (next && !hidden(next)) next.focus();
  else $("#btnPers")?.focus();
}

function showOverlay(selector, dialog) {
  const overlay = $(selector);
  if (overlay.hidden && (!lastFocus || !document.contains(lastFocus))) {
    rememberFocus(document.activeElement);
  }
  overlay.hidden = false;
  const close = dialog.querySelector(".close");
  if (close) close.focus();
}

function closeOverlay(selector) {
  const overlay = $(selector);
  if (overlay.hidden) return;
  overlay.hidden = true;
  if (selector === "#ovChar") {
    state.selected = null;
    renderMap(false);
  }
  restoreFocus();
}

function anyOverlay() {
  return ["#ovChar", "#ovRel", "#ovPers"].find((selector) => !$(selector).hidden);
}

function openChar(id) {
  const character = characters.get(id);
  if (!character) return;
  state.selected = id;
  const dialog = $("#dlgChar");
  dialog.className = `dialog f-${character.faction}`;
  clear(dialog);
  dialog.append(
    el("button", {
      type: "button",
      className: "close",
      "data-close": "",
      "aria-label": "Chiudi la scheda",
      text: "×",
    }),
  );
  const head = el("div", { className: "charhead" });
  const text = el("div");
  text.append(el("h2", { id: "charTitle", text: character.name }));
  if (character.faction !== "neutro") {
    const fac = el("span", { className: `fac f-${character.faction}` });
    fac.append(
      icon(character.faction),
      document.createTextNode(factionLabel(character)),
    );
    text.append(fac);
  }
  head.append(
    el("div", { className: "big", "aria-hidden": "true", text: character.initials }),
    text,
  );
  dialog.append(head);
  if (character.city) {
    dialog.append(el("h3", { text: "Città" }), el("p", { text: character.city }));
  }
  dialog.append(el("h3", { text: "Chi è" }), el("p", { text: character.bio }));
  dialog.append(el("h3", { text: "Dov'è in questa tappa" }));
  const here = el("p", { className: "here" });
  here.append(
    el("b", { text: current().badge }),
    document.createTextNode(` · ${whereIs(id)}`),
  );
  dialog.append(here);

  const rels = data.relations.filter((rel) => rel.a === id || rel.b === id);
  dialog.append(el("h3", { text: "Legami" }));
  if (rels.length) {
    const list = el("div", { className: "rellist" });
    for (const rel of rels) {
      const otherId = rel.a === id ? rel.b : rel.a;
      const label = rel.a === id ? rel.fromA : rel.fromB;
      const other = characters.get(otherId);
      const chip = el("button", {
        type: "button",
        className: "relchip",
        dataset: { char: otherId },
      });
      chip.append(el("b", { text: other.name }), el("small", { text: label }));
      list.append(chip);
    }
    dialog.append(list);
  } else {
    dialog.append(
      el("p", { text: "Nessun legame indicato nel libro per queste pagine." }),
    );
  }

  const apps = appearances(id);
  dialog.append(el("h3", { text: "Tappe in cui compare" }));
  if (apps.length) {
    const chips = el("div", { className: "chips" });
    for (const app of apps) {
      const jump = el("button", {
        type: "button",
        className: "stagejump",
        dataset: { lv: String(app.level), st: String(app.n) },
        text: app.label,
      });
      if (app.level === state.level && app.n === state.stage) {
        jump.setAttribute("aria-current", "true");
      }
      chips.append(jump);
    }
    dialog.append(chips);
  } else {
    dialog.append(
      el("p", { text: "Compare nell'elenco dei personaggi e nelle relazioni." }),
    );
  }
  showOverlay("#ovChar", dialog);
  renderMap(false);
}

function relLinks(id) {
  return data.relations.filter((rel) => rel.a === id || rel.b === id);
}

function screenBoxes(wrap) {
  const nodes = [
    ...wrap.querySelectorAll(".relnode"),
    ...[...wrap.querySelectorAll("svg text")].filter(
      (node) => !node.closest("g.rel-label"),
    ),
  ];
  return nodes.map((node) => {
    const box = node.getBoundingClientRect();
    return {
      left: box.left - 4,
      top: box.top - 4,
      right: box.right + 4,
      bottom: box.bottom + 4,
    };
  });
}

function rectsOverlap(a, b) {
  return !(
    a.right <= b.left ||
    a.left >= b.right ||
    a.bottom <= b.top ||
    a.top >= b.bottom
  );
}

function svgPointToScreen(svg, x, y) {
  const point = svg.createSVGPoint();
  point.x = x;
  point.y = y;
  const screen = point.matrixTransform(svg.getScreenCTM());
  return screen;
}

function placeLabel(svg, a, b, text, occupied) {
  const width = Math.max(56, text.length * 8.2 + 18);
  const height = 28;
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const candidates = [];
  for (const dist of [0, 24, 40, 56, 74, 96, 120]) {
    candidates.push([mx + px * dist, my + py * dist]);
    candidates.push([mx - px * dist, my - py * dist]);
  }
  for (const t of [0.28, 0.72, 0.18, 0.82, 0.5]) {
    candidates.push([a[0] + dx * t, a[1] + dy * t]);
  }
  const ctm = svg.getScreenCTM();
  const scaleX = ctm ? Math.hypot(ctm.a, ctm.b) : 1;
  const scaleY = ctm ? Math.hypot(ctm.c, ctm.d) : 1;
  for (const [x, y] of candidates) {
    if (x < 28 || x > 972 || y < 20 || y > 620) continue;
    const screen = svgPointToScreen(svg, x, y);
    const box = {
      left: screen.x - (width * scaleX) / 2,
      right: screen.x + (width * scaleX) / 2,
      top: screen.y - (height * scaleY) / 2,
      bottom: screen.y + (height * scaleY) / 2,
    };
    if (occupied.some((other) => rectsOverlap(box, other))) continue;
    occupied.push(box);
    return { x, y, w: width };
  }
  return null;
}

function island(title, ids) {
  const section = el("section", { className: "island" });
  section.append(el("h3", { text: title }));
  const chips = el("div", { className: "chips" });
  for (const id of ids) {
    const character = characters.get(id);
    const chip = el("button", {
      type: "button",
      className: `pchip f-${character.faction}`,
      dataset: { rel: id },
      "aria-pressed": relSel === id ? "true" : "false",
    });
    chip.append(
      el("span", { className: "av", "aria-hidden": "true", text: character.initials }),
      document.createTextNode(character.name),
    );
    chips.append(chip);
  }
  section.append(chips);
  if (relSel && ids.includes(relSel)) {
    const links = el("div", { className: "moblinks" });
    for (const rel of relLinks(relSel)) {
      const otherId = rel.a === relSel ? rel.b : rel.a;
      const label = rel.a === relSel ? rel.fromA : rel.fromB;
      const row = el("div", { className: "moblink" });
      row.append(el("span", { className: "lab", text: label }), characterChip(otherId));
      links.append(row);
    }
    section.append(links);
  }
  return section;
}

function renderRel() {
  const dialog = $("#dlgRel");
  clear(dialog);
  dialog.append(
    el("button", {
      type: "button",
      className: "close",
      "data-close": "",
      "aria-label": "Chiudi le relazioni",
      text: "×",
    }),
    el("h2", { id: "relTitle", text: "Relazioni tra i personaggi" }),
  );
  const hint = el("p", { className: "relhint" });
  if (relSel) {
    hint.append(
      document.createTextNode("Legami di "),
      el("b", { text: characters.get(relSel).name }),
      document.createTextNode(". Scegli un altro personaggio per cambiare."),
    );
  } else {
    hint.textContent = "Scegli un personaggio: si illuminano solo i suoi legami.";
  }
  dialog.append(hint);

  const wrap = el("div", { className: "relwrap" });
  const svg = svgEl("svg", {
    viewBox: "0 0 1000 640",
    "aria-hidden": "true",
    preserveAspectRatio: "none",
  });
  svg.append(
    svgEl("ellipse", {
      cx: "200",
      cy: "300",
      rx: "190",
      ry: "255",
      fill: "#E3EBF4",
      stroke: "#24578A",
      "stroke-width": "2",
      "stroke-dasharray": "8 7",
    }),
    svgEl("ellipse", {
      cx: "535",
      cy: "150",
      rx: "180",
      ry: "125",
      fill: "#FDF5DF",
      stroke: "#7A5410",
      "stroke-width": "2",
      "stroke-dasharray": "8 7",
    }),
    svgEl("ellipse", {
      cx: "835",
      cy: "320",
      rx: "160",
      ry: "230",
      fill: "#F6E3DE",
      stroke: "#A83B2B",
      "stroke-width": "2",
      "stroke-dasharray": "8 7",
    }),
  );
  const titles = svgEl("g", {
    "font-family": "Fraunces, Georgia, serif",
    "font-weight": "600",
    "font-size": "26",
  });
  for (const [x, y, fill, text] of [
    [200, 590, "#24578A", "Achei"],
    [545, 600, "#6B4A0E", "Dèi"],
    [835, 590, "#A83B2B", "Troiani"],
  ]) {
    const node = svgEl("text", {
      x: String(x),
      y: String(y),
      "text-anchor": "middle",
      fill,
    });
    node.textContent = text;
    titles.append(node);
  }
  svg.append(titles);

  const legend = el("div", { className: "rellegend" });
  const pendingLabels = [];
  if (relSel) {
    for (const rel of relLinks(relSel)) {
      const a = data.relationLayout[rel.a];
      const b = data.relationLayout[rel.b];
      if (!a || !b) continue;
      const label = rel.a === relSel ? rel.fromA : rel.fromB;
      svg.append(
        svgEl("line", {
          x1: String(a[0]),
          y1: String(a[1]),
          x2: String(b[0]),
          y2: String(b[1]),
          stroke: "#231F1D",
          "stroke-width": "2.5",
        }),
      );
      pendingLabels.push({ a, b, label, other: rel.a === relSel ? rel.b : rel.a });
    }
  }
  wrap.append(svg);

  const linked = new Set([relSel]);
  if (relSel) {
    for (const rel of relLinks(relSel)) {
      linked.add(rel.a);
      linked.add(rel.b);
    }
  }
  for (const [id, [x, y]] of Object.entries(data.relationLayout)) {
    const character = characters.get(id);
    const dim = Boolean(relSel) && !linked.has(id);
    const button = el("button", {
      type: "button",
      className: `relnode f-${character.faction}${dim ? " dim" : ""}${relSel === id ? " on" : ""}`,
      dataset: { rel: id },
      "aria-pressed": relSel === id ? "true" : "false",
    });
    button.style.left = `${(x / 1000) * 100}%`;
    button.style.top = `${(y / 640) * 100}%`;
    button.append(
      el("span", { className: "av", "aria-hidden": "true", text: character.initials }),
      document.createTextNode(character.name),
    );
    wrap.append(button);
  }
  dialog.append(wrap);
  if (relSel) {
    for (const item of pendingLabels) {
      legend.append(
        el("span", {
          text: `${characters.get(item.other).name}: ${item.label}`,
        }),
      );
    }
    dialog.append(legend);
  }

  const mobile = el("div", { className: "relmobile" });
  for (const [title, faction] of [
    ["Dèi", "dei"],
    ["Achei", "achei"],
    ["Troiani", "troiani"],
    ["Altri", "neutro"],
  ]) {
    mobile.append(
      island(
        title,
        data.characters
          .filter((character) => character.faction === faction)
          .map((character) => character.id),
      ),
    );
  }
  dialog.append(mobile);
  dialog.append(el("p", { className: "relhint", text: "Eris lancia la mela d'oro." }));
  if (relSel) {
    dialog.append(
      el("button", {
        type: "button",
        className: "btn",
        dataset: { char: relSel },
        text: `Apri la scheda di ${characters.get(relSel).name}`,
      }),
    );
  }
}

function layoutRelationLabels() {
  const wrap = $("#dlgRel .relwrap");
  const svg = wrap && wrap.querySelector("svg");
  if (!wrap || !svg || !relSel || wrap.clientWidth === 0) return;
  svg.querySelectorAll("g.rel-label").forEach((node) => node.remove());
  const occupied = screenBoxes(wrap);
  const drawnPairs = new Set();
  for (const rel of relLinks(relSel)) {
    const pair = [rel.a, rel.b].sort().join("-");
    if (drawnPairs.has(pair)) continue;
    drawnPairs.add(pair);
    const a = data.relationLayout[rel.a];
    const b = data.relationLayout[rel.b];
    if (!a || !b) continue;
    const label = rel.a === relSel ? rel.fromA : rel.fromB;
    const placed = placeLabel(svg, a, b, label, occupied);
    if (!placed) continue;
    const group = svgEl("g", { className: "rel-label" });
    group.append(
      svgEl("rect", {
        x: String(placed.x - placed.w / 2),
        y: String(placed.y - 14),
        width: String(placed.w),
        height: "28",
        rx: "14",
        fill: "#FFFBF3",
        stroke: "#8A6A32",
      }),
    );
    const text = svgEl("text", {
      x: String(placed.x),
      y: String(placed.y + 6),
      "text-anchor": "middle",
      "font-family": "Plus Jakarta Sans, sans-serif",
      "font-size": "16",
      "font-weight": "700",
      fill: "#231F1D",
    });
    text.textContent = label;
    group.append(text);
    svg.append(group);
  }
}

function openRel(sel) {
  relSel = sel && characters.has(sel) ? sel : null;
  renderRel();
  showOverlay("#ovRel", $("#dlgRel"));
  layoutRelationLabels();
}

function openPers() {
  const dialog = $("#dlgPers");
  clear(dialog);
  dialog.append(
    el("button", {
      type: "button",
      className: "close",
      "data-close": "",
      "aria-label": "Chiudi l'elenco",
      text: "×",
    }),
    el("h2", { id: "persTitle", text: "Personaggi" }),
  );
  for (const [title, faction] of [
    ["Achei", "achei"],
    ["Troiani", "troiani"],
    ["Dèi", "dei"],
    ["Altri", "neutro"],
  ]) {
    dialog.append(el("h3", { text: title }));
    const list = el("div", { className: "plist" });
    for (const character of data.characters) {
      if (character.faction === faction) list.append(characterChip(character.id));
    }
    dialog.append(list);
  }
  showOverlay("#ovPers", dialog);
}

function onClick(event) {
  const button = event.target.closest("button");
  if (!button) {
    if (event.target.classList && event.target.classList.contains("overlay")) {
      closeOverlay(`#${event.target.id}`);
    }
    return;
  }
  if (button.dataset.close !== undefined) {
    closeOverlay(`#${button.closest(".overlay").id}`);
    return;
  }
  if (button.dataset.char) {
    const overlay = button.closest(".overlay");
    if (overlay && overlay.id !== "ovChar") {
      rememberFocus(overlay.id === "ovPers" ? $("#btnPers") : $("#btnRel"));
      overlay.hidden = true;
    } else {
      rememberFocus(button);
    }
    openChar(button.dataset.char);
    return;
  }
  if (button.dataset.rel) {
    relSel = relSel === button.dataset.rel ? null : button.dataset.rel;
    renderRel();
    layoutRelationLabels();
    const again = [
      ...document.querySelectorAll(`#dlgRel [data-rel="${button.dataset.rel}"]`),
    ].find((node) => node.offsetParent);
    if (again) again.focus();
    return;
  }
  if (button.dataset.place) {
    const placeId = button.dataset.place;
    state.place = state.place === placeId ? null : placeId;
    renderMap(false);
    renderPlace();
    document.querySelector(`.place[data-place="${placeId}"]`)?.focus();
    return;
  }
  if (button.dataset.stage) {
    const n = Number(button.dataset.stage);
    go(state.level, n, n > state.stage);
    return;
  }
  if (button.dataset.lv) {
    closeOverlay("#ovChar");
    go(Number(button.dataset.lv), Number(button.dataset.st), false);
    return;
  }
  if (button.dataset.f) {
    state.filter = button.dataset.f;
    document.querySelectorAll(".filters .chip").forEach((chip) => {
      chip.setAttribute(
        "aria-pressed",
        chip.dataset.f === state.filter ? "true" : "false",
      );
    });
    renderMap(false);
    return;
  }
  switch (button.id) {
    case "lv1":
      if (state.level !== 1) go(1, 1, false);
      break;
    case "lv2":
      if (state.level !== 2) go(2, 1, false);
      break;
    case "next":
      next();
      break;
    case "prev":
      prev();
      break;
    case "enterTroy":
      enterTroy();
      break;
    case "toClose":
      go(2, data.stagesTroy.length, false);
      break;
    case "btnRel":
      openRel(null);
      break;
    case "btnPers":
      openPers();
      break;
    case "btnRip":
      state.ripasso = !state.ripasso;
      state.revealed = false;
      button.setAttribute("aria-checked", state.ripasso ? "true" : "false");
      renderCard();
      break;
    case "reveal":
      state.revealed = !state.revealed;
      renderCard();
      $("#reveal")?.focus();
      break;
    case "expand":
      state.expanded = !state.expanded;
      renderCard();
      $("#expand")?.focus();
      break;
    case "closePlace":
      state.place = null;
      renderMap(false);
      renderPlace();
      break;
    default:
      break;
  }
}

function onKey(event) {
  const overlay = anyOverlay();
  if (event.key === "Escape" && overlay) {
    closeOverlay(overlay);
    return;
  }
  if (event.key === "Tab" && overlay) {
    const focusable = [
      ...$(overlay).querySelectorAll("button, [href], input, [tabindex]"),
    ].filter((node) => node.offsetParent !== null && node.tabIndex !== -1);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      last.focus();
      event.preventDefault();
    } else if (!event.shiftKey && document.activeElement === last) {
      first.focus();
      event.preventDefault();
    }
    return;
  }
  if (overlay) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  if (event.key === "ArrowRight") {
    next();
    event.preventDefault();
  }
  if (event.key === "ArrowLeft") {
    prev();
    event.preventDefault();
  }
}

async function init() {
  const response = await fetch("./data/iliade.json");
  if (!response.ok) throw new Error("Impossibile caricare i dati.");
  data = await response.json();
  characters = new Map(data.characters.map((character) => [character.id, character]));
  $("#layer1").append(buildAegeanMap());
  $("#layer2").append(buildTroyMap());
  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", () => {
    if (!$("#ovRel").hidden) layoutRelationLabels();
  });

  const params = new URLSearchParams(location.search);
  const level = params.get("level") === "2" ? 2 : 1;
  let stage = Number.parseInt(params.get("stage") || "1", 10);
  if (Number.isNaN(stage)) stage = 1;
  if (params.get("stage") === "fine") stage = data.stagesTroy.length;
  state.ripasso = params.get("ripasso") === "1";
  $("#btnRip").setAttribute("aria-checked", state.ripasso ? "true" : "false");
  if (params.get("expand") === "1") state.expanded = true;
  go(level, stage, false);
  const card = params.get("card");
  if (card && characters.has(card)) openChar(card);
  else if (params.get("pers") === "1") openPers();
  else if (params.get("rel") === "1") openRel(params.get("sel"));
  if (params.get("risposta") === "1" && state.ripasso) {
    state.revealed = true;
    renderCard();
  }
}

init().catch((error) => {
  const live = $("#live");
  if (live) live.textContent = "Non è stato possibile avviare l'atlante.";
  console.error(error);
});
