BEGIN;
CREATE TABLE IF NOT EXISTS public_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), protocol_code char(20) NOT NULL UNIQUE,
 category text NOT NULL CHECK (category IN ('reclamacao','sugestao','elogio','denuncia','informacao_desatualizada','outro')),
 status text NOT NULL DEFAULT 'recebido' CHECK (status IN ('recebido','em_triagem','encaminhado','em_acompanhamento','concluido','arquivado')),
 subject text NOT NULL CHECK (char_length(subject) BETWEEN 5 AND 180), report_text text NOT NULL CHECK (char_length(report_text) BETWEEN 20 AND 5000),
 location text, identified boolean NOT NULL DEFAULT false, reporter_name text, reporter_email text, reporter_phone text,
 public_response text, responsible_area text, created_by_user_id uuid REFERENCES cms_users(id), triaged_by_user_id uuid REFERENCES cms_users(id),
 source_ip inet, user_agent text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((identified = false AND reporter_name IS NULL AND reporter_email IS NULL AND reporter_phone IS NULL) OR (identified = true AND reporter_name IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS public_report_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), report_id uuid NOT NULL REFERENCES public_reports(id) ON DELETE CASCADE,
 status text NOT NULL, notes text, is_public boolean NOT NULL DEFAULT false, created_by_user_id uuid REFERENCES cms_users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS public_reports_status_idx ON public_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS public_report_events_report_idx ON public_report_events(report_id, created_at DESC);
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_reader') THEN GRANT SELECT ON public_reports, public_report_events TO kos_reader; END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kos_editor') THEN GRANT SELECT, INSERT, UPDATE ON public_reports, public_report_events TO kos_editor; END IF;
END $$;
COMMIT;
