BEGIN;
ALTER TABLE berkas_revisi ADD COLUMN IF NOT EXISTS versi INTEGER;
WITH numbered AS (SELECT id_berkas, ROW_NUMBER() OVER (PARTITION BY id_antrian ORDER BY waktu_upload,id_berkas) AS n FROM berkas_revisi)
UPDATE berkas_revisi b SET versi=n.n FROM numbered n WHERE b.id_berkas=n.id_berkas AND b.versi IS NULL;
ALTER TABLE berkas_revisi ALTER COLUMN versi SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_berkas_versi ON berkas_revisi(id_antrian,versi);
ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS password_reset (token_hash TEXT PRIMARY KEY, id_pengguna BIGINT NOT NULL REFERENCES pengguna(id_pengguna) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL);
ALTER TABLE antrian ADD COLUMN IF NOT EXISTS berkas_counter INTEGER NOT NULL DEFAULT 0;
UPDATE antrian a SET berkas_counter=GREATEST(a.berkas_counter,COALESCE((SELECT MAX(versi) FROM berkas_revisi b WHERE b.id_antrian=a.id_antrian),0));
COMMIT;
