// Cursa inventada per a la demostració (/demo/) i les proves: dorsals sense cap relació amb persones reals. Sempre surt la mateixa.
// Els temps finals van del primer a l'últim aproximats de l'edició del 2026.
import { puntsDe } from "./logica.js";

function atzar(llavor) {
  return () => { llavor = (llavor + 0x6d2b79f5) | 0; let t = Math.imul(llavor ^ (llavor >>> 15), 1 | llavor); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const minuts = { trail: [139, 298], expres: [73, 230] };
const sortits = { trail: 88, expres: 140 };
// Fracció aproximada del temps total a cada punt
const fraccio = { trail: { "sant-pere": 0.31, "sant-onofre": 0.52, margalla: 0.76, arribada: 1 }, expres: { "sant-pere": 0.41, margalla: 0.74, arribada: 1 } };

export function simula(cfg) {
  const r = atzar(2027);
  const passos = [];
  let n = 0;
  const afegeix = (punt, dorsal, ms, tipus = "pas") => passos.push({ id: `simulat-${String(++n).padStart(5, "0")}`, punt, dorsal, hora: new Date(ms).toISOString(), tipus, anullat: false, corregit: false });
  for (const c of cfg.curses) {
    const inici = Date.parse(c.sortida);
    const [primer, darrer] = minuts[c.id];
    for (let i = 0; i < sortits[c.id]; i++) {
      const dorsal = c.dorsals[0] + i;
      const total = primer + (darrer - primer) * Math.min(1, (r() + r() + r()) / 2.6);
      const abandona = r() < 0.03 ? puntsDe(cfg, c.id)[1 + Math.floor(r() * (puntsDe(cfg, c.id).length - 2))].id : null;
      if (r() > 0.01) afegeix("sortida", dorsal, inici - (3 + r() * 22) * 60000);
      for (const p of puntsDe(cfg, c.id).slice(1)) {
        const ms = inici + total * fraccio[c.id][p.id] * 60000 * (p.id === "arribada" ? 1 : 0.97 + r() * 0.06);
        if (p.id === abandona) { afegeix(p.id, dorsal, ms, "retirat"); break; }
        if (r() > 0.01) afegeix(p.id, dorsal, ms); // de tant en tant, el voluntari se'n deixa un
      }
    }
  }
  return passos.sort((a, b) => a.hora.localeCompare(b.hora));
}

// Llista de corredors amb noms inventats. Un de cada deu no vol sortir al directe.
export function inscritsInventats(cfg) {
  const noms = ["Maria", "Pau", "Núria", "Jordi", "Laia", "Àlex", "Montse", "Oriol", "Èlia", "Marçal", "Rosa", "Lluís", "Gemma", "Iu"];
  const cognoms = ["Puig", "Vila", "Font", "Serra", "Solà", "Roca", "Güell", "Pla", "de la Riera", "Bosch", "Camps", "Muñoz", "Ribas"];
  return cfg.curses.flatMap((c) => Array.from({ length: c.dorsals[1] - c.dorsals[0] + 1 }, (_, i) => {
    const d = c.dorsals[0] + i;
    return { dorsal: d, nom: `${noms[(d * 5) % 14]} ${cognoms[(d * 7) % 13]} ${cognoms[(d * 3 + 4) % 13]}`, cursa: c.id, public: d % 10 !== 0 };
  }));
}
