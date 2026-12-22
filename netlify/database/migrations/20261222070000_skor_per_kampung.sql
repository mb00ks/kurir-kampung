-- Papan skor terpisah untuk tiap kampung. Skor lama masuk kampung 1.
ALTER TABLE skor ADD COLUMN kampung SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE skor DROP CONSTRAINT skor_pkey;
ALTER TABLE skor ADD PRIMARY KEY (pemain, minggu, kampung);
DROP INDEX skor_mingguan;
CREATE INDEX skor_mingguan ON skor (kampung, minggu, skor DESC);
