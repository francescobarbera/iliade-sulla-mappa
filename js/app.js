import { $, clear, el, icon, svgEl } from "./dom.js";
import { drawMap, drawRoutes, eventIcon } from "./maps.js";

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const desktopMQ = window.matchMedia("(min-width:800px) and (min-height:501px)");

const state = {
  t: -4,
  visual: -4,
  ask: null,
  revealed: false,
  done: new Set(),
  panel: null,
  char: null,
  whyDismissed: false,
  forcedWhy: null,
  trigger: null,
  welcome: false,
};

const STORE_WELCOME = "iliade-welcome";
const STORE_HINT = "iliade-slider-hint";

let data = null;
let characters = new Map();
let W = window.innerWidth;
let H = window.innerHeight;
let desk = false;
let frame = { x: 0, y: 0, w: 390, h: 600 };
let raf = 0;
let dragging = false;
let dragLock = false;
let shownInitial = false;
let lastPanelStage = -1;
let announceTimer = 0;
let charBack = "details";
let mapKey = "";
const tokenEls = new Map();

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function f1(n) {
  return Math.round(n * 10) / 10;
}

function stages() {
  return data.stages;
}

function idxAt(t) {
  let i = 0;
  const list = stages();
  for (let k = 0; k < list.length; k += 1) {
    if (list[k].t <= t + 1e-7) i = k;
  }
  return i;
}

function si(id) {
  return stages().findIndex((stage) => stage.id === id);
}

function xy(pos) {
  return desk ? [pos[0], pos[1]] : [pos[2], pos[3]];
}

function px(x, y) {
  return [frame.x + (x / 100) * frame.w, frame.y + (y / 100) * frame.h];
}

function P(pos) {
  return px(...xy(pos));
}

function pending() {
  return state.ask && !state.revealed ? state.ask : null;
}

function displayTime() {
  if (pending()) {
    const i = si(pending().stage);
    return i > 0 && stages()[i - 1].map === stages()[i].map
      ? stages()[i - 1].t
      : stages()[i].t;
  }
  return state.visual;
}

function toV(t) {
  if (t <= 0) return ((t + 4) / 4) * 0.23;
  if (t < 1) return lerp(0.23, 0.28, t);
  if (t <= 51) return 0.28 + ((t - 1) / 50) * 0.67;
  return lerp(0.95, 1, t - 51);
}

function fromV(v) {
  v = clamp(v, 0, 1);
  if (v <= 0.23) return lerp(-4, 0, v / 0.23);
  if (v < 0.28) return lerp(0, 1, (v - 0.23) / 0.05);
  if (v <= 0.95) return lerp(1, 51, (v - 0.28) / 0.67);
  return lerp(51, 52, (v - 0.95) / 0.05);
}

function timeLabel(t = state.t) {
  if (t < 1) return "Antefatto";
  if (t > 51) return "Fine dell'Iliade";
  return `Giorno ${clamp(Math.round(t), 1, 51)} di 51`;
}

function currentIndex() {
  return idxAt(state.t);
}

function valueText() {
  const i = currentIndex();
  const stage = stages()[i];
  let label = timeLabel();
  if (stage.books && state.t >= 1) label += ` – ${stage.books}`;
  if (stage.map === 1) label += ` – Tappa ${i + 1} di 5`;
  label += ` – ${pending() ? "Domanda" : stage.title}`;
  return label;
}

function pageLabel(source) {
  return source.replace(/^pp\.\s*/, "pp. ").replace(/^p\.\s*/, "p. ");
}

function pageBadge(source) {
  return el("span", { className: "pg", text: pageLabel(source) });
}

function readStore(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage may be unavailable */
  }
}

function hintDone() {
  return readStore(STORE_HINT) === "done";
}

function dismissHint() {
  if (hintDone()) return;
  writeStore(STORE_HINT, "done");
  const hint = $("#sliderHint");
  if (hint) hint.hidden = true;
}

function anteBox() {
  return {
    x: frame.x + frame.w * (desk ? 0.33 : 0.12),
    y: frame.y + frame.h * (desk ? 0.12 : 0.1),
    w: frame.w * (desk ? 0.34 : 0.78),
    h: frame.h * (desk ? 0.62 : 0.64),
  };
}

function anteVisible(t = displayTime()) {
  return stages()[idxAt(t)].map === 1 && t < -1;
}

function closeButton(label) {
  const button = el("button", {
    type: "button",
    className: "close",
    dataset: { action: "close" },
    "aria-label": label,
  });
  const svg = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
  svg.append(svgEl("use", { href: "#i-close" }));
  button.append(svg);
  return button;
}

function entryPos(i, id) {
  const a = stages()[i];
  const b = stages()[i + 1];
  if (a.positions[id]) return a.positions[id];
  if (b.id === "riscatto" && id === "priamo") return [80, 43, 69, 21];
  if (b.id === "ira" && id === "achille") return [29, 30, 39, 47];
  if (b.id === "patroclo" && id === "troiani") return [80, 43, 69, 21];
  if (b.id === "doni" && id === "ettore") return [80, 43, 69, 21];
  return b.positions[id];
}

function routePoint(a, b, t, map) {
  let x = lerp(a[0], b[0], t);
  let y = lerp(a[1], b[1], t);
  if (map === 1 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 150) {
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - (desk ? 80 : 20)];
    x = (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0];
    y = (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1];
  }
  return [x, y];
}

function measure() {
  W = window.innerWidth;
  H = window.innerHeight;
  desk = desktopMQ.matches;
  const timeline = $("#timeline");
  const th = timeline.getBoundingClientRect().height;
  document.documentElement.style.setProperty("--th", `${th}px`);
  const bottom = desk ? H - th - 20 : H - th;
  let top = desk ? 88 : 98;
  const caption = $("#caption");
  if (caption && !caption.hidden && !caption.classList.contains("inframe")) {
    const box = caption.getBoundingClientRect();
    if (box.height > 2) top = Math.max(top, box.bottom + 8);
  }
  let right = W;
  let low = bottom;
  const sheet = $("#sheet");
  const why = $("#why");
  const open = !sheet.hidden ? sheet : !why.hidden ? why : null;
  if (open) {
    const box = open.getBoundingClientRect();
    if (desk) right = Math.max(W * 0.55, box.left - 8);
    else low = Math.max(top + 190, box.top - 4);
  }
  frame = { x: 0, y: top, w: right, h: Math.max(180, low - top) };
}

function placeList(map) {
  return map === 1 ? data.placesAegean : data.placesTroy;
}

function renderPlaces(map, t) {
  const root = $("#places");
  root.querySelectorAll(".place").forEach((node) => node.remove());
  for (const place of placeList(map)) {
    const pos = desk ? place.desktop : place.mobile;
    const [x, y] = px(pos[0], pos[1]);
    const node = el("div", {
      className: `place${place.kind === "city" ? " city" : ""}`,
      dataset: { place: place.id },
      text: place.name,
    });
    node.style.left = `${f1(x)}px`;
    node.style.top = `${f1(y)}px`;
    if (map === 1 && t < -1) {
      const box = anteBox();
      if (
        x > box.x - 35 &&
        x < box.x + box.w + 35 &&
        y > box.y - 15 &&
        y < box.y + box.h + 15
      ) {
        node.style.visibility = "hidden";
      }
    }
    root.append(node);
  }
}

function overlapArea(a, b) {
  return (
    Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) *
    Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))
  );
}

function arrangeLabels() {
  const els = [...tokenEls.values()].filter(
    (node) => node.style.visibility !== "hidden" && Number(node.style.opacity) >= 0.04,
  );
  const occupied = [];
  const faces = els.map((node) => {
    const box = node.getBoundingClientRect();
    return { node, l: box.left, r: box.right, t: box.top, b: box.bottom };
  });
  for (const node of els) node.querySelector(".nm").style.cssText = "";
  const items = els.map((node) => {
    const name = node.querySelector(".nm");
    const box = node.getBoundingClientRect();
    return {
      node,
      name,
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      w: name.offsetWidth,
      h: name.offsetHeight,
    };
  });
  document.querySelectorAll("#places .place, #places .event").forEach((node) => {
    if (node.style.visibility === "hidden") return;
    const box = node.getBoundingClientRect();
    occupied.push({ l: box.left, r: box.right, t: box.top, b: box.bottom });
  });
  const caption = $("#caption");
  if (caption && !caption.hidden) {
    const box = caption.getBoundingClientRect();
    occupied.push({ l: box.left, r: box.right, t: box.top, b: box.bottom });
  }
  for (const item of items) {
    const { x, y, w, h } = item;
    const candidates = [
      [x - w / 2, y + 22],
      [x - w / 2, y - 22 - h],
      [x + 25, y - h / 2],
      [x - 25 - w, y - h / 2],
    ];
    let best = 0;
    let bestScore = Infinity;
    candidates.forEach(([l, t], index) => {
      const box = { l, r: l + w, t, b: t + h };
      let score = index * 18;
      for (const face of faces) {
        if (face.node !== item.node) score += overlapArea(box, face) * 2;
      }
      for (const other of occupied) {
        const area = overlapArea(box, other);
        score += area > 0 ? 4000 + area : 0;
      }
      if (l < 3 || l + w > W - 3 || t < 3 || t + h > frame.y + frame.h + 2) {
        score += 2000;
      }
      if (score < bestScore) {
        bestScore = score;
        best = index;
      }
    });
    const [l, t] = candidates[best];
    item.name.style.left = `${f1(l - (x - 22) + w / 2)}px`;
    item.name.style.top = `${f1(t - (y - 22))}px`;
    occupied.push({ l, r: l + w, t, b: t + h });
  }
}

function separate(items) {
  const list = Object.values(items).filter((item) => item.opacity > 0.04);
  for (let iter = 0; iter < 30; iter += 1) {
    let moved = false;
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i].pos;
        const b = list[j].pos;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const minX = 70;
        const minY = 70;
        const ox = minX - Math.abs(dx);
        const oy = minY - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          if (ox / minX < oy / minY) {
            const shift = ((dx < 0 ? -1 : 1) * ox) / 2;
            a[0] -= shift;
            b[0] += shift;
          } else {
            const shift = ((dy < 0 ? -1 : 1) * oy) / 2;
            a[1] -= shift;
            b[1] += shift;
          }
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
}

function factionColor(id, map) {
  const faction = characters.get(id).faction;
  if (map === 1) {
    if (faction === "troiani") return "#FFD2C7";
    if (faction === "dei") return "#FFE29A";
    return "#DCE9F7";
  }
  if (faction === "dei") return "#8A5E10";
  if (faction === "troiani") return "#A83B2B";
  if (faction === "achei") return "#24578A";
  return "#5C5147";
}

function renderMap() {
  const t = displayTime();
  const i = idxAt(t);
  const a = stages()[i];
  const b = stages()[i + 1];
  let u = b && a.map === b.map ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
  if (reduceMotion.matches) u = 0;
  const e = u * u * (3 - 2 * u);
  measure();
  const key = [a.map, W, H, frame.x, frame.y, frame.w, frame.h, $("#sheet").hidden]
    .map((value) => (typeof value === "number" ? f1(value) : value))
    .join("|");
  if (key !== mapKey) {
    drawMap($("#bg"), {
      map: a.map,
      desk,
      W,
      H,
      frame,
      sheetOpen: !$("#sheet").hidden,
    });
    mapKey = key;
  }
  $("#map").setAttribute(
    "aria-label",
    a.map === 1 ? "Mappa dell'antefatto" : "Mappa di Troia e del campo acheo",
  );
  renderPlaces(a.map, t);
  placeCaption();

  const items = {};
  const ids = new Set([
    ...Object.keys(a.positions || {}),
    ...(b && u > 0 ? Object.keys(b.positions || {}) : []),
  ]);
  const routes = [];
  for (const id of ids) {
    const pa = a.positions[id];
    const pb = b && u > 0 ? b.positions[id] : null;
    let pos;
    let opacity = 1;
    if (pb) {
      const start = entryPos(i, id);
      const A = P(start);
      const B = P(pb);
      pos = routePoint(A, B, e, a.map);
      opacity = pa ? 1 : clamp(u * 5, 0, 1);
      if (Math.hypot(B[0] - A[0], B[1] - A[1]) > 25) {
        let d = "";
        for (let k = 0; k <= 20; k += 1) {
          const q = routePoint(A, B, k / 20, a.map);
          d += `${k ? " L" : "M"}${q.map(f1).join(" ")}`;
        }
        if (a.map !== 1 || Math.abs(A[0] - B[0]) > frame.w * 0.3) {
          routes.push({
            kind: "path",
            d,
            stroke: factionColor(id, a.map),
          });
        }
      }
    } else if (pa) {
      pos = P(pa);
      opacity = u > 0 ? 1 - clamp((u - 0.65) / 0.35, 0, 1) : 1;
    }
    if (pos) {
      items[id] = {
        pos,
        opacity,
        dead: (a.dead || []).includes(id),
      };
    }
  }

  if (a.id === "duello") {
    const city = desk ? [80, 43, 15, 28] : [68, 25, 26, 19];
    const [x, y] = px(city[0], city[1]);
    routes.unshift({
      kind: "ellipse",
      cx: f1(x),
      cy: f1(y),
      rx: f1((city[2] * frame.w) / 100),
      ry: f1((city[3] * frame.h) / 100),
      stroke: "#24578A",
      width: "2.5",
      dash: "3 8",
      opacity: f1(0.8 * (1 - u)),
    });
  }

  if (a.map === 1 && t < -1) {
    const opacity = t <= -2 ? 1 : clamp(-1 - t, 0, 1);
    const box = anteBox();
    routes.unshift({
      kind: "frame",
      x: f1(box.x),
      y: f1(box.y),
      w: f1(box.w),
      h: f1(box.h),
      opacity,
    });
  }

  const group = $("#routes");
  if (group) drawRoutes(group, routes);
  separate(items);

  $("#places")
    .querySelectorAll(".event")
    .forEach((node) => node.remove());
  const evStage = u > 0.5 && b ? b : a;
  if (evStage.event) {
    const [x, y] = P(evStage.event.pos);
    const node = el("div", { className: "event" });
    node.style.left = `${f1(x)}px`;
    node.style.top = `${f1(y)}px`;
    node.append(
      eventIcon(evStage.event.kind),
      el("span", { text: evStage.event.text }),
    );
    $("#places").append(node);
  }

  for (const [id, node] of tokenEls) {
    if (!items[id]) {
      if (document.activeElement === node) $("#slider").focus({ preventScroll: true });
      node.remove();
      tokenEls.delete(id);
    }
  }
  for (const [id, item] of Object.entries(items)) {
    const character = characters.get(id);
    let node = tokenEls.get(id);
    if (!node) {
      node = el("button", {
        type: "button",
        dataset: { char: id },
      });
      const face = el("span", { className: "face" });
      face.append(icon(character.faction));
      node.append(
        face,
        el("span", { className: "nm", "aria-hidden": "true", text: character.name }),
      );
      $("#tokens").append(node);
      tokenEls.set(id, node);
    }
    node.className = `token f-${character.faction}${character.army ? " army" : ""}${
      item.dead ? " dead" : ""
    }`;
    const x = clamp(item.pos[0], 28, W - 28);
    const y = clamp(item.pos[1], 28, H - 28);
    node.style.transform = `translate(${f1(x - 22)}px, ${f1(y - 22)}px)`;
    node.style.opacity = item.opacity.toFixed(3);
    node.style.visibility = item.opacity < 0.04 ? "hidden" : "visible";
    node.tabIndex = item.opacity < 0.5 ? -1 : 0;
    node.setAttribute("aria-hidden", item.opacity < 0.5 ? "true" : "false");
    node.setAttribute(
      "aria-label",
      `${character.name}${item.dead ? ", ucciso" : ""} — apri la scheda`,
    );
  }
  arrangeLabels();
}

function activeWhy() {
  if (pending()) return null;
  if (state.forcedWhy) {
    return data.whyLinks.find((link) => link.id === state.forcedWhy) || null;
  }
  const i = currentIndex();
  const a = stages()[i];
  const b = stages()[i + 1];
  const id = b && state.t > a.t + 1e-7 ? b.id : a.id;
  const arr = data.whyLinks.filter((link) => link.to === id);
  if (!arr.length) return null;
  if (arr.length > 1 && state.t >= stages()[si(id)].t - 1e-7)
    return arr[arr.length - 1];
  return arr[0];
}

function renderWhy() {
  const why = $("#why");
  let link = activeWhy();
  if (!shownInitial && !state.forcedWhy) link = null;
  if (
    state.panel === "ask" ||
    state.panel === "details" ||
    state.panel === "char" ||
    state.panel === "pers" ||
    state.panel === "chapters"
  ) {
    link = null;
  }
  if (state.whyDismissed) link = null;
  if (!link) {
    why.hidden = true;
    why.dataset.id = "";
    return;
  }
  const wasHidden = why.hidden;
  if (why.dataset.id !== link.id || wasHidden) {
    clear(why);
    const head = el("div", { className: "whyhead" });
    head.append(
      el("span", { className: "kicker", text: "Perché succede" }),
      pageBadge(link.source),
    );
    const close = closeButton("Chiudi il collegamento");
    close.dataset.action = "closeWhy";
    const causal = el("div", { className: "causal" });
    const connector = el("div", { className: "connector" });
    const down = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    down.append(svgEl("use", { href: "#i-down" }));
    connector.append(el("span", { text: "quindi" }), down);
    causal.append(
      el("div", { className: "part", text: `${link.cause},` }),
      connector,
      el("div", { className: "part effect", text: link.effect }),
    );
    why.append(head, close, causal);
    if (link.note) why.append(el("p", { className: "note", text: link.note }));
    why.dataset.id = link.id;
    why.hidden = false;
    if (!reduceMotion.matches) {
      why.classList.remove("enter");
      void why.offsetWidth;
      why.classList.add("enter");
    }
  }
  why.hidden = false;
}

function charButton(id) {
  const character = characters.get(id);
  const chip = el("button", {
    type: "button",
    className: `pchip f-${character.faction}`,
    dataset: { char: id },
  });
  const av = el("span", { className: "av" });
  av.append(icon(character.faction));
  chip.append(av, document.createTextNode(character.name));
  return chip;
}

function stageChars(stage) {
  return [...new Set([...Object.keys(stage.positions || {}), ...(stage.extra || [])])];
}

function whyText(link) {
  const wrap = el("div", { className: "miniwhy" });
  wrap.append(
    document.createTextNode(`${link.cause}, `),
    el("b", { text: "quindi" }),
    document.createTextNode(` ${link.effect} `),
    pageBadge(link.source),
  );
  return wrap;
}

function renderSheet() {
  const sheet = $("#sheet");
  const panel = state.panel;
  if (!panel) {
    sheet.hidden = true;
    clear(sheet);
    sheet.classList.remove("ask");
    $("#btnDetails").setAttribute("aria-expanded", "false");
    return;
  }
  const stage = stages()[currentIndex()];
  clear(sheet);
  sheet.classList.toggle("ask", panel === "ask");
  if (panel === "ask") {
    const question = state.ask;
    const head = el("div", { className: "sheethead" });
    const meta = el("div", { className: "meta" });
    meta.append(
      el("span", {
        className: "kicker",
        text: `Fermati e rifletti · ${stages()[si(question.stage)].when}`,
      }),
    );
    head.append(meta);
    sheet.append(
      head,
      el("p", { className: "intro", text: question.intro }),
      el("h2", { className: "question", id: "sheetTitle", text: question.question }),
    );
    if (state.revealed) {
      const answer = el("div", { className: "answer", id: "answer", tabindex: "-1" });
      const answerHead = el("div", { className: "answerhead" });
      answerHead.append(
        el("span", { className: "kicker", text: "Nel libro" }),
        pageBadge(question.source),
      );
      answer.append(answerHead, el("p", { text: question.answer }));
      const actions = el("div", { className: "actions" });
      actions.append(
        el("button", {
          type: "button",
          className: "btn primary",
          dataset: { action: "continue" },
          text: "Continua",
        }),
      );
      sheet.append(answer, actions);
    } else {
      const actions = el("div", { className: "actions" });
      actions.append(
        el("button", {
          type: "button",
          className: "btn primary",
          dataset: { action: "reveal" },
          text: "Scopri cosa dice il libro",
        }),
        el("button", {
          type: "button",
          className: "btn",
          dataset: { action: "continue" },
          text: "Continua",
        }),
      );
      sheet.append(
        actions,
        el("p", {
          className: "hint",
          text: "La linea del tempo è in pausa. Puoi rispondere a mente, poi scoprire cosa dice il libro o continuare.",
        }),
      );
    }
  } else if (panel === "details") {
    const head = el("div", { className: "sheethead" });
    const meta = el("div", { className: "meta" });
    meta.append(
      el("span", {
        className: "kicker",
        text: `${stage.when}${stage.books ? ` · ${stage.books}` : ""}`,
      }),
      pageBadge(stage.source),
    );
    head.append(meta, closeButton("Chiudi i dettagli"));
    sheet.append(head, el("h2", { id: "sheetTitle", text: stage.title }));
    const list = el("ul");
    for (const line of stage.lines) list.append(el("li", { text: line }));
    sheet.append(list);
    for (const link of data.whyLinks.filter((item) => item.to === stage.id)) {
      sheet.append(whyText(link));
    }
    const ids = stageChars(stage);
    if (ids.length) {
      sheet.append(el("h3", { text: "Personaggi ed eserciti" }));
      const chars = el("div", { className: "chars" });
      for (const id of ids) chars.append(charButton(id));
      sheet.append(chars);
    }
    const actions = el("div", { className: "actions" });
    actions.append(
      el("button", {
        type: "button",
        className: "btn",
        dataset: { action: "chapters" },
        text: "Tutte le tappe",
      }),
    );
    sheet.append(
      actions,
      el("p", {
        className: "note",
        text: "Mappa illustrativa: la disposizione delle pedine aiuta a seguire il racconto.",
      }),
    );
  } else if (panel === "char") {
    const character = characters.get(state.char);
    const head = el("div", { className: "sheethead" });
    const meta = el("div", { className: "meta" });
    meta.append(
      el("button", {
        type: "button",
        className: "btn ghost",
        dataset: { action: "back" },
        text: "← Indietro",
      }),
      pageBadge(character.source),
    );
    head.append(meta, closeButton("Chiudi la scheda"));
    const charHead = el("div", { className: "charhead" });
    const face = el("span", { className: `charface f-${character.faction}` });
    face.append(icon(character.faction));
    charHead.append(face, el("h2", { id: "sheetTitle", text: character.name }));
    sheet.append(head, charHead, el("p", { text: character.bio }));
  } else if (panel === "pers") {
    const head = el("div", { className: "sheethead" });
    const meta = el("div", { className: "meta" });
    meta.append(el("h2", { id: "sheetTitle", text: "Personaggi" }));
    head.append(meta, closeButton("Chiudi i personaggi"));
    sheet.append(head);
    for (const [faction, label] of [
      ["achei", "Achei"],
      ["troiani", "Troiani"],
      ["dei", "Dèi"],
      ["neutro", "Altri personaggi"],
    ]) {
      sheet.append(el("h3", { text: label }));
      const chars = el("div", { className: "chars" });
      for (const character of data.characters) {
        if (character.faction === faction) chars.append(charButton(character.id));
      }
      sheet.append(chars);
    }
  } else if (panel === "chapters") {
    const head = el("div", { className: "sheethead" });
    const meta = el("div", { className: "meta" });
    meta.append(el("h2", { id: "sheetTitle", text: "Tutte le tappe" }));
    head.append(meta, closeButton("Chiudi le tappe"));
    const list = el("div", { className: "chapters" });
    stages().forEach((item, index) => {
      const button = el("button", {
        type: "button",
        dataset: { stage: String(index) },
      });
      if (index === currentIndex()) button.setAttribute("aria-current", "step");
      button.append(
        el("span", {
          className: "cd",
          text: item.map === 1 ? `Antefatto ${index + 1}` : item.when,
        }),
        el("span", { className: "ct", text: item.title }),
      );
      if (data.questions.some((question) => question.stage === item.id)) {
        button.append(el("span", { "aria-label": "domanda", text: "?" }));
      }
      list.append(button);
    });
    sheet.append(head, list);
  }
  sheet.hidden = false;
  sheet.setAttribute("aria-labelledby", "sheetTitle");
  sheet.removeAttribute("aria-label");
  sheet.scrollTop = 0;
  $("#btnDetails").setAttribute(
    "aria-expanded",
    panel === "details" ? "true" : "false",
  );
}

function serializeDay(t) {
  const rounded = Math.round(t * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

function syncUrl() {
  const params = new URLSearchParams();
  params.set("day", serializeDay(state.t));
  if (state.forcedWhy || (!$("#why").hidden && activeWhy())) params.set("why", "1");
  if (state.ask) params.set("ask", state.ask.id);
  if (state.revealed && state.ask) params.set("reveal", "1");
  const query = params.toString();
  const next = `${location.pathname}${query ? `?${query}` : ""}`;
  if (`${location.pathname}${location.search}` !== next) {
    history.replaceState(null, "", next);
  }
}

function syncCaption() {
  const cap = $("#caption");
  const stage = stages()[idxAt(displayTime())];
  const text = stage.caption || "";
  $("#captionText").textContent = text;
  $("#captionPage").textContent = pageLabel(stage.captionSource);
  cap.hidden = !text;
  const inframe = anteVisible();
  cap.classList.toggle("inframe", inframe);
  if (!inframe) {
    cap.style.left = "";
    cap.style.top = "";
    cap.style.width = "";
  }
}

function placeCaption() {
  const cap = $("#caption");
  if (cap.hidden || !cap.classList.contains("inframe")) return;
  const box = anteBox();
  cap.style.left = `${f1(box.x + 10)}px`;
  cap.style.top = `${f1(box.y + 34)}px`;
  cap.style.width = `${f1(Math.max(120, box.w - 20))}px`;
}

function renderHint() {
  const hint = $("#sliderHint");
  if (!hint) return;
  if (hintDone()) {
    hint.hidden = true;
    return;
  }
  hint.hidden = false;
  const thumb = $("#thumb").getBoundingClientRect();
  const wrap = $("#sliderWrap").getBoundingClientRect();
  const hintW = hint.offsetWidth || 92;
  let left = thumb.right - wrap.left + 6;
  if (left + hintW > wrap.width - 2) {
    left = thumb.left - wrap.left - hintW - 6;
  }
  hint.style.left = `${f1(Math.max(0, left))}px`;
}

function openWelcome() {
  state.welcome = true;
  const overlay = $("#welcome");
  overlay.hidden = false;
  $("#welcomeDlg").focus({ preventScroll: true });
}

function closeWelcome() {
  if (!state.welcome) return;
  state.welcome = false;
  writeStore(STORE_WELCOME, "closed");
  $("#welcome").hidden = true;
  $("#btnHelp").focus({ preventScroll: true });
}

function render() {
  const i = currentIndex();
  const stage = stages()[i];
  const day = $("#day");
  clear(day);
  day.append(document.createTextNode(timeLabel()));
  if (stage.books && state.t >= 1) {
    day.append(el("span", { text: ` · ${stage.books}` }));
  }
  let sub = stage.title;
  if (pending()) sub = "Fermati e rifletti";
  else if (state.t > 43 && state.t < 51) sub = "Tregua di 9 giorni";
  $("#subtitle").textContent = sub;
  const slider = $("#slider");
  const value = Math.round(toV(state.t) * 1000);
  slider.value = String(value);
  slider.setAttribute("aria-valuenow", String(value));
  slider.setAttribute("aria-valuetext", valueText());
  $("#sliderWrap").classList.toggle("paused", Boolean(pending()));
  const pct = toV(state.t) * 100;
  $("#thumb").style.left = `${pct}%`;
  $("#progress").style.width = `${pct}%`;
  document.querySelectorAll(".mark").forEach((mark) => {
    const k = Number(mark.dataset.i);
    mark.classList.toggle("done", stages()[k].t <= state.t);
    mark.classList.toggle("active", k === i);
  });
  $("#prev").disabled = state.t <= stages()[0].t;
  $("#next").disabled = state.t >= stages()[stages().length - 1].t;
  if (state.panel === "details" && lastPanelStage !== i) renderSheet();
  lastPanelStage = i;
  syncCaption();
  renderWhy();
  $("#mapname").textContent = `${
    stages()[idxAt(displayTime())].map === 1 ? "Antefatto" : "Troia · 51 giorni"
  } · libro di testo, pp. 72–75`;
  renderMap();
  renderHint();
  syncUrl();
}

function announce() {
  window.clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => {
    const link = !$("#why").hidden ? activeWhy() : null;
    const stage = stages()[idxAt(displayTime())];
    $("#live").textContent =
      valueText() +
      (stage.caption ? `. Cosa vedi. ${stage.caption}` : "") +
      (link ? `. ${link.cause}, quindi ${link.effect}, ${pageLabel(link.source)}` : "");
  }, 250);
}

function stopAnim() {
  if (raf) window.cancelAnimationFrame(raf);
  raf = 0;
}

function restoreFocus() {
  const node = state.trigger;
  if (
    node &&
    node.isConnected &&
    node !== document.body &&
    node.offsetParent !== null &&
    !node.disabled &&
    node.getAttribute("aria-hidden") !== "true"
  ) {
    node.focus({ preventScroll: true });
  } else {
    $("#slider").focus({ preventScroll: true });
  }
}

function openQuestion(question, focus = true) {
  stopAnim();
  state.ask = question;
  state.revealed = false;
  if (focus) {
    state.trigger =
      document.activeElement && document.activeElement !== document.body
        ? document.activeElement
        : $("#slider");
  }
  state.panel = "ask";
  state.forcedWhy = null;
  renderSheet();
  render();
  if (focus) $("#sheet").focus({ preventScroll: true });
}

function closePanel(restore = true) {
  const wasAsk = state.panel === "ask";
  state.panel = null;
  state.ask = null;
  state.revealed = false;
  renderSheet();
  render();
  if (restore) restoreFocus();
  return wasAsk;
}

function animateVisual(from, animate) {
  stopAnim();
  if (!animate || reduceMotion.matches || Math.abs(state.t - from) < 1e-7) {
    state.visual = state.t;
    render();
    return;
  }
  state.visual = from;
  const target = state.t;
  const start = performance.now();
  const dur = Math.min(800, 350 + Math.abs(target - from) * 35);
  function tick(now) {
    const u = clamp((now - start) / dur, 0, 1);
    const eased = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    state.visual = lerp(from, target, eased);
    syncCaption();
    renderMap();
    if (u < 1) raf = window.requestAnimationFrame(tick);
    else {
      raf = 0;
      state.visual = target;
      render();
    }
  }
  render();
  raf = window.requestAnimationFrame(tick);
}

function moveUser(target, animate = false) {
  dismissHint();
  target = clamp(target, -4, 52);
  if (pending()) {
    if (target >= state.t) {
      render();
      return;
    }
    state.ask = null;
    state.panel = null;
    renderSheet();
  }
  if (state.panel === "ask" && state.revealed) {
    state.ask = null;
    state.revealed = false;
    state.panel = null;
    renderSheet();
  }
  let hit = null;
  if (target > state.t + 1e-7) {
    for (const question of data.questions) {
      const qt = stages()[si(question.stage)].t;
      if (!state.done.has(question.id) && qt > state.t + 1e-7 && qt <= target + 1e-7) {
        hit = question;
        target = qt;
        break;
      }
    }
  }
  const from = state.visual;
  const prevWhy = activeWhy();
  state.t = target;
  shownInitial = true;
  state.forcedWhy = null;
  const nextWhy = activeWhy();
  if (!prevWhy || !nextWhy || prevWhy.id !== nextWhy.id) state.whyDismissed = false;
  if (hit) {
    if (dragging) dragLock = true;
    openQuestion(hit, true);
    announce();
    return;
  }
  if (state.panel === "char" || state.panel === "pers" || state.panel === "chapters") {
    state.panel = null;
    renderSheet();
  }
  animateVisual(from, animate);
  announce();
}

function previousChapter() {
  if (pending()) return stages()[Math.max(0, si(pending().stage) - 1)].t;
  for (let i = stages().length - 1; i >= 0; i -= 1) {
    if (stages()[i].t < state.t - 1e-6) return stages()[i].t;
  }
  return stages()[0].t;
}

function nextChapter() {
  if (pending()) return state.t;
  for (const stage of stages()) {
    if (stage.t > state.t + 1e-6) return stage.t;
  }
  return stages()[stages().length - 1].t;
}

function openPanel(panel, trigger) {
  if (pending()) return;
  if (state.panel === "ask") {
    state.ask = null;
    state.revealed = false;
    state.panel = null;
  }
  if (!state.panel) state.trigger = trigger || document.activeElement;
  state.panel = panel;
  renderSheet();
  render();
  $("#sheet").focus({ preventScroll: true });
}

function buildMarks() {
  const marks = $("#marks");
  clear(marks);
  stages().forEach((stage, index) => {
    const question = data.questions.find((item) => item.stage === stage.id);
    const low = ["21", "31", "51"].includes(stage.tick);
    const mark = el("span", {
      className: `mark${stage.map === 1 ? " pre" : ""}${low ? " low" : ""}${
        question ? " q" : ""
      }`,
      dataset: { i: String(index) },
      "aria-hidden": "true",
    });
    mark.style.left = `${toV(stage.t) * 100}%`;
    const num = el("span", { className: "num", text: stage.tick });
    if (stage.map === 2) {
      num.append(el("span", { className: "name", text: ` ${stage.short}` }));
    }
    mark.append(el("span", { className: "dot" }), num);
    marks.append(mark);
  });
  const pre = el("span", { className: "prelabel", text: "Antefatto" });
  pre.style.left = "11.5%";
  marks.append(pre);
  $("#pret").style.width = "23%";
  $("#boundary").style.left = "25.5%";
}

function onSliderKey(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  let target = null;
  switch (event.key) {
    case "ArrowRight":
    case "ArrowUp":
      target = Math.floor(state.t + 1e-6) + 1;
      break;
    case "ArrowLeft":
    case "ArrowDown":
      target = Math.ceil(state.t - 1e-6) - 1;
      break;
    case "Home":
      target = stages()[0].t;
      break;
    case "End":
      target = stages()[stages().length - 1].t;
      break;
    case "PageUp":
      target = nextChapter();
      break;
    case "PageDown":
      target = previousChapter();
      break;
    default:
      return;
  }
  event.preventDefault();
  moveUser(target, true);
}

function pointerToTime(event) {
  const box = $("#sliderWrap").getBoundingClientRect();
  return fromV((event.clientX - box.left) / box.width);
}

function focusables(root) {
  return [...root.querySelectorAll("button, [href], input, [tabindex]")].filter(
    (node) =>
      node.offsetParent !== null &&
      node.tabIndex !== -1 &&
      !node.disabled &&
      node.getAttribute("aria-hidden") !== "true",
  );
}

function onKey(event) {
  const sheet = $("#sheet");
  if (state.welcome) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeWelcome();
      return;
    }
    if (event.key === "Tab") {
      const nodes = focusables($("#welcomeDlg"));
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        last.focus();
        event.preventDefault();
      } else if (!event.shiftKey && document.activeElement === last) {
        first.focus();
        event.preventDefault();
      } else if (!nodes.includes(document.activeElement)) {
        (event.shiftKey ? last : first).focus();
        event.preventDefault();
      }
    }
    return;
  }
  if (event.key === "Escape" && state.panel) {
    event.preventDefault();
    if (state.panel === "ask") {
      const button = sheet.querySelector('[data-action="continue"]');
      if (button) button.click();
    } else {
      closePanel();
    }
    return;
  }
  if (event.key === "Tab" && state.panel && !sheet.hidden) {
    const nodes = focusables(sheet);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      last.focus();
      event.preventDefault();
    } else if (!event.shiftKey && document.activeElement === last) {
      first.focus();
      event.preventDefault();
    } else if (!nodes.includes(document.activeElement)) {
      (event.shiftKey ? last : first).focus();
      event.preventDefault();
    }
  }
}

function onClick(event) {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.char) {
    if (pending()) return;
    charBack = state.panel === "pers" ? "pers" : "details";
    state.char = button.dataset.char;
    openPanel("char", button);
    return;
  }
  if (button.dataset.stage !== undefined) {
    const target = stages()[Number(button.dataset.stage)].t;
    closePanel(false);
    $("#slider").focus({ preventScroll: true });
    moveUser(target, true);
    return;
  }
  switch (button.dataset.action) {
    case "close":
      closePanel();
      break;
    case "closeWhy":
      state.whyDismissed = true;
      state.forcedWhy = null;
      render();
      $("#slider").focus({ preventScroll: true });
      break;
    case "chapters":
      openPanel("chapters", button);
      break;
    case "back":
      openPanel(charBack, button);
      break;
    case "reveal": {
      if (!state.ask) break;
      const from = displayTime();
      state.revealed = true;
      state.done.add(state.ask.id);
      state.visual = state.t;
      renderSheet();
      animateVisual(from, true);
      $("#answer")?.focus({ preventScroll: true });
      $("#live").textContent =
        `Nel libro, ${pageLabel(state.ask.source)}. ${state.ask.answer}`;
      break;
    }
    case "continue": {
      if (!state.ask) break;
      const from = displayTime();
      state.done.add(state.ask.id);
      state.visual = state.t;
      closePanel();
      animateVisual(from, true);
      break;
    }
    default:
      break;
  }
}

async function init() {
  const response = await fetch("./data/iliade.json");
  if (!response.ok) throw new Error("Impossibile caricare i dati.");
  data = await response.json();
  characters = new Map(data.characters.map((character) => [character.id, character]));
  buildMarks();

  const slider = $("#slider");
  const wrap = $("#sliderWrap");
  $("#prev").addEventListener("click", () => moveUser(previousChapter(), true));
  $("#next").addEventListener("click", () => moveUser(nextChapter(), true));
  slider.addEventListener("keydown", onSliderKey);
  slider.addEventListener("input", () => {
    if (dragging) return;
    const next = fromV(Number(slider.value) / 1000);
    if (Math.abs(next - state.t) < 0.02) return;
    moveUser(next, false);
  });
  wrap.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();
    slider.focus({ preventScroll: true });
    dragging = true;
    dragLock = false;
    stopAnim();
    state.visual = state.t;
    wrap.setPointerCapture(event.pointerId);
    if (!dragLock) moveUser(pointerToTime(event), false);
  });
  wrap.addEventListener("pointermove", (event) => {
    if (!dragging || dragLock) return;
    moveUser(pointerToTime(event), false);
  });
  function endDrag(event) {
    dragging = false;
    dragLock = false;
    if (wrap.hasPointerCapture(event.pointerId)) {
      wrap.releasePointerCapture(event.pointerId);
    }
  }
  wrap.addEventListener("pointerup", endDrag);
  wrap.addEventListener("pointercancel", endDrag);
  wrap.addEventListener("lostpointercapture", () => {
    dragging = false;
    dragLock = false;
  });

  $("#btnDetails").addEventListener("click", (event) => {
    if (pending()) {
      $("#sheet").focus({ preventScroll: true });
      return;
    }
    if (state.panel === "details") closePanel();
    else openPanel("details", event.currentTarget);
  });
  $("#btnPers").addEventListener("click", (event) => {
    if (pending()) {
      $("#sheet").focus({ preventScroll: true });
      return;
    }
    if (state.panel === "pers") closePanel();
    else openPanel("pers", event.currentTarget);
  });
  $("#btnHelp").addEventListener("click", () => {
    if (pending()) {
      $("#sheet").focus({ preventScroll: true });
      return;
    }
    openWelcome();
  });
  $("#btnStart").addEventListener("click", () => closeWelcome());
  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  window.addEventListener("resize", () => {
    mapKey = "";
    render();
  });
  reduceMotion.addEventListener("change", () => {
    stopAnim();
    state.visual = state.t;
    render();
  });

  const params = new URLSearchParams(location.search);
  if (params.has("day")) {
    const n = Number(params.get("day"));
    if (Number.isFinite(n)) state.t = clamp(n, -4, 52);
  }
  if (params.has("stage")) {
    const raw = params.get("stage");
    const n = Number.parseInt(raw, 10);
    const k = stages().findIndex((stage) => stage.id === raw);
    if (k >= 0) state.t = stages()[k].t;
    else if (n >= 1 && n <= stages().length) state.t = stages()[n - 1].t;
  }
  let question = null;
  if (params.has("ask")) {
    const raw = params.get("ask");
    question =
      data.questions.find((item) => item.id === raw) ||
      (/^[1-4]$/.test(raw) ? data.questions[Number(raw) - 1] : null);
    if (question) state.t = stages()[si(question.stage)].t;
  }
  state.visual = state.t;
  if (params.has("why") && params.get("why") !== "0") {
    shownInitial = true;
    const raw = params.get("why");
    let link = data.whyLinks.find((item) => item.id === raw);
    if (!link) link = activeWhy();
    if (!link) {
      const prev = data.whyLinks.filter((item) => stages()[si(item.to)].t <= state.t);
      link = prev[prev.length - 1] || data.whyLinks[0];
    }
    state.forcedWhy = link.id;
  }
  if (question) {
    openQuestion(question, true);
    if (params.get("reveal") === "1") {
      state.revealed = true;
      state.done.add(question.id);
      renderSheet();
      $("#answer")?.focus({ preventScroll: true });
    }
  } else if (params.get("details") === "1") {
    state.panel = "details";
    renderSheet();
  } else if (params.get("pers") === "1") {
    state.panel = "pers";
    renderSheet();
  }
  render();
  if (readStore(STORE_WELCOME) !== "closed") openWelcome();
  else if (state.panel && !question) $("#sheet").focus({ preventScroll: true });
  if (document.fonts) document.fonts.ready.then(() => render());
}

init().catch((error) => {
  const live = $("#live");
  if (live) live.textContent = "Non è stato possibile avviare l'atlante.";
  console.error(error);
});
