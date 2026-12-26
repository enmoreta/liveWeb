import test from "node:test";
import assert from "node:assert/strict";
import { pujada, ritme } from "../public/js/classificacio.js";
import { readFile } from "node:fs/promises";
const json = async (f) => JSON.parse(await readFile(new URL(`../public/data/${f}.json`, import.meta.url), "utf8"));

test("cada cursa té el perfil sencer, de la sortida a l'arribada", async () => {
  const cfg = await json("cursa"), perfils = await json("perfils");
  for (const c of cfg.curses) {
    const p = perfils[c.id];
    assert.equal(p[0][0], 0); assert.equal(p.at(-1)[0], c.km);
    assert.ok(p.every((x, i) => Number.isFinite(x[1]) && (!i || x[0] > p[i - 1][0])));
    assert.ok(Math.abs(p[0][1] - p.at(-1)[1]) < 20, "surt i arriba al mateix lloc");
  }
});
test("la pujada acumulada mai no baixa i acaba en el desnivell oficial; el ritme és en min/km", async () => {
  const perfils = await json("perfils");
  for (const [cursa, metres] of [["trail", 1500], ["expres", 900]]) {
    const p = perfils[cursa];
    assert.equal(p[0][2], 0); assert.equal(p.at(-1)[2], metres);
    for (let i = 1; i < p.length; i++) assert.ok(p[i][2] >= p[i - 1][2]);
    assert.equal(pujada(p, 0), 0); assert.equal(pujada(p, p.at(-1)[0]), metres);
  }
  assert.equal(ritme(7499000, 10), "12:30"); assert.equal(ritme(359700, 1), "6:00");
});
