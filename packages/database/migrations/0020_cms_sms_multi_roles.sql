-- Estrutura de acesso institucional: CMS e SMS, com múltiplas funções por usuário.
-- Mantém cms_users.role como função principal para compatibilidade e registra
-- todas as atribuições ativas na tabela cms_user_role_assignments.

ALTER TYPE cms_user_role ADD VALUE IF NOT EXISTS 'cms_diretor';
ALTER TYPE cms_user_role ADD VALUE IF NOT EXISTS 'cms_membro';
ALTER TYPE cms_user_role ADD VALUE IF NOT EXISTS 'sms_secretario';
ALTER TYPE cms_user_role ADD VALUE IF NOT EXISTS 'sms_coordenador';
ALTER TYPE cms_user_role ADD VALUE IF NOT EXISTS 'sms_ouvidoria';

BEGIN;

-- Converte os níveis operacionais anteriores sem tocar em credenciais ou histórico.
UPDATE cms_users SET role = 'cms_diretor' WHERE role IN ('parceiro', 'diretoria_cms');
UPDATE cms_users SET role = 'cms_membro' WHERE role IN ('usuario', 'criador', 'membro_conselho', 'gestao', 'publico');

ALTER TABLE cms_users DROP CONSTRAINT IF EXISTS cms_users_president_role_check;
ALTER TABLE cms_users ADD CONSTRAINT cms_users_president_role_check
  CHECK (NOT is_cms_president OR role = 'master');

CREATE TABLE IF NOT EXISTS cms_user_role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES cms_users(id) ON DELETE CASCADE,
  role cms_user_role NOT NULL,
  active boolean NOT NULL DEFAULT true,
  granted_by_user_id uuid REFERENCES cms_users(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoked_by_user_id uuid REFERENCES cms_users(id),
  UNIQUE (user_id, role)
);

CREATE INDEX IF NOT EXISTS cms_user_role_assignments_active_idx
  ON cms_user_role_assignments (user_id, active, role);

INSERT INTO cms_user_role_assignments (user_id, role, active, granted_at)
SELECT id, role, true, COALESCE(approved_at, created_at)
FROM cms_users
ON CONFLICT (user_id, role) DO UPDATE SET active = true, revoked_at = NULL, revoked_by_user_id = NULL;

CREATE OR REPLACE FUNCTION ensure_primary_user_role_assignment()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO cms_user_role_assignments (user_id, role, active, granted_at)
  VALUES (NEW.id, NEW.role, true, now())
  ON CONFLICT (user_id, role) DO UPDATE SET active = true, revoked_at = NULL, revoked_by_user_id = NULL;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS cms_users_primary_role_assignment ON cms_users;
CREATE TRIGGER cms_users_primary_role_assignment
AFTER INSERT OR UPDATE OF role ON cms_users
FOR EACH ROW EXECUTE FUNCTION ensure_primary_user_role_assignment();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_reader') THEN
    GRANT SELECT ON cms_user_role_assignments TO kos_reader;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_editor') THEN
    GRANT SELECT, INSERT, UPDATE ON cms_user_role_assignments TO kos_editor;
  END IF;
END $$;

COMMIT;
