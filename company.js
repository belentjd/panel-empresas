import { day, euro, euroFine, h, month, monthsBefore, num, pct, pctSigned, perText } from "./dom.js";
import { getSummary, loadCompany, loadSector } from "./data.js";
import { lineChart } from "./chart.js";
import { failure } from "./app.js";

const TABS = [["datos", "Datos"], ["noticias", "Noticias"], ["sector", "Sector"]];
const PERIODS = [["1M", 1, "1 mes"], ["6M", 6, "6 meses"], ["1A", 12, "1 año"], ["5A", 60, "5 años"], ["10A", 120, "10 años"]];
let current = 0;

export async function renderCompany(root, symbol, tab) {
  const turn = ++current;
  const company = getSummary().companies.find((c) => c.symbol === symbol);
  const main = h("main", {}, h("p", { class: "notice", role: "status" }, "Cargando…"));
  root.replaceChildren(header(company, tab), main);
  if (company.price == null) {
    return main.replaceChildren(h("p", { class: "notice" }, "Todavía no hay datos de esta empresa"));
  }
  try {
    const data = await (tab === "sector" ? loadSector(company.sectorSlug) : loadCompany(symbol));
    if (turn !== current) return; // ya se ha abierto otra cosa
    main.replaceChildren();
    ({ datos, noticias, sector })[tab](main, company, data);
  } catch (e) {
    if (turn !== current) return;
    const message = failure(e, () => renderCompany(root, symbol, tab));
    if (message) main.replaceChildren(message);
  }
}

function header(c, tab) {
  const age = c.date && Math.floor((Date.now() - Date.parse(c.date)) / 864e5);
  return h("header", { class: "company" },
    h("a", { class: "back", href: "#/" }, "Buscar otra empresa"),
    h("div", { class: "title" },
      h("h1", {}, c.name),
      !c.ibex && h("span", { class: "tag" }, "No IBEX"),
      c.price != null && h("span", { class: "price" }, euro(c.price))),
    c.date && h("p", { class: "date" }, `Cierre del ${day(c.date)}`),
    age > 4 && h("p", { class: "stale" }, `Datos de hace ${age} días`),
    h("nav", { "aria-label": "Apartados" }, TABS.map(([id, text]) =>
      h("a", { href: `#/e/${c.symbol}/${id}`, "aria-current": id === tab && "page" }, text))));
}

function periodPicker(options, start, onpick) {
  const buttons = options.map(([id, months, long]) =>
    h("button", { "aria-pressed": String(id === start), title: long, onclick: () => pick(id, months) }, id));
  const pick = (id, months) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.textContent === id)));
    onpick(months);
  };
  return h("div", { class: "periods", role: "group", "aria-label": "Periodo" }, buttons);
}

/* ---------- Datos ---------- */

function datos(main, c, d) {
  main.append(per(c, d), priceSection(d), dividends(c, d),
    h("a", { class: "forum", href: d.forum, target: "_blank", rel: "noopener noreferrer" }, "Foro en Investing"));
  drawPrice(main.querySelector(".chart"), d, 6);
}

function per(c, d) {
  const usable = c.per.value != null;
  return h("section", { class: "per" },
    h("h2", {}, "PER"),
    h("div", { class: "per-main" },
      h("span", { class: usable ? "per-value" : "per-value word" }, perText(c.per)),
      h("span", { class: "per-sector" }, `Sector: ${c.sectorPer == null ? "sin comparación" : num(c.sectorPer)}`),
      c.belowSector && h("span", { class: "below" }, "Inferior al sector")),
    ruler(c),
    c.per.status === "aproximado" && h("p", { class: "hint" }, "Beneficio convertido desde dólares"),
    h("dl", { class: "facts" },
      h("div", {}, h("dt", {}, "PER previsto"), h("dd", {}, d.forwardPe > 0 ? num(d.forwardPe) : "Sin dato")),
      h("div", {}, h("dt", {}, "Beneficio por acción"), h("dd", {}, d.eps == null ? "Sin dato" : euro(d.eps)))));
}

/** Regla con el PER de cada empresa del sector; la consultada, destacada. */
function ruler(c) {
  if (c.sectorPer == null) return null;
  const peers = getSummary().companies.filter((p) => p.sector === c.sector && p.per.value != null && !p.stale);
  const top = Math.max(...peers.map((p) => p.per.value));
  const end = Math.min(top * 1.05, c.sectorPer * 3); // un PER enorme no debe aplastar al resto
  const at = (v) => `${Math.min(100, (v / end) * 100)}%`;
  const mark = (cls, v) => { const m = h("i", { class: cls }); m.style.left = at(v); return m; };
  return h("div", { class: "ruler", role: "img",
    "aria-label": `PER de las ${peers.length} empresas del sector, de ${num(Math.min(...peers.map((p) => p.per.value)))} a ${num(top)}` },
    h("div", { class: "track" },
      mark("median", c.sectorPer),
      peers.filter((p) => p.symbol !== c.symbol).map((p) => mark("peer-dot", p.per.value)),
      c.per.value != null && mark("own-dot", c.per.value)),
    h("div", { class: "ends" }, h("span", {}, "0, más barata"), h("span", {}, end < top ? `${num(end)} o más` : num(end))));
}

function priceSection(d) {
  const section = h("section", { class: "history" },
    h("h2", {}, "Cotización"),
    periodPicker(PERIODS, "6M", (m) => drawPrice(section.querySelector(".chart"), d, m)),
    h("div", { class: "chart" }),
    h("p", { class: "hint since" }),
    d.cutDate && h("p", { class: "hint" }, `Histórico anterior no fiable: la gráfica empieza el ${day(d.cutDate)}`));
  return section;
}

function drawPrice(el, d, months) {
  const from = monthsBefore(d.prices.at(-1)[0], months), first = d.prices[0][0];
  const points = d.prices.filter(([date]) => date >= from);
  lineChart(el, [{ name: "Precio", points, cls: "own" }], { format: euro, axis: (v) => num(v), label: "Evolución del precio" });
  // Margen de una semana: el histórico de 10 años puede empezar unos días después.
  const short = Date.parse(first) - Date.parse(from) > 7 * 864e5;
  el.parentElement.querySelector(".since").textContent = short && !d.cutDate ? `Datos desde ${month(first)}` : "";
}

function dividends(c, d) {
  const section = h("section", { class: "dividends" }, h("h2", {}, "Dividendos"));
  if (!d.dividends.length) {
    section.append(h("p", {}, d.cutDate ? "Sin dividendos en el periodo disponible" : "No ha pagado dividendos en los últimos 10 años"));
    return section;
  }
  const years = new Map();
  for (const [date, v] of d.dividends) years.set(date.slice(0, 4), (years.get(date.slice(0, 4)) ?? 0) + v);
  for (let y = +d.dividends[0][0].slice(0, 4); y <= +c.date.slice(0, 4); y++) years.set(String(y), years.get(String(y)) ?? 0);
  const top = Math.max(...years.values());
  section.append(
    h("p", { class: "yield" }, h("strong", {}, pct(c.yield)), ` al año: ${euro(d.dividend12m)} por acción en los últimos 12 meses`),
    ...(d.dividendMismatch ? [
      h("p", { class: "hint" }, "Yahoo indica otra cifra; compruébala"),
      h("p", { class: "hint" }, "Puede incluir pagos extraordinarios que no se repitan."),
    ] : []),
    h("div", { class: "years" }, [...years].sort().reverse().map(([year, v]) => {
      const bar = h("i", {});
      bar.style.width = `${(v / top) * 100}%`;
      return h("div", { class: "year-row" }, h("span", {}, year), h("span", { class: "bar" }, bar), h("span", { class: "amount" }, euro(v)));
    })),
    h("details", {}, h("summary", {}, "Ver todos los pagos"),
      h("ul", {}, [...d.dividends].reverse().map(([date, v]) =>
        h("li", { class: "payment" }, h("span", {}, day(date)), h("span", {}, euroFine(v)))))));
  return section;
}

/* ---------- Noticias ---------- */

function noticias(main, c, d) {
  const items = d.news.filter((n) => n.url.startsWith("https://"));
  main.append(h("section", { class: "news" }, items.length
    ? h("ul", {}, items.map((n) => h("li", { class: "news-item" },
      h("a", { href: n.url, target: "_blank", rel: "noopener noreferrer" }, n.title),
      h("p", {}, `${n.source}, ${day(n.published)}`))))
    : h("p", {}, "No hay noticias recientes")));
}

/* ---------- Sector ---------- */

const ORDERS = {
  per: ["PER, de menor a mayor", (p) => p.per.value ?? Infinity],
  yield: ["Dividendo, de mayor a menor", (p) => -(p.yield ?? -1)],
  y1: ["Variación en 1 año", (p) => -(p.y1 ?? -Infinity)],
};

function sector(main, c, { series }) {
  const peers = getSummary().companies.filter((p) => p.sector === c.sector);
  const color = new Map(peers.map((p, i) => [p.symbol, `s${i + 1}`])); // el color es de la empresa, no de su puesto
  const list = h("ul", { class: "peers" });
  const select = h("select", { id: "order", onchange: () => fill() },
    Object.entries(ORDERS).map(([id, [text]]) => h("option", { value: id }, text)));
  const fill = () => {
    const by = ORDERS[select.value][1];
    list.replaceChildren(...[...peers].sort((a, b) => a.stale - b.stale || (by(a) === by(b) ? a.name.localeCompare(b.name, "es") : by(a) - by(b)))
      .map((p) => peerRow(p, p.symbol === c.symbol)));
  };
  fill();

  const old = peers.filter((p) => p.stale).map((p) => p.name);
  const shown = peers.filter((p) => !p.stale && series[p.symbol]?.length > 1);
  const chart = h("div", { class: "chart" }), since = h("p", { class: "hint" });
  const draw = (months) => {
    const last = shown.map((p) => series[p.symbol].at(-1)[0]).sort().at(-1);
    const wanted = monthsBefore(last, months);
    const from = [wanted, ...shown.map((p) => series[p.symbol][0][0])].sort().at(-1);
    lineChart(chart, shown.map((p) => {
      const pts = series[p.symbol].filter(([d]) => d >= from);
      return { name: p.name, cls: color.get(p.symbol), strong: p.symbol === c.symbol, points: pts.map(([d, v]) => [d, (v / pts[0][1]) * 100]) };
    }), { format: num, axis: (v) => String(Math.round(v)), label: "Evolución de las empresas del sector, todas desde 100" });
    since.textContent = Date.parse(from) - Date.parse(wanted) > 14 * 864e5
      ? `Desde ${month(from)}, cuando hay datos de todas` : "";
  };
  main.append(
    h("section", {}, h("h2", {}, c.sector),
      h("label", { class: "order", for: "order" }, "Ordenar por ", select), list,
      ...(peers.some((p) => p.dividendMismatch) ? [h("p", { class: "hint" }, "* Puede incluir pagos extraordinarios o no coincidir con Yahoo")] : [])),
    h("section", {}, h("h2", {}, "Evolución comparada"),
      h("p", { class: "hint" }, "Todas empiezan en 100: 120 significa que ha subido un 20 %."),
      shown.length > 0 && periodPicker(PERIODS.slice(1, 4), "1A", draw), chart, since,
      old.length > 0 && h("p", { class: "hint" }, `Sin ${old.join(", ")}: sus datos son antiguos`)));
  if (shown.length) draw(12);
  else since.textContent = "No hay datos recientes para comparar";
}

function peerRow(p, own) {
  const cell = (label, value, cls = "") => h("span", { class: "cell" }, h("small", {}, label), h("b", { class: cls }, value));
  const trend = (v) => (v == null ? "" : v < 0 ? "down" : "up");
  return h("li", {}, h("a", { class: "peer", href: `#/e/${p.symbol}/datos`, "aria-current": own && "true" },
    h("span", { class: "peer-top" },
      h("span", { class: "peer-name" }, p.name),
      !p.ibex && h("span", { class: "tag" }, "No IBEX"),
      h("span", { class: "peer-price" }, p.price == null ? "Sin dato" : euro(p.price))),
    p.stale && h("span", { class: "peer-old" }, `Datos del ${day(p.date)}`),
    h("span", { class: "peer-cells" },
      cell("PER", perText(p.per)), cell("Dividendo", pct(p.yield) + (p.dividendMismatch ? "*" : "")),
      cell("1 mes", pctSigned(p.m1), trend(p.m1)), cell("1 año", pctSigned(p.y1), trend(p.y1)),
      cell("5 años", pctSigned(p.y5), `y5 ${trend(p.y5)}`))));
}
