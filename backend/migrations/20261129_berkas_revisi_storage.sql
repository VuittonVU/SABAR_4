BEGIN;

ALTER TABLE berkas_revisi
    ADD COLUMN IF NOT EXISTS storage_path VARCHAR(500);

ALTER TABLE berkas_revisi
    ALTER COLUMN tipe_berkas TYPE VARCHAR(150);

ALTER TABLE berkas_revisi
    ALTER COLUMN status_revisi TYPE VARCHAR(150);

COMMIT;
