// Gráfica de líneas en SVG. La lectura va encima, para que el dedo no la tape.
import { day, h, shortMonth } from "./dom.js";

const NS = "http://www.w3.org/2000/svg";
const H = 220, TOP = 10, BOTTOM = 24, RIGHT = 46;

function s(tag, attrs, text) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}

function ticks(min, max) {
  const raw = (max - min) / 3 || 1, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= raw);
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step / 1e6; v += step) out.push(v);
  return out;
}

const time = (iso) => Date.parse(iso);

function nearest(points, t) {
  let lo = 0, hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (time(points[mid][0]) < t) lo = mid + 1; else hi = mid;
  }
  return lo && t - time(points[lo - 1][0]) < time(points[lo][0]) - t ? lo - 1 : lo;
}

/** series: [{name, points: [[iso, valor]], cls, strong}] */
export function lineChart(el, series, { format, axis = format, label }) {
  const readout = h("div", { class: "readout", role: "status" });
  const holder = h("div", {});
  el.replaceChildren(readout, holder);
  const guide = series.reduce((a, b) => (b.points.length > a.points.length ? b : a)).points;
  const all = series.flatMap((x) => x.points);
  const t0 = Math.min(...series.map((x) => time(x.points[0][0]))), t1 = Math.max(...series.map((x) => time(x.points.at(-1)[0])));
  let min = Infinity, max = -Infinity;
  for (const [, v] of all) { if (v < min) min = v; if (v > max) max = v; }
  const pad = (max - min || max || 1) * 0.06;
  min -= pad; max += pad;
  let index = guide.length - 1;

  function draw() {
    const W = el.clientWidth || 358;
    const x = (t) => 1 + ((t - t0) / (t1 - t0 || 1)) * (W - RIGHT - 2);
    const y = (v) => TOP + (1 - (v - min) / (max - min)) * (H - TOP - BOTTOM);
    const svg = s("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: "img", "aria-label": label });
    const marks = ticks(min, max);
    for (const v of marks) {
      svg.append(s("line", { class: "grid", x1: 0, x2: W - RIGHT, y1: y(v), y2: y(v) }),
        s("text", { class: "axis", x: W - RIGHT + 6, y: y(v) + 4 }, axis(v)));
    }
    [[0, "start"], [0.5, "middle"], [1, "end"]].forEach(([f, anchor]) => {
      const t = t0 + (t1 - t0) * f, iso = new Date(t).toISOString().slice(0, 10);
      svg.append(s("text", { class: "axis", x: x(t), y: H - 6, "text-anchor": anchor },
        t1 - t0 < 40 * 864e5 ? day(iso).slice(0, -5) : shortMonth(iso)));
    });
    for (const it of [...series].sort((a, b) => !!a.strong - !!b.strong)) {
      svg.append(s("path", {
        class: `line ${it.cls}${it.strong ? " strong" : ""}`,
        d: it.points.map(([d, v], i) => `${i ? "L" : "M"}${x(time(d)).toFixed(1)} ${y(v).toFixed(1)}`).join(""),
      }));
    }
    const cross = s("line", { class: "cross", y1: TOP, y2: H - BOTTOM });
    const dots = series.map((it) => s("circle", { class: `dot ${it.cls}`, r: 4.5 }));
    svg.append(cross, ...dots);

    const select = (i) => {
      index = Math.max(0, Math.min(guide.length - 1, i));
      const t = time(guide[index][0]);
      cross.setAttribute("x1", x(t)); cross.setAttribute("x2", x(t));
      const rows = series.map((it, k) => {
        const [d, v] = it.points[nearest(it.points, t)];
        dots[k].setAttribute("cx", x(time(d))); dots[k].setAttribute("cy", y(v));
        return h("span", { class: it.strong && series.length > 1 ? "key strong" : "key" },
          series.length > 1 && h("i", { class: `swatch ${it.cls}` }),
          series.length > 1 && h("span", { class: "series-name" }, it.name),
          h("span", { class: "value" }, format(v)));
      });
      readout.replaceChildren(h("span", { class: "readout-date" }, day(guide[index][0])), ...rows);
    };
    const point = (e) => {
      const px = e.clientX - svg.getBoundingClientRect().left;
      select(nearest(guide, t0 + ((px - 1) / (W - RIGHT - 2)) * (t1 - t0)));
    };
    svg.addEventListener("pointerdown", point);
    svg.addEventListener("pointermove", point);
    svg.addEventListener("keydown", (e) => {
      const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (move) { e.preventDefault(); select(index + move); }
    });
    holder.replaceChildren(svg);
    select(index);
  }

  draw();
  let width = el.clientWidth;
  new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; draw(); } }).observe(el);
}
