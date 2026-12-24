import { el, points, keepTextSize } from "./svg.js";

const pitch = 18;
const side = 14.5;
const tallest = 130;
const dayMs = 86400000;

const at = (week, day, z = 0) => [(week + day) * 0.866, (day - week) * 0.5 - z];
const number = new Intl.NumberFormat("en-US");
const format = (options) => {
  const formatter = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });
  return (date) => formatter.format(date);
};
const short = format({ month: "short", day: "numeric" });
const long = format({ weekday: "short", month: "short", day: "numeric", year: "numeric" });
const monthName = format({ month: "short" });
const monthLong = format({ month: "long", year: "numeric" });
const plural = (n, word) => `${number.format(n)} ${word}${n === 1 ? "" : "s"}`;

function block(week, day, height) {
  const [w0, w1, d0, d1] = [week * pitch, week * pitch + side, day * pitch, day * pitch + side];
  const face = (name, ...corners) => el("polygon", { class: name, points: points(corners.map((c) => at(...c))) });
  if (!height) return [face("z", [w0, d0], [w1, d0], [w1, d1], [w0, d1])];
  return [
    face("l", [w0, d0, 0], [w0, d1, 0], [w0, d1, height], [w0, d0, height]),
    face("r", [w0, d1, 0], [w1, d1, 0], [w1, d1, height], [w0, d1, height]),
    face("t", [w0, d0, height], [w1, d0, height], [w1, d1, height], [w0, d1, height]),
  ];
}

export function drawSkyline(data) {
  const start = Date.parse(data.first);
  const [from, to] = [Date.parse(data.streak.start), Date.parse(data.streak.end)];
  const days = data.counts.map((count, i) => ({ count, date: start + i * dayMs, week: Math.floor(i / 7), day: i % 7 }));
  const weeks = days.at(-1).week + 1;
  const peak = Math.max(...data.counts, 1);

  const svg = document.querySelector("#skyline");
  const plot = svg.parentElement;
  const tip = document.querySelector("#tip");
  const width = (weeks + 7) * pitch * 0.866;
  const heightOf = (d) => (d.count ? Math.max(2, (d.count / peak) * tallest) : 0);
  const top = Math.min(...days.map((d) => at((d.week + 1) * pitch, d.day * pitch, heightOf(d))[1])) - 8;
  const bottom = 7 * pitch * 0.5 + 34;
  svg.setAttribute("viewBox", `-4 ${top} ${width + 40} ${bottom - top}`);

  const byBlock = new WeakMap();
  const ordered = [...days].sort((a, b) => b.week - a.week || a.day - b.day);
  for (const d of ordered) {
    const g = el("g", { class: d.count && d.date >= from && d.date <= to ? "live" : "" }, ...block(d.week, d.day, heightOf(d)));
    byBlock.set(g, d);
    svg.append(g);
  }

  let last = -9;
  for (const d of days.filter((d) => d.day === 0)) {
    const date = new Date(d.date);
    if (date.getUTCDate() > 7 || date.getUTCMonth() % 2 || d.week - last < 4) continue;
    const [x, y] = at(d.week * pitch, 7.4 * pitch);
    svg.append(el("text", { x: x + 4, y: y + 12 }, monthName(date)));
    last = d.week;
  }
  keepTextSize(svg);

  const show = (event) => {
    const d = byBlock.get(event.target.closest("g"));
    tip.hidden = !d;
    if (!d) return;
    tip.textContent = `${long(d.date)}: ${plural(d.count, "contribution")}`;
    const area = plot.getBoundingClientRect();
    const x = Math.min(Math.max(0, event.clientX - area.left - tip.offsetWidth / 2), area.width - tip.offsetWidth);
    tip.style.transform = `translate(${x}px, ${event.clientY - area.top - tip.offsetHeight - 14}px)`;
  };
  svg.addEventListener("pointermove", show);
  svg.addEventListener("pointerdown", show);
  svg.addEventListener("pointerleave", () => (tip.hidden = true));

  const strong = document.createElement("strong");
  strong.textContent = number.format(data.total);
  document.querySelector("#total").prepend(strong);

  const figures = [
    ["Longest streak", plural(data.streak.days, "day"), `${short(from)} to ${short(to)}`, "key"],
    ["Active days", number.format(data.active)],
    [`Contributions since ${data.since}`, number.format(data.allTime)],
    ["Updated", short(Date.parse(data.updated))],
  ];
  document.querySelector("#figures").append(
    ...figures.map(([name, value, note, key]) => {
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = name;
      if (key) dt.className = key;
      dd.textContent = value;
      if (note) {
        const small = document.createElement("small");
        small.textContent = note;
        dd.append(small);
      }
      row.append(dt, dd);
      return row;
    }),
  );

  const busiest = days.reduce((a, b) => (b.count > a.count ? b : a));
  svg.setAttribute(
    "aria-label",
    `${plural(data.total, "contribution")} in the last 12 months on ${plural(data.active, "day")}. Longest streak: ${plural(data.streak.days, "day")}, ${short(from)} to ${short(to)}. Busiest day: ${long(busiest.date)}, with ${number.format(busiest.count)}.`,
  );

  const months = new Map();
  for (const d of days) {
    const key = monthLong(d.date);
    const m = months.get(key) ?? { total: 0, active: 0 };
    m.total += d.count;
    m.active += d.count > 0;
    months.set(key, m);
  }
  const body = document.querySelector("#months tbody");
  for (const [name, m] of months) {
    const row = body.insertRow();
    const head = document.createElement("th");
    head.scope = "row";
    head.textContent = name;
    row.append(head);
    row.insertCell().textContent = number.format(m.total);
    row.insertCell().textContent = m.active;
  }
}
