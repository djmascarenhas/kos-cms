-- Conferências controladas do acervo histórico no Google Drive.
-- O portal não move, copia, renomeia ou exclui arquivos do Drive.

BEGIN;

CREATE TABLE IF NOT EXISTS drive_inventory_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id uuid NOT NULL REFERENCES drive_inventory_scans(id),
  notes text,
  reviewed_by_user_id uuid NOT NULL REFERENCES cms_users(id),
  reviewed_at timestamptz NOT NULL DEFAULT now(),
  source_ip inet,
  user_agent text
);

CREATE INDEX IF NOT EXISTS drive_inventory_reviews_scan_idx
  ON drive_inventory_reviews (scan_id, reviewed_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_reader') THEN
    GRANT SELECT ON drive_inventory_reviews TO kos_reader;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_editor') THEN
    GRANT SELECT, INSERT ON drive_inventory_reviews TO kos_editor;
  END IF;
END $$;

COMMIT;
