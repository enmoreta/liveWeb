import test from "node:test";
import assert from "node:assert/strict";
import { ritme } from "../public/js/classificacio.js";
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
test("el ritme és en minuts i segons per km", () => {
  assert.equal(ritme(7499000, 10), "12:30"); assert.equal(ritme(359700, 1), "6:00");
});
