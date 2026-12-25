/**
 * Controls de pas del Trail Balcó de l'Empordà. Fitxer generat amb «npm run codi-google»: no l'editis aquí.
 * @OnlyCurrentDoc
 */

const CFG = {
  "curses": [
    "trail",
    "expres"
  ],
  "punts": [
    {
      "id": "sortida",
      "nom": "Accés a la sortida"
    },
    {
      "id": "sant-pere",
      "nom": "Sant Pere de Rodes"
    },
    {
      "id": "sant-onofre",
      "nom": "Sant Onofre"
    },
    {
      "id": "margalla",
      "nom": "Bosc de la Margalla"
    },
    {
      "id": "arribada",
      "nom": "Arribada"
    }
  ]
};

// Canvis als passos. Aquest fitxer també va dins del full de Google: si es toca, cal fer «npm run codi-google».

const esDorsal = (d) => Number.isInteger(d) && d >= 1 && d <= 9999;
const esHora = (h) => typeof h === "string" && /^\d{4}-\d{2}-\d{2}T/.test(h) && !Number.isNaN(Date.parse(h));

// Aplica una operació a la llista de passos (la modifica). Retorna null si va bé, o el motiu de l'error.
// `punt`: si s'indica, qui ho demana és el control d'aquell punt i només pot tocar els seus passos.
function aplicaOp(cfg, passos, op, punt = null) {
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

// ---------- Full de Google: rep els passos dels controls i serveix els resultats ----------

const CAP_PASSOS = ["Hora", "Dorsal", "Control", "Què ha fet", "Anul·lat", "Corregit", "Hora completa (UTC)", "Identificador"];
const CAP_REGISTRE = ["Rebut", "Qui", "Què", "Resultat", "Detall"];

// Menú «Cursa» del full
function onOpen() {
  SpreadsheetApp.getUi().createMenu("Cursa")
    .addItem("Prepara el full", "prepara")
    .addItem("Arxiva els passos i comença de zero", "arxiva")
    .addItem("Canvia tots els codis", "canviaCodis")
    .addToUi();
}

// Crea les pestanyes i els codis que faltin. Es pot repetir: no esborra res.
function prepara() {
  const full = SpreadsheetApp.getActiveSpreadsheet();
  pestanya(full, "Passos", CAP_PASSOS);
  pestanya(full, "Registre", CAP_REGISTRE);
  const codis = llegeixCodis() || { punts: {} };
  if (!codis.organitzacio) codis.organitzacio = nouCodi(8);
  CFG.punts.forEach((p) => { if (!codis.punts[p.id]) codis.punts[p.id] = nouCodi(6); });
  PropertiesService.getScriptProperties().setProperty("codis", JSON.stringify(codis));
  escriuEnllacos(full, codis);
}

function canviaCodis() {
  if (!confirma("Els enllaços que ja has repartit deixaran de funcionar. Vols canviar tots els codis?")) return;
  PropertiesService.getScriptProperties().deleteProperty("codis");
  prepara();
}

// No esborra res: els passos d'ara queden en una pestanya amb la data
function arxiva() {
  if (!confirma("Els passos d'ara es guardaran en una altra pestanya i les pantalles quedaran buides. Continuem?")) return;
  const cadenat = LockService.getScriptLock();
  cadenat.waitLock(30000);
  try {
    const full = SpreadsheetApp.getActiveSpreadsheet();
    const quan = Utilities.formatDate(new Date(), "Europe/Madrid", "yyyy-MM-dd HH.mm.ss");
    ["Passos", "Registre"].forEach((nom) => { const p = full.getSheetByName(nom); if (p) p.setName(nom + " " + quan); });
    PropertiesService.getScriptProperties().deleteProperty("sortides");
    prepara();
    SpreadsheetApp.flush();
  } finally { cadenat.releaseLock(); }
}

function confirma(text) {
  const ui = SpreadsheetApp.getUi();
  return ui.alert(text, ui.ButtonSet.YES_NO) === ui.Button.YES;
}

function pestanya(full, nom, capcalera) {
  const ja = full.getSheetByName(nom);
  if (ja) return ja;
  const p = full.insertSheet(nom);
  // Tot com a text, perquè el full no converteixi hores ni identificadors
  p.getRange(1, 1, p.getMaxRows(), capcalera.length).setNumberFormat("@");
  p.getRange(1, 1, 1, capcalera.length).setValues([capcalera]).setFontWeight("bold");
  p.setFrozenRows(1);
  p.protect().setWarningOnly(true).setDescription("Les correccions es fan des de la pantalla d'organització");
  return p;
}

function escriuEnllacos(full, codis) {
  const p = full.getSheetByName("Enllaços") || full.insertSheet("Enllaços");
  if (!p.getRange("B1").getValue()) p.getRange("A1:B1").setValues([["Adreça de la web", "http://localhost:5183"]]);
  const files = [["Organització", codis.organitzacio, '=$B$1&"/organitzacio/#codi=' + codis.organitzacio + '"']]
    .concat(CFG.punts.map((x) => [x.nom, codis.punts[x.id], '=$B$1&"/control/#punt=' + x.id + "&codi=" + codis.punts[x.id] + '"']));
  p.getRange(3, 1, 1, 3).setValues([["Pantalla", "Codi", "Enllaç"]]).setFontWeight("bold");
  p.getRange(4, 1, files.length, 3).setValues(files);
  p.setColumnWidth(1, 180);
  p.setColumnWidth(3, 480);
}

function nouCodi(n) {
  // Dels identificadors aleatoris de Google, sense lletres que es confonguin
  const lletres = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let codi = "";
  while (codi.length < n) {
    const hex = Utilities.getUuid().replace(/-/g, "").slice(0, 12); // els primers dígits; el 13è és sempre un 4
    for (let i = 0; i < 12 && codi.length < n; i += 2) { const v = parseInt(hex.substr(i, 2), 16); if (v < 248) codi += lletres[v % 31]; }
  }
  return codi;
}

function llegeixCodis() { return JSON.parse(PropertiesService.getScriptProperties().getProperty("codis") || "null"); }
function llegeixSortides() { return JSON.parse(PropertiesService.getScriptProperties().getProperty("sortides") || "{}"); }

const aFila = (p) => [Utilities.formatDate(new Date(p.hora), "Europe/Madrid", "HH:mm:ss"), String(p.dorsal), nomPunt(p.punt), p.tipus === "retirat" ? "Retirat" : "Ha passat", p.anullat ? "Sí" : "", p.corregit ? "Sí" : "", p.hora, p.id];
const nomPunt = (id) => CFG.punts.find((x) => x.id === id).nom;

function llegeixPassos(p) {
  const n = p.getLastRow() - 1;
  if (n < 1) return [];
  const passos = [];
  p.getRange(2, 1, n, CAP_PASSOS.length).getValues().forEach((f, i) => {
    const punt = CFG.punts.find((x) => x.nom === f[2]);
    const pas = { id: String(f[7]), punt: punt && punt.id, dorsal: Number(f[1]), hora: String(f[6]), tipus: f[3] === "Retirat" ? "retirat" : "pas", anullat: f[4] === "Sí", corregit: f[5] === "Sí" };
    // Una fila tocada a mà que ja no s'entén no ha d'aturar la resta
    if (punt && pas.id && esDorsal(pas.dorsal) && esHora(pas.hora)) passos.push({ pas, fila: i + 2 });
  });
  return passos;
}

function afegeixFiles(p, files) {
  if (!files.length) return;
  // Un full nou té 1.000 files i no creix sol
  const falten = p.getLastRow() + files.length - p.getMaxRows();
  if (falten > 0) p.insertRowsAfter(p.getMaxRows(), falten + 500);
  p.getRange(p.getLastRow() + 1, 1, files.length, files[0].length).setNumberFormat("@").setValues(files);
}

function aplica(ops, punt) {
  const full = SpreadsheetApp.getActiveSpreadsheet();
  const p = full.getSheetByName("Passos");
  const llegits = llegeixPassos(p);
  const passos = llegits.map((x) => x.pas);
  const abans = passos.map((x) => JSON.stringify(x));
  const sortides = llegeixSortides();
  const fetes = [], errors = [], registre = [];
  const rebut = Utilities.formatDate(new Date(), "Europe/Madrid", "yyyy-MM-dd HH:mm:ss");
  ops.forEach((op) => {
    let error;
    if (op.op === "sortida" && !punt) {
      error = CFG.curses.indexOf(op.cursa) >= 0 && esHora(op.hora) ? null : "Hora de sortida incorrecta";
      if (!error) sortides[op.cursa] = op.hora;
    } else error = aplicaOp(CFG, passos, op, punt);
    if (error) errors.push({ opId: op.opId, error }); else fetes.push(op.opId);
    registre.push([rebut, punt ? nomPunt(punt) : "Organització", String(op.op).slice(0, 20).replace(/^[=+@-]/, "'$&"), error || "Fet", JSON.stringify(op).slice(0, 2000)]);
  });
  // Primer el registre: si res fallés després, des d'aquí es pot refer tot
  afegeixFiles(full.getSheetByName("Registre"), registre);
  abans.forEach((t, i) => { if (JSON.stringify(passos[i]) !== t) p.getRange(llegits[i].fila, 1, 1, CAP_PASSOS.length).setValues([aFila(passos[i])]); });
  afegeixFiles(p, passos.slice(abans.length).map(aFila));
  if (ops.some((op) => op.op === "sortida")) PropertiesService.getScriptProperties().setProperty("sortides", JSON.stringify(sortides));
  SpreadsheetApp.flush();
  return { fetes, errors, passos };
}

function respon(d) {
  const codis = llegeixCodis();
  if (!codis) return { status: 503, error: "Falta preparar el full: menú Cursa → Prepara el full" };
  const punt = d.accio === "control" ? String(d.punt) : null;
  if (d.accio === "control") {
    if (!Object.prototype.hasOwnProperty.call(codis.punts, punt) || codis.punts[punt] !== d.codi) return { status: 401, error: "Codi de control incorrecte" };
  } else if (d.accio === "organitzacio") {
    if (codis.organitzacio !== d.codi) return { status: 401, error: "Codi d'organització incorrecte" };
  } else return { status: 404, error: "No trobat" };

  const ops = Array.isArray(d.ops) ? d.ops.filter((o) => o && typeof o === "object").slice(0, 500) : [];
  let fet;
  if (ops.length) {
    // D'un en un: si dos controls envien alhora, el segon s'espera
    const cadenat = LockService.getScriptLock();
    if (!cadenat.tryLock(25000)) return { status: 503, error: "El full està ocupat" };
    try { fet = aplica(ops, punt); } finally { cadenat.releaseLock(); }
  } else fet = { fetes: [], errors: [], passos: llegeixPassos(SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Passos")).map((x) => x.pas) };

  const r = { ara: Date.now(), fetes: fet.fetes, errors: fet.errors };
  if (!punt) return Object.assign(r, { passos: fet.passos, sortides: llegeixSortides(), codis: codis.punts });
  const actius = fet.passos.filter((p) => !p.anullat);
  return Object.assign(r, {
    passos: fet.passos.filter((p) => p.punt === punt),
    sortits: [...new Set(actius.filter((p) => p.punt === "sortida").map((p) => p.dorsal))],
    retirats: [...new Set(actius.filter((p) => p.tipus === "retirat").map((p) => p.dorsal))],
  });
}

const json = (cos) => ContentService.createTextOutput(JSON.stringify(cos)).setMimeType(ContentService.MimeType.JSON);

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (_) { return json({ status: 400, error: "Petició incorrecta" }); }
  try { return json(respon(d || {})); } catch (err) { console.error(err); return json({ status: 500, error: "Error del full" }); }
}

// Obrint l'adreça amb el navegador es veu si està ben publicat
function doGet() { return json({ funciona: true, preparat: Boolean(llegeixCodis()), ara: Date.now() }); }
