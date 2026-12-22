import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { NetlifyDB } from "@netlify/database-dev";

const db = new NetlifyDB();
let handler;
const api = async (method, body, kampung = 1) => {
  const r = await handler(new Request(`http://lokal/api/skor?kampung=${kampung}`, { method, ...(body && { body: JSON.stringify(body) }) }));
  return { status: r.status, data: await r.json() };
};
const kunci = (n) => n.toString(16).padStart(32, "0");
const kirim = (n, isi) => api("POST", { kunci: kunci(n), nama: "Budi", skor: 50000, paket: 4, ...isi });

before(async () => {
  process.env.NETLIFY_DB_URL = await db.start();
  await db.applyMigrations("./netlify/database/migrations");
  handler = (await import("../netlify/functions/skor.mts")).default;
});
after(() => db.stop());

test("skor terbaik yang disimpan, nama ikut diperbarui", async () => {
  assert.equal((await kirim(1)).data.peringkat, 1);
  assert.equal((await kirim(2, { nama: "Sari", skor: 90000, paket: 6 })).data.peringkat, 1);
  const { data } = await kirim(2, { nama: "Sari B", skor: 10000, paket: 1 });
  assert.deepEqual(data.minggu.map((p) => [p.nama, p.skor, p.paket]), [["Sari B", 90000, 6], ["Budi", 50000, 4]]);
});

test("data tidak wajar ditolak", async () => {
  for (const isi of [{ skor: 9e6 }, { skor: 777 }, { skor: -500 }, { skor: "5000" }, { paket: 0 }, { nama: "<b>x</b>" }, { nama: "g.o.b.l.o.k" }, { nama: "a" }, { kunci: "x" }])
    assert.equal((await kirim(9, isi)).status, 400, JSON.stringify(isi));
});

test("kiriman serentak tersimpan semua, papan dibatasi 20", async () => {
  const r = await Promise.all([...Array(25)].map((_, i) => kirim(100 + i, { skor: 20000 + i * 500 })));
  assert.ok(r.every((x) => x.status === 200));
  assert.equal((await api("GET")).data.minggu.length, 20);
});

test("pemain bisa menghapus skornya sendiri", async () => {
  const { data } = await api("DELETE", { kunci: kunci(2) });
  assert.ok(!data.semua.some((p) => p.nama === "Sari B"));
});

test("koneksi database dipakai ulang", async () => {
  const pg = (await import("pg")).default;
  let dibuka = 0;
  const asli = pg.Client.prototype.connect;
  pg.Client.prototype.connect = function (...a) { dibuka++; return asli.apply(this, a); };
  for (let i = 0; i < 10; i++) await api("GET");
  pg.Client.prototype.connect = asli;
  assert.ok(dibuka <= 1, `${dibuka} koneksi baru untuk 10 permintaan`);
});

test("papan tiap kampung terpisah, hapus berlaku untuk keduanya", async () => {
  const isi = { kunci: kunci(500), nama: "Nelayan", skor: 65000, paket: 1 };
  const { data } = await api("POST", isi, 2);
  assert.deepEqual([data.peringkat, data.minggu.length], [1, 1]);
  assert.ok(!(await api("GET")).data.semua.some((p) => p.nama === "Nelayan"));
  await api("POST", { ...isi, skor: 60000 }, 1);
  assert.equal((await api("GET", undefined, 2)).data.minggu[0].skor, 65000);
  await api("DELETE", { kunci: kunci(500) }, 1);
  assert.equal((await api("GET", undefined, 2)).data.minggu.length, 0);
});
