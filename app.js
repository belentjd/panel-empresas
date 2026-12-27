import { h } from "./dom.js";
import { getSummary, lock, NetworkError, unlock, WrongPassword } from "./data.js";
import { renderCompany } from "./company.js";

const SAVED = "ibexapp.password";
const root = document.getElementById("app");
let query = "";

const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

function show(...nodes) {
  root.replaceChildren(...nodes);
}

const CHANGED = "La contraseña guardada ya no sirve. Escribe la nueva.";

/** Mensaje para cualquier fallo; si la contraseña ha cambiado, vuelve a pedirla y devuelve null. */
export function failure(e, retry) {
  if (e instanceof WrongPassword) {
    forget();
    renderLogin(CHANGED);
    return null;
  }
  const network = e instanceof NetworkError;
  if (!network) console.error(e);
  return h("div", { class: "notice", role: "alert" },
    h("p", {}, network ? "No se han podido cargar los datos. Comprueba la conexión."
      : "Algo ha fallado al abrir los datos. Si se repite, actualiza el navegador."),
    h("button", { class: "primary", onclick: retry }, "Reintentar"));
}

function forget() {
  localStorage.removeItem(SAVED);
  lock();
}

function renderLogin(message) {
  const input = h("input", { id: "password", type: "password", autocomplete: "current-password", required: true });
  const remember = h("input", { type: "checkbox" });
  const button = h("button", { class: "primary" }, "Abrir");
  const error = h("p", { class: "error", role: "alert" }, message ?? "");
  const submit = (e) => {
    e.preventDefault();
    button.disabled = true;
    button.textContent = "Abriendo…";
    enter(input.value, remember.checked, "Contraseña incorrecta");
  };
  show(h("main", { class: "login" },
    h("h1", {}, "Empresas de la bolsa española"),
    h("form", { onsubmit: submit },
      h("label", { for: "password" }, "Contraseña"), input,
      h("label", { class: "check" }, remember, "Recordar en este móvil"),
      error, button)));
  input.focus();
}

async function enter(password, remember, wrongMessage) {
  try {
    await unlock(password);
  } catch (e) {
    if (e instanceof WrongPassword) {
      localStorage.removeItem(SAVED);
      return renderLogin(wrongMessage);
    }
    return show(h("main", {}, failure(e, () => enter(password, remember, wrongMessage))));
  }
  if (remember) localStorage.setItem(SAVED, password);
  route();
}

function renderSearch() {
  const companies = [...getSummary().companies].sort((a, b) => a.name.localeCompare(b.name, "es"));
  const list = h("ul", { class: "companies" });
  const empty = h("p", { class: "notice", role: "status" });
  const input = h("input", { id: "search", type: "search", autocomplete: "off", placeholder: "Nombre o símbolo", value: query });
  const update = () => {
    query = input.value;
    const q = plain(query);
    const found = companies.filter((c) => [c.name, ...c.aliases].some((n) => plain(n).includes(q)) || plain(c.symbol.replace(".MC", "")).startsWith(q));
    list.replaceChildren(...found.map((c) => h("li", {},
      h("a", { class: "company-row", href: `#/e/${c.symbol}/datos` },
        h("span", { class: "company-name" }, c.name),
        !c.ibex && h("span", { class: "tag" }, "No IBEX"),
        h("span", { class: "company-sector" }, c.sector)))));
    empty.textContent = found.length ? "" : "No hay ninguna empresa con ese nombre";
  };
  input.addEventListener("input", update);
  update();
  show(
    h("header", { class: "search" }, h("label", { for: "search" }, "Buscar empresa"), input),
    h("main", {}, empty, list,
      h("button", { class: "quiet", onclick: () => { forget(); query = ""; location.hash = "#/"; renderLogin(); } },
        "Olvidar contraseña")));
}

function route() {
  if (!getSummary()) return;
  const [, page, symbol, tab] = location.hash.split("/");
  const known = getSummary().companies.some((c) => c.symbol === symbol);
  if (page === "e" && known) renderCompany(root, symbol, ["datos", "noticias", "sector"].includes(tab) ? tab : "datos");
  else renderSearch();
  scrollTo(0, 0);
}

addEventListener("hashchange", route);
const saved = localStorage.getItem(SAVED);
if (saved) {
  show(h("p", { class: "notice", role: "status" }, "Abriendo…"));
  enter(saved, true, CHANGED);
} else renderLogin();
