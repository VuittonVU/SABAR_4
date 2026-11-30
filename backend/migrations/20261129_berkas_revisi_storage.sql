BEGIN;

ALTER TABLE berkas_revisi
    ADD COLUMN IF NOT EXISTS storage_path VARCHAR(500),
    ADD COLUMN IF NOT EXISTS versi INTEGER;

WITH numbered AS (
    SELECT id_berkas,
           ROW_NUMBER() OVER (PARTITION BY id_antrian ORDER BY waktu_upload ASC, id_berkas ASC) AS rn
    FROM berkas_revisi
    WHERE versi IS NULL
)
UPDATE berkas_revisi b
SET versi = numbered.rn
FROM numbered
WHERE b.id_berkas = numbered.id_berkas;

ALTER TABLE berkas_revisi
    ALTER COLUMN versi SET NOT NULL,
    ALTER COLUMN tipe_berkas TYPE VARCHAR(150),
    ALTER COLUMN status_revisi TYPE VARCHAR(150);

CREATE UNIQUE INDEX IF NOT EXISTS uq_berkas_versi
    ON berkas_revisi(id_antrian, versi);

COMMIT;
