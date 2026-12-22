import test from "node:test";
import assert from "node:assert/strict";
import "../public/musik.js";

for (const nama of globalThis.KK_MUSIK.nama)
  test(`lagu ${nama} utuh dan ulangannya mulus`, async () => {
    const { kiri, kanan, SR } = await globalThis.KK_MUSIK.olah(nama);
    assert.ok(kiri.length / SR > 30);
    for (const k of [kiri, kanan]) {
      assert.ok(k.every((x) => Math.abs(x) <= 0.91));
      let lompat = 0;
      for (let i = 1; i < k.length; i++) lompat = Math.max(lompat, Math.abs(k[i] - k[i - 1]));
      assert.ok(Math.abs(k[0] - k.at(-1)) <= lompat);
    }
  });
