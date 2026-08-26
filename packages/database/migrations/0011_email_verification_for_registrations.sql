-- A solicitação só segue para aprovação após a confirmação do e-mail informado.

BEGIN;

CREATE TABLE IF NOT EXISTS pending_council_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 3 AND 160),
  email text NOT NULL CHECK (email = lower(email)),
  password_hash text NOT NULL,
  council_position text NOT NULL,
  council_segment text,
  whatsapp_phone varchar(16),
  token_hash char(64) NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at),
  CHECK (whatsapp_phone IS NULL OR whatsapp_phone ~ '^\+[1-9][0-9]{7,14}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS pending_council_registrations_email_idx
  ON pending_council_registrations (lower(email));

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_reader') THEN
    GRANT SELECT ON pending_council_registrations TO kos_reader;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_editor') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON pending_council_registrations TO kos_editor;
  END IF;
END $$;

COMMIT;
