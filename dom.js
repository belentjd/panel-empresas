// Crear elementos y dar formato. El texto entra siempre como texto, nunca como HTML.
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

const nf = (min, max = min, extra = {}) =>
  new Intl.NumberFormat("es-ES", { minimumFractionDigits: min, maximumFractionDigits: max, ...extra });
const one = nf(1), two = nf(2), four = nf(2, 4), signed = nf(1, 1, { signDisplay: "exceptZero" });

export const num = (v) => one.format(v);
export const euro = (v) => `${two.format(v)}\u00a0€`;
export const euroFine = (v) => `${four.format(v)}\u00a0€`;
export const pct = (v) => (v == null ? "—" : `${one.format(v * 100)}\u00a0%`);
export const pctSigned = (v) => (v == null ? "—" : `${signed.format(v * 100)}\u00a0%`);

const MONTHS = "ene feb mar abr may jun jul ago sep oct nov dic".split(" ");
const LONG = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" ");
export const day = (iso) => `${+iso.slice(8, 10)} ${MONTHS[iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}`;
export const month = (iso) => `${LONG[iso.slice(5, 7) - 1]} de ${iso.slice(0, 4)}`;
export const shortMonth = (iso) => `${MONTHS[iso.slice(5, 7) - 1]} ${iso.slice(2, 4)}`;

export function monthsBefore(iso, n) {
  const total = +iso.slice(0, 4) * 12 + (iso.slice(5, 7) - 1) - n;
  const y = Math.floor(total / 12), m = (total % 12) + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const p = (v) => String(v).padStart(2, "0");
  return `${y}-${p(m)}-${p(Math.min(+iso.slice(8, 10), last))}`;
}

export const PER_TEXT = { perdidas: "Pérdidas", sin_dato: "Sin dato", dudoso: "Dato dudoso" };
export const perText = (per) => PER_TEXT[per.status] ?? num(per.value);
