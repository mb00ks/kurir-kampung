import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { createHash } from "node:crypto";

// Satu kumpulan koneksi untuk semua permintaan, jangan panggil getDatabase() di dalam handler
const { sql, pool } = getDatabase();
// Database memutus koneksi yang menganggur; tanpa ini, putusnya koneksi bisa mematikan fungsi
pool.on("error", (e: Error) => console.warn("Koneksi database terputus:", e.message));

const TOP = 20;
const MAX_PER_PAKET = 50000; // bayaran tertinggi yang mungkin untuk satu paket, termasuk bonus dan tip
const KATA_KASAR = ["anjing", "bangsat", "kontol", "memek", "ngentot", "jancok", "goblok", "tolol", "babi", "fuck", "shit"];

type Baris = { nama: string; skor: number; paket: number; tag: string };
const salah = (pesan: string, status = 400) => Response.json({ pesan }, { status });

// Senin pada minggu berjalan, menurut waktu Indonesia bagian barat
const mingguIni = () => {
  const d = new Date(Date.now() + 7 * 3600e3);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

const papan = async () => {
  const m = mingguIni();
  const minggu = await sql<Baris>`SELECT nama, skor, paket, left(pemain, 10) AS tag FROM skor WHERE minggu = ${m}::date ORDER BY skor DESC, diubah LIMIT ${TOP}`;
  const semua = await sql<Baris>`SELECT nama, skor, paket, left(pemain, 10) AS tag FROM (
    SELECT DISTINCT ON (pemain) * FROM skor ORDER BY pemain, skor DESC) t ORDER BY skor DESC, diubah LIMIT ${TOP}`;
  return { minggu, semua };
};

export default async (req: Request) => {
  if (req.method === "GET")
    return Response.json(await papan(), { headers: { "Cache-Control": "no-cache", "Netlify-CDN-Cache-Control": "public, s-maxage=20" } });

  let b: any;
  try { b = await req.json(); } catch { return salah("Data tidak terbaca."); }
  if (!b || typeof b.kunci !== "string" || !/^[0-9a-f]{32}$/.test(b.kunci)) return salah("Data tidak lengkap.");
  // Kunci rahasia pemain tidak pernah disimpan, hanya sidik jarinya
  const pemain = createHash("sha256").update(b.kunci).digest("hex");

  if (req.method === "DELETE") {
    await sql`DELETE FROM skor WHERE pemain = ${pemain}`;
    return Response.json(await papan());
  }

  const nama = String(b.nama ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!/^[\p{L}\p{N} ._-]{2,14}$/u.test(nama)) return salah("Nama harus 2 sampai 14 huruf atau angka.");
  const polos = nama.toLowerCase().replace(/[^\p{L}]/gu, "");
  if (KATA_KASAR.some((k) => polos.includes(k))) return salah("Pakai nama lain, ya.");
  const { skor, paket } = b;
  if (!Number.isInteger(skor) || !Number.isInteger(paket) || paket < 1 || paket > 150 || skor < 500 || skor % 500 || skor > paket * MAX_PER_PAKET)
    return salah("Skor ini tidak masuk akal.");

  const m = mingguIni();
  await sql`INSERT INTO skor (pemain, minggu, nama, skor, paket) VALUES (${pemain}, ${m}::date, ${nama}, ${skor}, ${paket})
    ON CONFLICT (pemain, minggu) DO UPDATE SET
      paket = CASE WHEN EXCLUDED.skor > skor.skor THEN EXCLUDED.paket ELSE skor.paket END,
      diubah = CASE WHEN EXCLUDED.skor > skor.skor THEN NOW() ELSE skor.diubah END,
      skor = GREATEST(skor.skor, EXCLUDED.skor)`;
  await sql`UPDATE skor SET nama = ${nama} WHERE pemain = ${pemain} AND nama <> ${nama}`;
  const [p] = await sql<{ n: number }>`SELECT count(*)::int + 1 AS n FROM skor WHERE minggu = ${m}::date AND skor > (SELECT skor FROM skor WHERE pemain = ${pemain} AND minggu = ${m}::date)`;
  return Response.json({ ...(await papan()), tag: pemain.slice(0, 10), peringkat: p.n });
};

export const config: Config = {
  path: "/api/skor",
  method: ["GET", "POST", "DELETE"],
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 30 },
};
