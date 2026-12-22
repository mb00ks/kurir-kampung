-- Satu baris per pemain per minggu, berisi skor terbaiknya di minggu itu
CREATE TABLE skor (
  pemain TEXT NOT NULL,
  minggu DATE NOT NULL,
  nama TEXT NOT NULL,
  skor INTEGER NOT NULL,
  paket INTEGER NOT NULL,
  diubah TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (pemain, minggu)
);
CREATE INDEX skor_mingguan ON skor (minggu, skor DESC);
