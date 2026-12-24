import { el, points, keepTextSize } from "./svg.js";

const at = (x, y, z = 0) => [(x - y) * 0.866, (x + y) * 0.5 - z];

function box(cx, cy, z, w, d, h, prefix = "") {
  const [x0, x1, y0, y1, top] = [cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2, z + h];
  const face = (name, ...corners) => el("polygon", { class: prefix + name, points: points(corners.map((c) => at(...c))) });
  return [
    face("l", [x0, y1, z], [x1, y1, z], [x1, y1, top], [x0, y1, top]),
    face("r", [x1, y0, z], [x1, y1, z], [x1, y1, top], [x1, y0, top]),
    face("t", [x0, y0, top], [x1, y0, top], [x1, y1, top], [x0, y1, top]),
  ];
}

function drum(cx, cy, z, r, h) {
  const [x, low] = at(cx, cy, z);
  const [, high] = at(cx, cy, z + h);
  const [rx, ry] = [r * 1.225, r * 0.707];
  return [
    el("path", { class: "l", d: `M${x - rx} ${high}V${low}A${rx} ${ry} 0 0 0 ${x} ${low + ry}V${high + ry}Z` }),
    el("path", { class: "r", d: `M${x + rx} ${high}V${low}A${rx} ${ry} 0 0 1 ${x} ${low + ry}V${high + ry}Z` }),
    el("ellipse", { class: "t", cx: x, cy: high, rx, ry }),
  ];
}

const grid = (n, gap, make) =>
  Array.from({ length: n * n }, (_, i) => make(((i % n) - (n - 1) / 2) * gap, (Math.floor(i / n) - (n - 1) / 2) * gap)).flat();

const nodes = {
  repository: { x: 0, y: 150, name: "Repository", label: [0, -58, "middle"], shape: (x, y) => [0, 1, 2].flatMap((i) => box(x, y, i * 9, 48 - i * 3, 48 - i * 3, 5)) },
  actions: { x: 120, y: 100, name: "GitHub Actions", label: [0, -52, "middle"], shape: (x, y) => [...box(x, y, 0, 62, 28, 6), ...[-20, 0, 20].flatMap((dx) => box(x + dx, y, 6, 13, 13, 13))] },
  argo: { x: 240, y: 50, name: "Argo CD", label: [0, -90, "middle"], shape: (x, y) => [...box(x, y, 0, 56, 56, 12), ...box(x, y, 12, 38, 38, 44)] },
  gke: { x: 370, y: 0, name: "GKE", label: [80, 52, "start"], shape: (x, y) => [...box(x, y, 0, 60, 60, 6), ...grid(3, 18, (dx, dy) => box(x + dx, y + dy, 6, 11, 11, 12))] },
  data: { x: 370, y: 100, name: "Data services", label: [80, 52, "start"], shape: (x, y) => [...box(x, y, 0, 60, 60, 6), ...drum(x - 13, y - 13, 6, 9, 24), ...drum(x + 14, y - 12, 6, 9, 16), ...drum(x - 12, y + 14, 6, 9, 12)] },
  cdn: { x: 370, y: 200, name: "Cloud CDN", label: [80, 52, "start"], shape: (x, y) => [...box(x, y, 0, 60, 60, 6), ...grid(2, 36, (dx, dy) => box(x + dx, y + dy, 6, 10, 10, 10)), ...box(x, y, 6, 20, 20, 26)] },
  landing: { x: 370, y: 300, name: "Landing zone", label: [80, 52, "start"], shape: (x, y) => [...box(x, y, 0, 66, 66, 7), ...box(x, y, 7, 48, 48, 7), ...box(x, y, 14, 30, 30, 7)] },
  atlantis: { x: 120, y: 300, name: "Atlantis", label: [0, 46, "middle"], shape: (x, y) => [0, 1, 2].flatMap((i) => box(x, y, i * 15, 46, 46, 7)) },
};

const roads = {
  "repository-actions": [[0, 150], [60, 150], [60, 100], [120, 100]],
  "repository-atlantis": [[0, 150], [60, 150], [60, 300], [120, 300]],
  "actions-argo": [[120, 100], [180, 100], [180, 50], [240, 50]],
  "actions-cdn": [[120, 100], [180, 100], [180, 200], [370, 200]],
  "argo-gke": [[240, 50], [305, 50], [305, 0], [370, 0]],
  "argo-data": [[240, 50], [305, 50], [305, 100], [370, 100]],
  "atlantis-landing": [[120, 300], [370, 300]],
};

const routes = {
  service: ["repository", "actions", "argo", "gke"],
  infra: ["repository", "actions", "argo", "data"],
  frontend: ["repository", "actions", "cdn"],
  foundation: ["repository", "atlantis", "landing"],
};

const speed = 170;
const pause = 420;
const inside = 34;

function along(road, distance) {
  for (let i = 1; i < road.length; i++) {
    const [[ax, ay], [bx, by]] = [road[i - 1], road[i]];
    const length = Math.abs(bx - ax) + Math.abs(by - ay);
    if (distance <= length) return [ax + ((bx - ax) * distance) / length, ay + ((by - ay) * distance) / length];
    distance -= length;
  }
  return road.at(-1);
}

const lengthOf = (road) => road.slice(1).reduce((sum, [x, y], i) => sum + Math.abs(x - road[i][0]) + Math.abs(y - road[i][1]), 0);

export function drawMap(svg, panel) {
  svg.append(...box(370, 150, -22, 116, 400, 22, "slab-"));
  const [gx, gy] = at(322, 350, -16);
  svg.append(el("text", { class: "ground", transform: `matrix(.866 .5 0 1 ${gx} ${gy})` }, "Google Cloud"));

  const roadEls = {};
  const roadLayer = el("g");
  svg.append(roadLayer);
  for (const [name, road] of Object.entries(roads)) {
    roadEls[name] = el("polyline", { class: "road", points: points(road.map((p) => at(...p))) });
    roadLayer.append(roadEls[name]);
  }

  const nodeEls = {};
  for (const [name, n] of Object.entries(nodes).sort(([, a], [, b]) => a.x + a.y - b.x - b.y)) {
    const [x, y] = at(n.x, n.y);
    const [dx, dy, anchor] = n.label;
    nodeEls[name] = el("g", { class: "node", "data-node": name }, ...n.shape(n.x, n.y), el("text", { x: x + dx, y: y + dy, "text-anchor": anchor }, n.name));
    svg.append(nodeEls[name]);
  }

  const packet = el("g", { class: "packet", visibility: "hidden" }, ...box(0, 0, 0, 15, 15, 13));
  svg.append(packet);
  keepTextSize(svg);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let run = 0;

  function choose(name) {
    const current = ++run;
    const stops = routes[name];
    const legs = stops.slice(1).map((to, i) => `${stops[i]}-${to}`);
    const list = panel.querySelector(`[data-steps="${name}"]`);
    const steps = [...list.children];

    for (const b of panel.querySelectorAll("[data-route]")) b.setAttribute("aria-pressed", String(b.dataset.route === name));
    for (const l of panel.querySelectorAll("[data-steps]")) l.classList.toggle("open", l === list);
    for (const [key, node] of Object.entries(nodeEls)) node.setAttribute("class", stops.includes(key) ? "node on" : "node");
    for (const [key, road] of Object.entries(roadEls)) road.classList.toggle("on", legs.includes(key));
    roadLayer.append(...legs.map((leg) => roadEls[leg]));
    for (const step of steps) step.classList.remove("on");
    packet.setAttribute("visibility", "hidden");

    const arrive = (i) => {
      stops.forEach((stop, j) => nodeEls[stop].classList.toggle("now", j === i));
      steps[i].classList.add("on");
    };

    if (still.matches) {
      stops.forEach((_, i) => arrive(i));
      return;
    }

    let leg = 0;
    let started;
    arrive(0);
    const frame = (time) => {
      if (current !== run) return;
      started ??= time;
      const road = roads[legs[leg]];
      const total = lengthOf(road);
      const distance = Math.max(0, ((time - started - pause) * speed) / 1000);
      const [x, y] = at(...along(road, Math.min(distance, total)));
      packet.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      packet.setAttribute("visibility", distance > inside && distance < total - inside ? "visible" : "hidden");
      if (distance >= total - inside) {
        arrive(++leg);
        started = time;
        if (leg === legs.length) return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  for (const b of panel.querySelectorAll("[data-route]")) b.addEventListener("click", () => choose(b.dataset.route));
  choose("service");
}
