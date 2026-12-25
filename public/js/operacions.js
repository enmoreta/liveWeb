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
