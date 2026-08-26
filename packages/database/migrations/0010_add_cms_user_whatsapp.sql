-- Contato institucional para comunicaÃ§Ã£o com membros do Conselho.

BEGIN;

ALTER TABLE cms_users ADD COLUMN IF NOT EXISTS whatsapp_phone varchar(16);

DO $$
BEGIN
  ALTER TABLE cms_users
    ADD CONSTRAINT cms_users_whatsapp_phone_format_check
    CHECK (whatsapp_phone IS NULL OR whatsapp_phone ~ '^\\+[1-9][0-9]{7,14}$');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

COMMIT;
