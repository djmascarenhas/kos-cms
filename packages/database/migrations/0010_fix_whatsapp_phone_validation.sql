-- Corrige a expressão regular da validação de telefones internacionais.
-- O formato aceito é E.164: + seguido do DDI e do número.

BEGIN;

ALTER TABLE cms_users
  DROP CONSTRAINT IF EXISTS cms_users_whatsapp_phone_format_check;

ALTER TABLE cms_users
  ADD CONSTRAINT cms_users_whatsapp_phone_format_check
  CHECK (whatsapp_phone IS NULL OR whatsapp_phone ~ '^\+[1-9][0-9]{7,14}$');

COMMIT;
