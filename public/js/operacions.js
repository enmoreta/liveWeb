// Canvis als passos. Aquest fitxer també va dins del full de Google: si es toca, cal fer «npm run codi-google».

export const esDorsal = (d) => Number.isInteger(d) && d >= 1 && d <= 9999;
export const esHora = (h) => typeof h === "string" && /^\d{4}-\d{2}-\d{2}T/.test(h) && !Number.isNaN(Date.parse(h));

// Aplica una operació a la llista de passos (la modifica). Retorna null si va bé, o el motiu de l'error.
// `punt`: si s'indica, qui ho demana és el control d'aquell punt i només pot tocar els seus passos.
export function aplicaOp(cfg, passos, op, punt = null) {
  if (op.op === "afegir") {
    const p = op.pas ?? {};
    if (typeof p.id !== "string" || !/^[\w-]{8,64}$/.test(p.id)) return "Identificador incorrecte";
    if (!cfg.punts.some((x) => x.id === p.punt)) return "Aquest punt no existeix";
    if (punt && p.punt !== punt) return "Aquest pas és d'un altre control";
    if (!esDorsal(p.dorsal)) return "Dorsal incorrecte";
    if (!esHora(p.hora)) return "Hora incorrecta";
    if (p.tipus !== "pas" && p.tipus !== "retirat") return "Tipus de pas incorrecte";
    if (!passos.some((x) => x.id === p.id)) passos.push({ id: p.id, punt: p.punt, dorsal: p.dorsal, hora: p.hora, tipus: p.tipus, anullat: false, corregit: false });
    return null;
  }
  const pas = passos.find((x) => x.id === op.id);
  if (!pas) return "Aquest pas no existeix";
  if (punt && pas.punt !== punt) return "Aquest pas és d'un altre control";
  if (op.op === "anullar") { pas.anullat = true; return null; }
  if (op.op === "restaurar") { pas.anullat = false; return null; }
  if (op.op === "corregir" && !punt) {
    if (!esDorsal(op.dorsal)) return "Dorsal incorrecte";
    if (!esHora(op.hora)) return "Hora incorrecta";
    Object.assign(pas, { dorsal: op.dorsal, hora: op.hora, corregit: true });
    return null;
  }
  return "Operació desconeguda";
}

// El que veu el públic: per a cada dorsal, el segon en què va passar per cada punt (0 si no hi consta).
// Aquí no hi surt cap identificador. Els retirats no es diuen, però van a sensePrevisio: ningú no els ha d'esperar al punt següent.
// inscrits: [{ dorsal, nom, cursa, public }]. Els noms només hi van si ambNoms, i mai els de qui no hi vol sortir.
export function dadesDirecte(cfg, passos, sortides, inscrits = [], ambNoms = false) {
  const per = {}, darrer = {};
  passos.forEach((p) => {
    const i = cfg.punts.findIndex((x) => x.id === p.punt), t = Math.floor(Date.parse(p.hora) / 1000);
    if (p.anullat || i < 0) return;
    if (!darrer[p.dorsal] || t >= darrer[p.dorsal].t) darrer[p.dorsal] = { t, retirat: p.tipus === "retirat" };
    if (p.punt === "arribada" && p.tipus === "retirat") return;
    const fila = per[p.dorsal] || (per[p.dorsal] = cfg.punts.map(() => 0));
    if (!fila[i] || t < fila[i]) fila[i] = t;
  });
  const noms = {}, curses = {};
  inscrits.forEach((c) => { if (c.cursa) curses[c.dorsal] = c.cursa; if (ambNoms && c.public && c.nom) noms[c.dorsal] = c.nom; });
  return { obert: true, noms, curses, punts: cfg.punts.map((x) => x.id), sortides, sensePrevisio: Object.keys(darrer).filter((d) => darrer[d].retirat).map(Number), corredors: Object.keys(per).map((d) => [Number(d)].concat(per[d])) };
}
