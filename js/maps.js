import { clear, svgEl } from "./dom.js";

function add(parent, child) {
  parent.append(child);
  return child;
}

function f1(n) {
  return Math.round(n * 10) / 10;
}

function curve(points, px, closed = true) {
  const a = points.map((p) => px(p[0], p[1]));
  if (a.length < 2) return "";
  let d = `M${a[0].map(f1).join(" ")}`;
  const n = a.length;
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const p0 = a[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const p1 = a[i];
    const p2 = a[(i + 1) % n];
    const p3 = a[closed ? (i + 2) % n : Math.min(n - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${[...c1, ...c2, ...p2].map(f1).join(" ")}`;
  }
  return d + (closed ? "Z" : "");
}

function defs() {
  const node = svgEl("defs");
  const waves = svgEl("pattern", {
    id: "waves",
    width: "72",
    height: "38",
    patternUnits: "userSpaceOnUse",
  });
  add(
    waves,
    svgEl("path", {
      d: "M5 12q8-5 16 0t16 0M40 29q8-4 16 0t16 0",
      fill: "none",
      stroke: "#6C94AA",
      "stroke-width": "1",
      opacity: "0.28",
    }),
  );
  add(node, waves);
  const hatch = svgEl("pattern", {
    id: "hatch",
    width: "9",
    height: "9",
    patternUnits: "userSpaceOnUse",
    patternTransform: "rotate(45)",
  });
  add(
    hatch,
    svgEl("path", {
      d: "M0 0V9",
      stroke: "#B9975B",
      "stroke-width": "0.8",
      opacity: "0.25",
    }),
  );
  add(node, hatch);
  const grass = svgEl("pattern", {
    id: "grass",
    width: "36",
    height: "32",
    patternUnits: "userSpaceOnUse",
  });
  add(
    grass,
    svgEl("path", {
      d: "M8 18l3-5 3 5M25 8l2-4 2 4",
      fill: "none",
      stroke: "#9C8A55",
      "stroke-width": "1",
      opacity: "0.35",
    }),
  );
  add(node, grass);
  const vig = svgEl("radialGradient", { id: "vig" });
  add(
    vig,
    svgEl("stop", { offset: "0.65", "stop-color": "#231F1D", "stop-opacity": "0" }),
  );
  add(
    vig,
    svgEl("stop", { offset: "1", "stop-color": "#231F1D", "stop-opacity": "0.12" }),
  );
  add(node, vig);
  return node;
}

function land(d) {
  const group = svgEl("g");
  add(
    group,
    svgEl("path", {
      d,
      fill: "none",
      stroke: "#F6EFE2",
      "stroke-opacity": "0.12",
      "stroke-width": "25",
      "stroke-linejoin": "round",
    }),
  );
  add(
    group,
    svgEl("path", {
      d,
      fill: "none",
      stroke: "#F6EFE2",
      "stroke-opacity": "0.16",
      "stroke-width": "12",
      "stroke-linejoin": "round",
    }),
  );
  add(
    group,
    svgEl("path", {
      d,
      fill: "#EAD9B6",
      stroke: "#C7AC78",
      "stroke-width": "2",
      "stroke-linejoin": "round",
    }),
  );
  add(group, svgEl("path", { d, fill: "url(#hatch)" }));
  return group;
}

function ship(px, p, s = 1) {
  const [x, y] = px(p[0], p[1]);
  const g = svgEl("g", {
    transform: `translate(${f1(x)} ${f1(y)}) scale(${s})`,
    stroke: "#3B2819",
    "stroke-width": "1.5",
    "stroke-linejoin": "round",
  });
  add(g, svgEl("path", { d: "M-20 0Q0 13 22-2L15 7H-13Z", fill: "#5A3E2B" }));
  add(g, svgEl("path", { d: "M0 0V-30", fill: "none" }));
  add(g, svgEl("path", { d: "M2-29L18-17L2-6Z", fill: "#F6EFE2" }));
  add(g, svgEl("path", { d: "M-2-25L-13-15L-2-8Z", fill: "#E3EBF4" }));
  return g;
}

function tent(px, p, s = 1, ach = false) {
  const [x, y] = px(p[0], p[1]);
  const g = svgEl("g", {
    transform: `translate(${f1(x)} ${f1(y)}) scale(${s})`,
    stroke: ach ? "#24578A" : "#765E40",
    "stroke-width": "1.6",
    "stroke-linejoin": "round",
  });
  add(
    g,
    svgEl("path", {
      d: "M-15 9L0-13L15 9Z",
      fill: ach ? "#E3EBF4" : "#F6EFE2",
    }),
  );
  add(
    g,
    svgEl("path", {
      d: "M-5 9L0-2L5 9Z",
      fill: ach ? "#24578A" : "#B69B70",
      stroke: "none",
    }),
  );
  if (ach) add(g, svgEl("path", { d: "M0-13V-23L11-20L0-17", fill: "#24578A" }));
  return g;
}

function house(x, y, s = 1) {
  const g = svgEl("g", { transform: `translate(${f1(x)} ${f1(y)}) scale(${s})` });
  add(
    g,
    svgEl("path", {
      d: "M-12 0H12V16H-12Z",
      fill: "#F6EFE2",
      stroke: "#8B6244",
      "stroke-width": "1.3",
    }),
  );
  add(
    g,
    svgEl("path", {
      d: "M-15 1L0-10L15 1Z",
      fill: "#C58B65",
      stroke: "#8B6244",
      "stroke-width": "1.3",
      "stroke-linejoin": "round",
    }),
  );
  add(g, svgEl("path", { d: "M-3 16V8H3V16", fill: "#8B6244" }));
  return g;
}

function tree(px, p, s = 1) {
  const [x, y] = px(p[0], p[1]);
  const g = svgEl("g", {
    transform: `translate(${f1(x)} ${f1(y)}) scale(${s})`,
    opacity: "0.65",
  });
  add(g, svgEl("path", { d: "M0 2V11", stroke: "#80683F", "stroke-width": "1.5" }));
  add(
    g,
    svgEl("path", {
      d: "M0-12C-8-7-9 3-5 5H6C10 1 6-8 0-12Z",
      fill: "#C9BC91",
      stroke: "#967E51",
      "stroke-width": "1",
    }),
  );
  return g;
}

function mountains(px, p, s = 1) {
  const [x, y] = px(p[0], p[1]);
  const g = svgEl("g", {
    transform: `translate(${f1(x)} ${f1(y)}) scale(${s})`,
    fill: "none",
    stroke: "#977B49",
    "stroke-width": "1.4",
    opacity: "0.55",
    "stroke-linejoin": "round",
  });
  add(g, svgEl("path", { d: "M-24 10L-9-9L1 3L12-15L29 10Z" }));
  add(g, svgEl("path", { d: "M12-15L8-3L14-5L18 0" }));
  return g;
}

function ellipse(px, frame, a, attrs) {
  const [x, y] = px(a[0], a[1]);
  return svgEl("ellipse", {
    cx: String(f1(x)),
    cy: String(f1(y)),
    rx: String(f1((a[2] * frame.w) / 100)),
    ry: String(f1((a[3] * frame.h) / 100)),
    ...attrs,
  });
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
        stroke: "#7A5410",
        "stroke-width": "1.5",
        fill: "none",
      }),
    );
  } else if (kind === "plague") {
    svg.append(
      svgEl("path", {
        d: "M5 8c4-4 10-4 14 0M3 13c5-4 13-4 18 0M6 18c4-3 8-3 12 0",
        fill: "none",
        stroke: "#714D0C",
        "stroke-width": "1.8",
        "stroke-linecap": "round",
      }),
    );
  } else {
    svg.append(
      svgEl("path", {
        d: "M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z",
        fill: "#D8642A",
        stroke: "#A83B2B",
        "stroke-width": "1.2",
      }),
    );
  }
  return svg;
}

export function drawMap(svg, options) {
  const { map, desk, W, H, frame, sheetOpen } = options;
  const px = (x, y) => [frame.x + (x / 100) * frame.w, frame.y + (y / 100) * frame.h];
  clear(svg);
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  add(svg, defs());
  const sc = desk ? 1.15 : 0.82;

  if (map === 1) {
    add(svg, svgEl("rect", { width: String(W), height: String(H), fill: "#2D5D7B" }));
    add(
      svg,
      svgEl("rect", { width: String(W), height: String(H), fill: "url(#waves)" }),
    );
    const shapes = desk
      ? [
          [
            [-80, -80],
            [48, -80],
            [44, 0],
            [39, 8],
            [36, 16],
            [32, 23],
            [34, 30],
            [29, 37],
            [31, 43],
            [27, 49],
            [31, 55],
            [36, 61],
            [32, 70],
            [35, 78],
            [29, 88],
            [25, 86],
            [22, 96],
            [18, 88],
            [13, 91],
            [10, 80],
            [5, 72],
            [-10, 65],
            [-80, 70],
          ],
          [
            [73, -80],
            [180, -80],
            [180, 180],
            [96, 180],
            [91, 110],
            [84, 96],
            [80, 83],
            [76, 74],
            [78, 65],
            [72, 57],
            [74, 47],
            [70, 36],
            [73, 27],
            [69, 17],
            [73, 7],
          ],
          [
            [52, 83],
            [56, 81],
            [59, 85],
            [56, 89],
            [52, 87],
          ],
          [
            [65, 70],
            [68, 68],
            [70, 72],
            [66, 74],
          ],
          [
            [60, 12],
            [63, 10],
            [65, 14],
            [61, 16],
          ],
          [
            [47, 17],
            [49, 15],
            [50, 19],
            [47, 21],
          ],
          [
            [43, 91],
            [47, 89],
            [48, 93],
            [44, 95],
          ],
        ]
      : [
          [
            [-80, -80],
            [32, -80],
            [34, 2],
            [29, 12],
            [32, 21],
            [25, 30],
            [28, 38],
            [22, 47],
            [27, 55],
            [34, 62],
            [35, 72],
            [40, 80],
            [33, 91],
            [26, 88],
            [21, 99],
            [14, 91],
            [7, 95],
            [-10, 100],
            [-80, 100],
          ],
          [
            [72, -80],
            [180, -80],
            [180, 180],
            [88, 180],
            [86, 105],
            [80, 91],
            [83, 78],
            [75, 67],
            [77, 55],
            [69, 45],
            [65, 32],
            [68, 20],
            [62, 10],
            [66, -5],
          ],
          [
            [53, 13],
            [58, 11],
            [59, 15],
            [54, 17],
          ],
          [
            [48, 91],
            [53, 89],
            [56, 93],
            [51, 95],
          ],
          [
            [65, 80],
            [69, 78],
            [71, 82],
            [66, 84],
          ],
          [
            [12, 20],
            [15, 18],
            [17, 22],
            [13, 24],
          ],
        ];
    for (const shape of shapes) add(svg, land(curve(shape, px)));
    const dots = desk
      ? [
          [23, 36],
          [17, 88],
          [84, 25],
        ]
      : [
          [18, 52],
          [23, 88],
          [77, 18],
        ];
    for (const p of dots) {
      const [x, y] = px(p[0], p[1]);
      add(
        svg,
        svgEl("circle", {
          cx: String(f1(x)),
          cy: String(f1(y)),
          r: "4",
          fill: "#231F1D",
          stroke: "#F6EFE2",
          "stroke-width": "1.5",
        }),
      );
    }
    const ms = desk
      ? [
          [8, 12],
          [18, 20],
          [7, 38],
          [91, 12],
          [94, 52],
          [86, 87],
          [12, 52],
        ]
      : [
          [8, 8],
          [12, 35],
          [90, 8],
          [92, 53],
          [87, 86],
          [7, 72],
        ];
    for (const p of ms) add(svg, mountains(px, p, sc));
    if (desk) {
      const [cx, cy] = px(66, 90);
      const rose = svgEl("g", {
        transform: `translate(${f1(cx)} ${f1(cy)})`,
        opacity: "0.9",
      });
      add(
        rose,
        svgEl("circle", {
          r: "27",
          fill: "none",
          stroke: "#F6EFE2",
          "stroke-width": "1",
        }),
      );
      add(
        rose,
        svgEl("circle", {
          r: "21",
          fill: "none",
          stroke: "#F6EFE2",
          opacity: "0.5",
        }),
      );
      add(rose, svgEl("path", { d: "M0-25L5 0L0 25L-5 0Z", fill: "#F6EFE2" }));
      add(rose, svgEl("path", { d: "M-25 0L0-5L25 0L0 5Z", fill: "#CDB88F" }));
      const north = svgEl("text", {
        y: "-32",
        "text-anchor": "middle",
        fill: "#F6EFE2",
        "font-family": "Georgia,serif",
        "font-size": "12",
      });
      north.textContent = "N";
      add(rose, north);
      add(svg, rose);
    }
  } else {
    add(svg, svgEl("rect", { width: String(W), height: String(H), fill: "#E8D9B5" }));
    add(
      svg,
      svgEl("rect", { width: String(W), height: String(H), fill: "url(#grass)" }),
    );
    const coast = desk
      ? [
          [-100, -100],
          [10, -100],
          [9, 0],
          [12, 14],
          [8, 28],
          [11, 43],
          [7, 57],
          [13, 70],
          [16, 81],
          [25, 91],
          [35, 100],
          [40, 115],
          [43, 180],
          [-100, 180],
        ]
      : [
          [-100, 91],
          [0, 89],
          [15, 92],
          [30, 90],
          [45, 94],
          [60, 91],
          [78, 94],
          [100, 90],
          [180, 92],
          [180, 200],
          [-100, 200],
        ];
    const cd = curve(coast, px);
    add(
      svg,
      svgEl("path", {
        d: cd,
        fill: "none",
        stroke: "#F3E6C8",
        "stroke-width": "25",
        "stroke-linejoin": "round",
      }),
    );
    add(
      svg,
      svgEl("path", {
        d: cd,
        fill: "#2D5D7B",
        stroke: "#B9975B",
        "stroke-width": "2",
      }),
    );
    add(svg, svgEl("path", { d: cd, fill: "url(#waves)" }));
    const camp = desk ? [30, 31, 17, 20] : [39, 47, 33, 13];
    const ach = desk ? [30, 73, 17, 15] : [39, 74, 33, 11];
    const city = desk ? [80, 43, 13, 25] : [69, 20, 23, 14];
    add(
      svg,
      ellipse(px, frame, camp, {
        fill: "#DDCC9F",
        "fill-opacity": "0.55",
        stroke: "#8A6A32",
        "stroke-width": "1.5",
        "stroke-dasharray": "6 6",
      }),
    );
    add(
      svg,
      ellipse(px, frame, ach, {
        fill: "#E3E6D5",
        "fill-opacity": "0.55",
        stroke: "#527496",
        "stroke-width": "1.3",
        "stroke-dasharray": "4 6",
      }),
    );
    const tents = desk
      ? [
          [16, 36],
          [43, 40],
          [17, 20],
          [44, 22],
          [17, 78],
          [43, 79],
          [42, 65],
        ]
      : [
          [12, 51],
          [67, 51],
          [12, 77],
          [65, 77],
          [69, 43],
        ];
    for (const p of tents) add(svg, tent(px, p, sc));
    add(svg, tent(px, desk ? [30, 81] : [40, 80], sc * 1.35, true));
    add(
      svg,
      ellipse(px, frame, city, {
        fill: "#E5CDAA",
        stroke: "#A83B2B",
        "stroke-width": desk ? "8" : "6",
      }),
    );
    add(
      svg,
      ellipse(px, frame, [city[0], city[1], city[2] - 1.2, city[3] - 1.8], {
        fill: "none",
        stroke: "#F6EFE2",
        "stroke-width": "1.5",
        "stroke-dasharray": "4 7",
      }),
    );
    const [cx, cy] = px(city[0], city[1]);
    const rx = (city[2] * frame.w) / 100;
    const ry = (city[3] * frame.h) / 100;
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const x = cx + Math.cos(a) * rx;
      const y = cy + Math.sin(a) * ry;
      const tower = svgEl("g", {
        transform: `translate(${f1(x)} ${f1(y)}) scale(${sc})`,
      });
      add(
        tower,
        svgEl("rect", {
          x: "-6",
          y: "-7",
          width: "12",
          height: "14",
          rx: "1",
          fill: "#A83B2B",
          stroke: "#F6EFE2",
          "stroke-width": "1",
        }),
      );
      add(
        tower,
        svgEl("path", {
          d: "M-6-7v-4h3v4m1 0v-4h3v4m1 0v-4h4v4",
          fill: "#A83B2B",
        }),
      );
      add(svg, tower);
    }
    const houses = desk
      ? [
          [75, 51],
          [80, 54],
          [85, 51],
          [89, 34],
          [72, 34],
          [82, 30],
        ]
      : [
          [60, 32],
          [68, 33],
          [77, 34],
          [86, 21],
          [51, 21],
        ];
    for (const p of houses) {
      const [x, y] = px(p[0], p[1]);
      add(svg, house(x, y, sc));
    }
    const ships = desk
      ? [
          [5, 76],
          [9, 87],
          [17, 96],
          [31, 99],
          [6, 62],
          [4, 23],
        ]
      : [
          [12, 96],
          [29, 98],
          [58, 98],
          [80, 97],
        ];
    for (const p of ships) add(svg, ship(px, p, sc));
    const trees = desk
      ? [
          [17, 13],
          [22, 17],
          [16, 21],
          [50, 12],
          [57, 15],
          [63, 11],
          [94, 13],
          [95, 76],
          [88, 82],
          [79, 89],
          [69, 91],
          [47, 82],
          [55, 87],
          [61, 83],
          [92, 64],
        ]
      : [
          [10, 8],
          [20, 13],
          [9, 22],
          [18, 29],
          [8, 35],
          [33, 9],
          [43, 7],
          [92, 45],
          [91, 57],
          [86, 80],
          [10, 84],
        ];
    for (const p of trees) add(svg, tree(px, p, sc));
    const ms2 = desk
      ? [
          [70, 8],
          [94, 90],
          [47, 8],
        ]
      : [
          [47, 8],
          [92, 7],
        ];
    for (const p of ms2) add(svg, mountains(px, p, sc * 1.2));
    if (desk && !sheetOpen) {
      const [x, y] = px(92, 88);
      const rose = svgEl("g", {
        transform: `translate(${f1(x)} ${f1(y)})`,
        opacity: "0.7",
      });
      add(rose, svgEl("circle", { r: "23", fill: "none", stroke: "#765E40" }));
      add(rose, svgEl("path", { d: "M0-21L5 0L0 21L-5 0Z", fill: "#765E40" }));
      add(rose, svgEl("path", { d: "M-21 0L0-5L21 0L0 5Z", fill: "#B9975B" }));
      add(svg, rose);
    }
  }

  add(svg, svgEl("g", { id: "routes" }));
  add(
    svg,
    svgEl("rect", {
      width: String(W),
      height: String(H),
      fill: "url(#vig)",
      "pointer-events": "none",
    }),
  );
}

export function drawRoutes(group, paths) {
  clear(group);
  for (const item of paths) {
    if (item.kind === "ellipse") {
      add(
        group,
        svgEl("ellipse", {
          cx: String(item.cx),
          cy: String(item.cy),
          rx: String(item.rx),
          ry: String(item.ry),
          fill: "none",
          stroke: item.stroke,
          "stroke-width": item.width,
          "stroke-dasharray": item.dash,
          opacity: String(item.opacity),
        }),
      );
    } else if (item.kind === "frame") {
      const g = svgEl("g", { opacity: String(item.opacity) });
      add(
        g,
        svgEl("rect", {
          x: String(item.x),
          y: String(item.y),
          width: String(item.w),
          height: String(item.h),
          rx: "24",
          fill: "#F6EFE2",
          "fill-opacity": "0.96",
          stroke: "#8A6A32",
          "stroke-width": "1.5",
        }),
      );
      add(
        g,
        svgEl("rect", {
          x: String(item.x + 7),
          y: String(item.y + 7),
          width: String(item.w - 14),
          height: String(item.h - 14),
          rx: "18",
          fill: "none",
          stroke: "#B9975B",
        }),
      );
      const text = svgEl("text", {
        x: String(item.x + item.w / 2),
        y: String(item.y + 29),
        "text-anchor": "middle",
        fill: "#554A40",
        "font-family": "Fraunces, Georgia, serif",
        "font-size": "15",
        "font-style": "italic",
      });
      text.textContent = "Antefatto";
      add(g, text);
      add(group, g);
    } else if (item.kind === "path") {
      add(
        group,
        svgEl("path", {
          d: item.d,
          fill: "none",
          stroke: item.stroke,
          "stroke-width": "2.5",
          "stroke-linecap": "round",
          "stroke-dasharray": "3 8",
          opacity: "0.85",
        }),
      );
    }
  }
}
