BEGIN;
CREATE TABLE health_units (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,type text NOT NULL,address text,neighborhood text,community text,phone text,whatsapp text,email text,opening_hours text,services text,source_reference text,publication_status text NOT NULL DEFAULT 'rascunho' CHECK(publication_status IN('rascunho','aguardando_aprovacao','publicada','devolvida','arquivada')),last_verified_at date,created_by_user_id uuid NOT NULL REFERENCES cms_users(id),approved_by_user_id uuid REFERENCES cms_users(id),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX health_units_public_idx ON health_units(publication_status,name);
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='kos_reader') THEN GRANT SELECT ON health_units TO kos_reader; END IF; IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='kos_editor') THEN GRANT SELECT,INSERT,UPDATE ON health_units TO kos_editor; END IF; END $$;
COMMIT;
