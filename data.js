// Descarga y descifra los archivos que genera ibexapp/crypto.py.
export class WrongPassword extends Error {}
export class NetworkError extends Error {}

let key = null;
let summary = null;
const cache = new Map();

async function get(name) {
  let res;
  try {
    res = await fetch(`data/${name}`, { cache: "no-cache", signal: AbortSignal.timeout(20000) });
    if (res.ok) return new Uint8Array(await res.arrayBuffer());
  } catch { /* sin conexión, sin respuesta o descarga cortada */ }
  throw new NetworkError(name);
}

async function open(name, k) {
  const blob = await get(name);
  let raw;
  try {
    raw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: blob.slice(0, 12), additionalData: new TextEncoder().encode(name) }, k, blob.slice(12));
  } catch {
    throw new WrongPassword();
  }
  return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).json();
}

export async function unlock(password) {
  const meta = JSON.parse(new TextDecoder().decode(await get("meta.json")));
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const k = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: meta.iterations, salt: Uint8Array.from(atob(meta.salt), (c) => c.charCodeAt(0)) },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  summary = await open("summary.bin", k);
  key = k;
  return summary;
}

export function lock() {
  key = summary = null;
  cache.clear();
}

async function load(name) {
  if (!cache.has(name)) cache.set(name, await open(name, key));
  return cache.get(name);
}

export const getSummary = () => summary;
export const loadCompany = (symbol) => load(`c/${symbol}.bin`);
export const loadSector = (slug) => load(`s/${slug}.bin`);
