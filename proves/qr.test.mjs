import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { qr } from "../public/js/qr.js";

// Comprovat llegint-lo amb l'OpenCV el 25/12/2026. Si canvia, s'ha de tornar a llegir amb un lector abans d'imprimir res.
test("el QR és el que es va comprovar amb un lector", () => {
  const m = qr("https://live.balcoemporda.cat/control/#punt=sant-onofre&codi=ABCDEF");
  assert.equal(m.length, 37);
  assert.equal(createHash("sha256").update(m.flat().join("")).digest("hex").slice(0, 16), "837e2e2860ac1871");
});
test("un text massa llarg s'avisa", () => assert.throws(() => qr("x".repeat(107))));
