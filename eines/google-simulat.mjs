// Imita el tros de Google que fa servir google/Codi.gs, per provar-lo sense connexió.
// No prova Google de debò: permisos, publicació i velocitat s'han de comprovar amb el full real.
import vm from "node:vm";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { codiGoogle } from "./codi-google.mjs";

class Pestanya {
  constructor(nom) { this.nom = nom; this.files = []; this.max = 1000; }
  getLastRow() { return this.files.findLastIndex((f) => f?.some((v) => v !== "" && v !== undefined)) + 1; }
  getMaxRows() { return this.max; }
  insertRowsAfter(_, n) { this.max += n; }
  setName(n) { this.nom = n; return this; }
  setFrozenRows() {} setColumnWidth() {}
  protect() { const p = { setWarningOnly: () => p, setDescription: () => p }; return p; }
  getRange(f, c, nf = 1, nc = 1) {
    if (typeof f === "string") { const [a, b = a] = f.split(":"); const col = (x) => x.charCodeAt(0) - 64; [f, c, nf, nc] = [+a.slice(1), col(a), +b.slice(1) - +a.slice(1) + 1, col(b) - col(a) + 1]; }
    if (f + nf - 1 > this.max || f < 1 || nf < 1 || nc < 1) throw new Error("Rang incorrecte");
    const r = {
      getValues: () => Array.from({ length: nf }, (_, i) => Array.from({ length: nc }, (_, j) => this.files[f - 1 + i]?.[c - 1 + j] ?? "")),
      getValue: () => r.getValues()[0][0],
      setValues: (v) => {
        if (v.length !== nf || v.some((x) => x.length !== nc)) throw new Error("Les dimensions no coincideixen");
        v.forEach((x, i) => { const fila = (this.files[f - 1 + i] ??= []); x.forEach((y, j) => (fila[c - 1 + j] = y)); });
        return r;
      },
      setNumberFormat: () => r, setFontWeight: () => r,
    };
    return r;
  }
}

export async function creaGoogle() {
  const pestanyes = [], props = new Map(), cau = new Map(), lectures = { props: 0 };
  let agafat = false;
  const full = { getSheetByName: (n) => pestanyes.find((p) => p.nom === n) ?? null, insertSheet: (n) => { const p = new Pestanya(n); pestanyes.push(p); return p; } };
  const ui = { alert: () => "SI", ButtonSet: {}, Button: { YES: "SI" } };
  const ctx = vm.createContext({
    console,
    SpreadsheetApp: { getActiveSpreadsheet: () => full, flush() {}, getUi: () => ui },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (lectures.props++, props.get(k) ?? null), setProperty: (k, v) => props.set(k, v), deleteProperty: (k) => props.delete(k) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cau.get(k) ?? null, put: (k, v) => { if (v.length > 1e5) throw new Error("Massa gran per a la memòria cau"); cau.set(k, v); }, removeAll: (ks) => ks.forEach((k) => cau.delete(k)) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => (agafat ? false : (agafat = true)), waitLock() { agafat = true; }, releaseLock() { agafat = false; } }) },
    Utilities: { getUuid: randomUUID, formatDate: (d, z, f) => { const t = new Intl.DateTimeFormat("sv-SE", { timeZone: z, dateStyle: "short", timeStyle: "medium" }).format(d); return f === "HH:mm:ss" ? t.slice(11) : f.includes(".") ? t.replaceAll(":", ".") : t; } },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ t, setMimeType() { return this; } }) },
  });
  vm.runInContext(await codiGoogle(), ctx, { filename: "Codi.gs" });
  return { ctx, props, cau, lectures, llegeix: (parameter = {}) => JSON.parse(ctx.doGet({ parameter }).t), pestanya: (n) => full.getSheetByName(n), pestanyes, codis: () => JSON.parse(props.get("codis")), envia: (d) => JSON.parse(ctx.doPost({ postData: { contents: typeof d === "string" ? d : JSON.stringify(d) } }).t) };
}

// Per HTTP, com Google: respon a GET i POST amb una redirecció, i rebutja la petició de permís previ (OPTIONS)
export function servidorGoogle(google, retard = 300) {
  const respostes = new Map();
  return createServer(async (req, res) => {
    const id = new URL(req.url, "http://x").searchParams.get("r");
    if (req.method === "OPTIONS") return res.writeHead(405).end();
    if (id) return res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }).end(respostes.get(id));
    let cos = ""; for await (const t of req) cos += t;
    await new Promise((r) => setTimeout(r, retard));
    const nou = randomUUID(); respostes.set(nou, JSON.stringify(req.method === "GET" ? google.llegeix(Object.fromEntries(new URL(req.url, "http://x").searchParams)) : google.envia(cos)));
    res.writeHead(302, { location: `/echo?r=${nou}`, "access-control-allow-origin": "*" }).end();
  });
}
