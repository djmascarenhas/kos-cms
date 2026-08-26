-- Módulo de Ações e Transparência do Conselho Municipal de Saúde.
BEGIN;
CREATE TABLE IF NOT EXISTS cms_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL CHECK (char_length(title) BETWEEN 5 AND 180),
  category text NOT NULL CHECK (category IN ('convenio','recursos','fiscalizacao','deliberacao','inauguracao_evento','reclamacao_relato','outra')),
  action_status text NOT NULL DEFAULT 'em_andamento' CHECK (action_status IN ('planejada','em_andamento','concluida','com_pendencia','suspensa')),
  publication_status text NOT NULL DEFAULT 'rascunho' CHECK (publication_status IN ('rascunho','aguardando_aprovacao','publicada','devolvida','arquivada')),
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 20 AND 700), description text, location text, action_date date, responsible_area text, source_reference text,
  created_by_user_id uuid NOT NULL REFERENCES cms_users(id), approved_by_user_id uuid REFERENCES cms_users(id), approved_at timestamptz, published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cms_action_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), action_id uuid NOT NULL REFERENCES cms_actions(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180), notes text NOT NULL CHECK (char_length(notes) BETWEEN 3 AND 4000), update_date date NOT NULL DEFAULT current_date,
  is_public boolean NOT NULL DEFAULT false, created_by_user_id uuid NOT NULL REFERENCES cms_users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cms_action_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), action_id uuid NOT NULL REFERENCES cms_actions(id) ON DELETE CASCADE,
  event_type text NOT NULL, details jsonb NOT NULL DEFAULT '{}'::jsonb, created_by_user_id uuid REFERENCES cms_users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cms_actions_public_idx ON cms_actions (publication_status, published_at DESC);
CREATE INDEX IF NOT EXISTS cms_actions_creator_idx ON cms_actions (created_by_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS cms_action_updates_action_idx ON cms_action_updates (action_id, update_date DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS cms_action_events_action_idx ON cms_action_events (action_id, created_at DESC);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_reader') THEN GRANT SELECT ON cms_actions, cms_action_updates, cms_action_events TO kos_reader; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_editor') THEN GRANT SELECT, INSERT, UPDATE ON cms_actions, cms_action_updates, cms_action_events TO kos_editor; END IF;
END $$;
COMMIT;
