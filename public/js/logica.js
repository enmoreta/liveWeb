// Regles de la cursa, sense pantalla ni xarxa: les fan servir el mòbil dels voluntaris, l'organització i el servidor.
//
// Un «pas» és { id, punt, dorsal, hora (ISO), tipus: "pas" | "retirat", anullat, corregit }.
// Els canvis viatgen com a operacions { op, opId, ... }. Repetir-ne una no canvia res: si un mòbil no sap si
// l'enviament ha arribat, el pot tornar a enviar sense por.

export { aplicaOp, esDorsal, esHora } from "./operacions.js";

// La cursa d'un dorsal: la de la llista de corredors, si n'hi ha (cfg.inscrits, per dorsal); si no, la del seu número
export const cursaDe = (cfg, dorsal) => {
  const seva = cfg.inscrits?.[dorsal]?.cursa;
  return (seva ? cfg.curses.find((c) => c.id === seva) : cfg.curses.find((c) => dorsal >= c.dorsals[0] && dorsal <= c.dorsals[1])) ?? null;
};
export const nomDe = (cfg, dorsal) => cfg.inscrits?.[dorsal]?.nom ?? "";
export const posaInscrits = (cfg, llista) => { cfg.inscrits = Object.fromEntries((llista ?? []).map((c) => [c.dorsal, c])); };
const foraDeLlista = (cfg, dorsal) => Object.keys(cfg.inscrits ?? {}).length > 0 && !cfg.inscrits[dorsal];

// Per buscar noms: sense accents ni majúscules, i cada paraula ha de ser el començament d'alguna del nom
export const simplifica = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function coincideix(nom, cerca) {
  const paraules = simplifica(nom).split(" "), busca = simplifica(cerca).split(" ").filter(Boolean);
  return busca.length > 0 && busca.every((b) => paraules.some((p) => p.startsWith(b)));
}
export const puntsDe = (cfg, cursaId) => cfg.punts.filter((p) => p.curses[cursaId]);

const fmtHora = new Intl.DateTimeFormat("ca-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
export const hora = (iso) => fmtHora.format(new Date(iso));
export const horaCurta = (iso) => hora(iso).slice(0, 5);
export function durada(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  const d2 = (n) => String(n).padStart(2, "0");
  return `${Math.floor(s / 3600)}:${d2(Math.floor((s % 3600) / 60))}:${d2(s % 60)}`;
}

// Hora d'aquell dia de cursa a partir de «10:32» o «10:32:05», amb el mateix desplaçament horari que la sortida
export function horaDelDia(cfg, text) {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text.trim());
  if (!m || +m[1] > 23 || +m[2] > 59 || +(m[3] ?? 0) > 59) return null;
  const zona = cfg.curses[0].sortida.slice(-6);
  return new Date(`${cfg.dia}T${m[1].padStart(2, "0")}:${m[2]}:${m[3] ?? "00"}${zona}`).toISOString();
}

// Avisos en escriure un dorsal en un control. «repetit» demana confirmació; els altres només informen:
// el pas es desa igualment, perquè un corredor on no toca és justament el que cal saber.
export function avisos(cfg, puntId, dorsal, passosDelPunt, { sortits = null, retirats = [] } = {}) {
  const cursa = cursaDe(cfg, dorsal);
  const punt = cfg.punts.find((p) => p.id === puntId);
  const llista = [];
  const abans = passosDelPunt.filter((p) => !p.anullat && p.dorsal === dorsal).sort((a, b) => a.hora.localeCompare(b.hora))[0];
  if (abans) llista.push({ clau: "repetit", text: `El ${dorsal} ja està apuntat a les ${hora(abans.hora)}` });
  if (!cursa) llista.push({ clau: "desconegut", text: `El ${dorsal} no és de cap cursa` });
  else if (foraDeLlista(cfg, dorsal)) llista.push({ clau: "fora-llista", text: `El ${dorsal} no és a la llista de corredors` });
  else if (!punt.curses[cursa.id]) llista.push({ clau: "fora", text: `Compte: l'${cursa.nom} no passa per aquí`.replace("l'Trail", "la Trail") });
  if (cursa && punt.tipus !== "acces" && sortits && !sortits.includes(dorsal)) llista.push({ clau: "sense-sortida", text: `El ${dorsal} no consta que hagi sortit` });
  if (retirats.includes(dorsal) && !abans) llista.push({ clau: "retirat", text: `El ${dorsal} constava com a retirat` });
  return llista;
}

// Situació de cada corredor que té algun pas
export function corredors(cfg, passos, sortides = {}) {
  const per = new Map();
  for (const p of passos) if (!p.anullat) per.set(p.dorsal, [...(per.get(p.dorsal) ?? []), p]);
  return [...per].map(([dorsal, seus]) => {
    seus.sort((a, b) => a.hora.localeCompare(b.hora));
    const cursa = cursaDe(cfg, dorsal);
    const ruta = cursa ? puntsDe(cfg, cursa.id) : [];
    const inici = cursa ? Date.parse(sortides[cursa.id] ?? cursa.sortida) : null;
    const aPunt = {};
    for (const p of seus) aPunt[p.punt] ??= p; // el primer pas de cada punt és el que val
    const alertes = [];
    const baixa = seus.findLast((p) => p.tipus === "retirat") ?? null;
    const despres = baixa && seus.some((p) => p.tipus === "pas" && p.hora > baixa.hora);
    if (despres) alertes.push(`Constava com a retirat (${horaCurta(baixa.hora)}) i ha passat després`);
    if (!cursa) alertes.push("Dorsal que no és de cap cursa");
    else if (foraDeLlista(cfg, dorsal)) alertes.push("No és a la llista de corredors");
    const ultim = ruta.findLastIndex((p) => aPunt[p.id]);
    const saltats = ruta.slice(0, Math.max(ultim, 0)).filter((p) => !aPunt[p.id]);
    for (const p of saltats) alertes.push(p.tipus === "acces" ? "No consta a l'accés a la sortida" : `Sense pas a ${p.nom}`);
    for (const p of cfg.punts) if (cursa && aPunt[p.id] && !p.curses[cursa.id]) alertes.push(`Vist a ${p.nom}, fora del seu recorregut`);
    const tard = ruta.filter((p) => aPunt[p.id]?.tipus === "pas" && p.curses[cursa.id].tall && Date.parse(aPunt[p.id].hora) > inici + p.curses[cursa.id].tall * 60000);
    for (const p of tard) alertes.push(`Fora de temps a ${p.nom}`);
    return {
      dorsal, cursa: cursa?.id ?? null, aPunt, ultim, darrer: seus.at(-1), alertes,
      retirat: baixa && !despres ? baixa : null,
      acabat: Boolean(aPunt.arribada && aPunt.arribada.tipus === "pas"),
    };
  }).sort((a, b) => a.dorsal - b.dorsal);
}

// Per cada cursa i punt: qui ha passat i qui falta. «Falten» són els que han sortit, no s'han retirat i no consten ni en aquest punt ni en cap de posterior.
export function resum(cfg, llista, ara, sortides = {}) {
  return cfg.curses.map((c) => {
    const seus = llista.filter((x) => x.cursa === c.id);
    const inici = Date.parse(sortides[c.id] ?? c.sortida);
    const punts = puntsDe(cfg, c.id).map((p, i) => {
      const tall = p.curses[c.id].tall ? inici + p.curses[c.id].tall * 60000 : null;
      return {
        id: p.id, nom: p.nom, curt: p.curt, tipus: p.tipus ?? "pas", km: p.curses[c.id].km,
        passats: seus.filter((x) => x.aPunt[p.id]?.tipus === "pas").length,
        falten: p.tipus === "acces" ? [] : seus.filter((x) => !x.retirat && x.ultim < i).map((x) => x.dorsal),
        // No els van apuntar aquí, però consten més endavant: no són perduts
        senseApuntar: seus.filter((x) => !x.aPunt[p.id] && x.ultim > i).map((x) => x.dorsal),
        retirats: seus.filter((x) => x.retirat?.punt === p.id).map((x) => x.dorsal),
        retiratsAbans: seus.filter((x) => x.retirat && x.ultim < i).length,
        tall: tall && new Date(tall).toISOString(),
        estatTall: !tall ? null : ara > tall ? "passat" : tall - ara <= 15 * 60000 ? "a-prop" : "lluny",
      };
    });
    return {
      id: c.id, nom: c.nom, color: c.color, inici: new Date(inici).toISOString(), punts,
      sortits: seus.length, arribats: seus.filter((x) => x.acabat).length, retirats: seus.filter((x) => x.retirat).length,
      enCursa: seus.filter((x) => !x.acabat && !x.retirat).map((x) => x.dorsal),
    };
  });
}

// Per obrir a l'Excel en català o castellà: punt i coma, i BOM perquè surtin bé els accents
export function csv(cfg, llista, sortides = {}) {
  const cap = ["Dorsal", "Nom", "Cursa", ...cfg.punts.flatMap((p) => (p.tipus === "acces" ? [p.nom] : [p.nom, `Temps ${p.curt}`])), "Estat", "Avisos"];
  const files = llista.map((x) => {
    const c = cfg.curses.find((y) => y.id === x.cursa);
    const inici = c && Date.parse(sortides[c.id] ?? c.sortida);
    // Un nom que comencés per «=» o similar, l'Excel l'executaria com a fórmula
    return [x.dorsal, nomDe(cfg, x.dorsal).replace(/^[=+@-]/, "'$&"), c?.nom ?? "", ...cfg.punts.flatMap((p) => {
      const h = x.aPunt[p.id]?.hora;
      return p.tipus === "acces" ? [h ? hora(h) : ""] : [h ? hora(h) : "", h && c ? durada(Date.parse(h) - inici) : ""];
    }), x.acabat ? "Arribat" : x.retirat ? "Retirat" : "En cursa", x.alertes.join(" · ")];
  });
  return "\ufeff" + [cap, ...files].map((f) => f.map((v) => (/[;"\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : v)).join(";")).join("\r\n") + "\r\n";
}
