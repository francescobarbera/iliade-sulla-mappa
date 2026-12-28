import { svgEl } from "./dom.js";

function add(parent, child) {
  parent.append(child);
  return child;
}

function seaPattern(id) {
  const pattern = svgEl("pattern", {
    id,
    width: "60",
    height: "30",
    patternUnits: "userSpaceOnUse",
  });
  add(
    pattern,
    svgEl("path", {
      d: "M0 15 q 15 -8 30 0 t 30 0",
      fill: "none",
      stroke: "#3E7394",
      "stroke-width": "1.4",
      opacity: "0.55",
    }),
  );
  return pattern;
}

function hatchPattern() {
  const pattern = svgEl("pattern", {
    id: "hatch",
    width: "8",
    height: "8",
    patternUnits: "userSpaceOnUse",
    patternTransform: "rotate(45)",
  });
  add(
    pattern,
    svgEl("line", {
      x1: "0",
      y1: "0",
      x2: "0",
      y2: "8",
      stroke: "#B9975B",
      "stroke-width": "1",
      opacity: "0.35",
    }),
  );
  return pattern;
}

export function buildAegeanMap() {
  const svg = svgEl("svg", {
    className: "map",
    viewBox: "0 0 1000 720",
    preserveAspectRatio: "none",
    "aria-hidden": "true",
    focusable: "false",
  });
  const defs = svgEl("defs");
  add(defs, seaPattern("waves"));
  add(defs, hatchPattern());
  add(svg, defs);
  add(svg, svgEl("rect", { width: "1000", height: "720", fill: "#2D5D7B" }));
  add(svg, svgEl("rect", { width: "1000", height: "720", fill: "url(#waves)" }));

  // Mainland Greece with an eastern Boeotian coast so Aulide sits on land.
  const greece =
    "M0 0 H430 C418 36 400 58 408 96 C418 138 392 158 378 188 C368 214 392 236 368 262 C348 286 372 308 348 332 C338 348 352 362 336 378 L0 378 Z";
  const pelop =
    "M150 470 C170 440 250 430 300 450 C340 465 345 520 330 560 C320 600 330 640 300 690 C290 710 270 720 262 720 L250 720 C240 690 250 660 230 640 C210 660 215 700 200 720 L120 720 C110 680 130 640 120 600 C100 560 120 500 150 470 Z";
  const bridge =
    "M236 378 C236 420 220 440 214 470 L330 470 C320 440 330 410 336 378 Z";
  const anatolia =
    "M1000 0 H640 C660 40 700 60 720 100 C735 140 770 150 790 190 C800 220 770 240 790 270 C810 300 860 300 880 340 C900 380 880 430 910 470 C940 520 920 600 950 660 C960 690 950 710 960 720 H1000 Z";
  const lands = [greece, pelop, bridge, anatolia];
  const landGroup = svgEl("g", {
    stroke: "#B9975B",
    "stroke-width": "3",
    "stroke-linejoin": "round",
  });
  for (const d of lands) {
    add(landGroup, svgEl("path", { d, fill: "#EAD9B6" }));
  }
  const islands = [
    [520, 470, 26, 16],
    [600, 520, 18, 12],
    [560, 600, 30, 14],
    [470, 560, 14, 10],
    [700, 420, 16, 10],
    [660, 470, 12, 8],
    [720, 560, 22, 12],
    [118, 392, 22, 14],
    [90, 560, 16, 22],
  ];
  for (const [x, y, rx, ry] of islands) {
    add(
      landGroup,
      svgEl("ellipse", {
        cx: String(x),
        cy: String(y),
        rx: String(rx),
        ry: String(ry),
        fill: "#EAD9B6",
      }),
    );
  }
  add(svg, landGroup);
  const hatch = svgEl("g");
  for (const d of lands) {
    add(hatch, svgEl("path", { d, fill: "url(#hatch)" }));
  }
  add(svg, hatch);

  const mountains = svgEl("g", {
    fill: "none",
    stroke: "#8A6A32",
    "stroke-width": "2",
    opacity: "0.55",
    "stroke-linejoin": "round",
  });
  for (const [x, y] of [
    [60, 120],
    [110, 150],
    [300, 80],
    [60, 250],
    [150, 90],
    [930, 150],
    [950, 420],
    [900, 600],
    [200, 560],
  ]) {
    add(
      mountains,
      svgEl("path", {
        d: `M${x} ${y + 16} l14 -18 l10 12 l12 -16 l16 22z`,
      }),
    );
  }
  add(svg, mountains);

  const rose = svgEl("g", { transform: "translate(640 620)", opacity: "0.8" });
  add(
    rose,
    svgEl("circle", {
      r: "34",
      fill: "none",
      stroke: "#F6EFE2",
      "stroke-width": "1.5",
    }),
  );
  add(
    rose,
    svgEl("circle", { r: "24", fill: "none", stroke: "#F6EFE2", "stroke-width": "1" }),
  );
  add(rose, svgEl("path", { d: "M0 -32 L5 0 0 32 -5 0z", fill: "#F6EFE2" }));
  add(rose, svgEl("path", { d: "M-32 0 L0 -5 32 0 0 5z", fill: "#EAD9B6" }));
  const north = svgEl("text", {
    y: "-40",
    "text-anchor": "middle",
    "font-family": "Fraunces, Georgia, serif",
    "font-size": "18",
    fill: "#F6EFE2",
    "font-weight": "600",
  });
  north.textContent = "N";
  add(rose, north);
  add(svg, rose);
  add(svg, svgEl("g", { id: "routes1" }));
  return svg;
}

export function buildTroyMap() {
  const svg = svgEl("svg", {
    className: "map",
    viewBox: "0 0 1000 720",
    preserveAspectRatio: "none",
    "aria-hidden": "true",
    focusable: "false",
  });
  const defs = svgEl("defs");
  add(defs, seaPattern("waves2"));
  const grass = svgEl("pattern", {
    id: "grass",
    width: "26",
    height: "26",
    patternUnits: "userSpaceOnUse",
  });
  add(
    grass,
    svgEl("path", {
      d: "M6 18 l3 -6 l3 6",
      fill: "none",
      stroke: "#9C8A55",
      "stroke-width": "1.2",
      opacity: "0.45",
    }),
  );
  add(defs, grass);
  const oly = svgEl("linearGradient", {
    id: "oly",
    x1: "0",
    y1: "0",
    x2: "0",
    y2: "1",
  });
  add(oly, svgEl("stop", { offset: "0", "stop-color": "#FDF5DF" }));
  add(oly, svgEl("stop", { offset: "1", "stop-color": "#F3E4BC" }));
  add(defs, oly);
  add(svg, defs);

  add(svg, svgEl("rect", { width: "1000", height: "720", fill: "#E6D7AE" }));
  add(svg, svgEl("rect", { width: "1000", height: "720", fill: "url(#grass)" }));
  add(
    svg,
    svgEl("path", {
      d: "M0 600 C 150 590, 300 612, 470 600 C 560 594, 600 640, 640 720 L 0 720 Z",
      fill: "#E9D6A6",
    }),
  );
  add(
    svg,
    svgEl("path", {
      d: "M0 640 C 150 630, 300 652, 440 640 C 520 634, 560 670, 590 720 L 0 720 Z",
      fill: "#2D5D7B",
    }),
  );
  add(
    svg,
    svgEl("path", {
      d: "M0 640 C 150 630, 300 652, 440 640 C 520 634, 560 670, 590 720 L 0 720 Z",
      fill: "url(#waves2)",
    }),
  );

  const ships = svgEl("g", {
    fill: "#5A3E2B",
    stroke: "#3B2819",
    "stroke-width": "1.5",
  });
  for (const [x, y] of [
    [70, 690],
    [170, 700],
    [270, 692],
    [360, 700],
  ]) {
    add(
      ships,
      svgEl("path", {
        d: `M${x - 30} ${y} Q ${x} ${y + 16} ${x + 30} ${y} L ${x + 24} ${y - 6} L ${x - 24} ${y - 6} Z`,
      }),
    );
    add(
      ships,
      svgEl("line", {
        x1: String(x),
        y1: String(y - 6),
        x2: String(x),
        y2: String(y - 40),
        stroke: "#3B2819",
        "stroke-width": "2",
      }),
    );
    add(
      ships,
      svgEl("path", {
        d: `M${x + 2} ${y - 38} L ${x + 20} ${y - 24} L ${x + 2} ${y - 12} Z`,
        fill: "#F6EFE2",
      }),
    );
  }
  add(svg, ships);

  add(
    svg,
    svgEl("path", {
      d: "M40 330 C 120 300, 300 300, 400 330 C 430 380, 420 470, 380 520 C 300 545, 120 545, 50 520 C 20 470, 15 380, 40 330 Z",
      fill: "#DCCB9F",
      stroke: "#8A6A32",
      "stroke-width": "2",
      "stroke-dasharray": "6 6",
    }),
  );

  const tents = svgEl("g", {
    fill: "#F6EFE2",
    stroke: "#5A4A36",
    "stroke-width": "2",
    "stroke-linejoin": "round",
  });
  for (const [x, y] of [
    [300, 380],
    [350, 420],
    [300, 470],
    [350, 500],
  ]) {
    add(
      tents,
      svgEl("path", {
        d: `M${x - 18} ${y + 14} L ${x} ${y - 14} L ${x + 18} ${y + 14} Z`,
      }),
    );
  }
  add(svg, tents);

  const achillesTent = svgEl("g", {
    stroke: "#24578A",
    "stroke-width": "3",
    "stroke-linejoin": "round",
  });
  add(
    achillesTent,
    svgEl("path", { d: "M120 500 L172 440 L224 500 Z", fill: "#E3EBF4" }),
  );
  add(achillesTent, svgEl("path", { d: "M172 440 L172 414" }));
  add(
    achillesTent,
    svgEl("path", { d: "M172 414 L192 420 L172 427 Z", fill: "#24578A" }),
  );
  add(
    achillesTent,
    svgEl("path", { d: "M160 500 L172 478 L184 500", fill: "#24578A" }),
  );
  add(svg, achillesTent);

  const city =
    "M740 300 C 760 250, 900 240, 930 300 C 960 360, 950 500, 910 540 C 860 575, 770 560, 745 510 C 720 450, 720 350, 740 300 Z";
  add(
    svg,
    svgEl("path", {
      d: city,
      fill: "#E3C9A6",
      stroke: "#A83B2B",
      "stroke-width": "9",
      "stroke-linejoin": "round",
    }),
  );
  add(
    svg,
    svgEl("path", {
      d: city,
      fill: "none",
      stroke: "#F6EFE2",
      "stroke-width": "2",
      "stroke-dasharray": "4 10",
    }),
  );
  const towers = svgEl("g", { fill: "#A83B2B" });
  for (const [x, y] of [
    [752, 272],
    [905, 262],
    [944, 372],
    [930, 500],
    [800, 556],
    [730, 420],
  ]) {
    add(
      towers,
      svgEl("rect", {
        x: String(x - 11),
        y: String(y - 14),
        width: "22",
        height: "26",
        rx: "2",
      }),
    );
  }
  add(svg, towers);
  const houses = svgEl("g", {
    fill: "#F6EFE2",
    stroke: "#7A4A2A",
    "stroke-width": "2",
    "stroke-linejoin": "round",
  });
  for (const [x, y] of [
    [800, 330],
    [860, 320],
    [830, 360],
  ]) {
    add(
      houses,
      svgEl("rect", { x: String(x - 16), y: String(y), width: "32", height: "22" }),
    );
    add(
      houses,
      svgEl("path", {
        d: `M${x - 20} ${y} L ${x} ${y - 16} L ${x + 20} ${y} Z`,
        fill: "#C98A62",
      }),
    );
  }
  add(svg, houses);

  add(
    svg,
    svgEl("rect", { x: "0", y: "0", width: "1000", height: "112", fill: "url(#oly)" }),
  );
  add(
    svg,
    svgEl("path", {
      d: "M0 112 C 200 100, 380 124, 560 110 C 740 98, 860 122, 1000 108",
      fill: "none",
      stroke: "#A67518",
      "stroke-width": "2.5",
    }),
  );
  add(svg, svgEl("g", { id: "routes2" }));
  return svg;
}

export function eventIcon(kind) {
  const svg = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
  if (kind === "apple") {
    svg.append(
      svgEl("circle", {
        cx: "12",
        cy: "14",
        r: "7",
        fill: "#E0B23A",
        stroke: "#7A5410",
        "stroke-width": "1.5",
      }),
      svgEl("path", {
        d: "M12 7c0-3 2-4 4-4",
        stroke: "#5A7A3A",
        "stroke-width": "2",
        fill: "none",
      }),
    );
  } else if (kind === "fire" || kind === "flame") {
    svg.append(
      svgEl("path", {
        d: "M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z",
        fill: kind === "fire" ? "#D8642A" : "#E0A33A",
        stroke: kind === "fire" ? "#A83B2B" : "#7A5410",
        "stroke-width": "1.2",
      }),
    );
  } else {
    svg.append(
      svgEl("path", {
        d: "M4 12h16M12 4v16",
        stroke: "#7A5410",
        "stroke-width": "2",
      }),
      svgEl("circle", {
        cx: "12",
        cy: "12",
        r: "9",
        fill: "none",
        stroke: "#7A5410",
        "stroke-width": "2",
      }),
    );
  }
  return svg;
}
