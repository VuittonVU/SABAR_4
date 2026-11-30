BEGIN;

ALTER TABLE pengguna
    ADD COLUMN IF NOT EXISTS id_pembimbing_1 BIGINT NULL,
    ADD COLUMN IF NOT EXISTS id_pembimbing_2 BIGINT NULL;

ALTER TABLE pengguna
    DROP CONSTRAINT IF EXISTS fk_pengguna_pembimbing_1,
    DROP CONSTRAINT IF EXISTS fk_pengguna_pembimbing_2,
    DROP CONSTRAINT IF EXISTS chk_pembimbing_berbeda,
    DROP CONSTRAINT IF EXISTS chk_pembimbing_bukan_diri_sendiri;

ALTER TABLE pengguna
    ADD CONSTRAINT fk_pengguna_pembimbing_1
        FOREIGN KEY (id_pembimbing_1)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE SET NULL,
    ADD CONSTRAINT fk_pengguna_pembimbing_2
        FOREIGN KEY (id_pembimbing_2)
        REFERENCES pengguna(id_pengguna)
        ON UPDATE CASCADE
        ON DELETE SET NULL,
    ADD CONSTRAINT chk_pembimbing_berbeda
        CHECK (
            id_pembimbing_1 IS NULL
            OR id_pembimbing_2 IS NULL
            OR id_pembimbing_1 <> id_pembimbing_2
        ),
    ADD CONSTRAINT chk_pembimbing_bukan_diri_sendiri
        CHECK (
            (id_pembimbing_1 IS NULL OR id_pembimbing_1 <> id_pengguna)
            AND (id_pembimbing_2 IS NULL OR id_pembimbing_2 <> id_pengguna)
        );

CREATE INDEX IF NOT EXISTS idx_pengguna_pembimbing_1
    ON pengguna(id_pembimbing_1);

CREATE INDEX IF NOT EXISTS idx_pengguna_pembimbing_2
    ON pengguna(id_pembimbing_2);

COMMIT;
