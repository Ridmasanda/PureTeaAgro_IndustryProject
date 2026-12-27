BEGIN;

ALTER TYPE public.visit_advice_category
  ADD VALUE IF NOT EXISTS 'pest_management';

CREATE TABLE IF NOT EXISTS public.corrective_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id uuid NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  farmer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  inspector_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  proof_url text,
  file_name text,
  note text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected')),
  reviewer_note text,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE INDEX IF NOT EXISTS corrective_proofs_visit_id_idx
  ON public.corrective_proofs (visit_id, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS corrective_proofs_inspector_status_idx
  ON public.corrective_proofs (inspector_id, status);

ALTER TABLE public.corrective_proofs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.corrective_proofs FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.corrective_proofs TO service_role;

CREATE TABLE IF NOT EXISTS public.inspector_alert_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  message text NOT NULL,
  alert_type public.inspector_alert_type NOT NULL
    DEFAULT 'agricultural_advisory',
  recipient_type text NOT NULL
    CHECK (recipient_type IN (
      'all_inspectors',
      'all_farmers',
      'all_collectors',
      'specific_user',
      'specific_district'
    )),
  recipient_value text,
  scheduled_at timestamptz,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'sent', 'cancelled')),
  created_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

ALTER TABLE public.inspector_alert_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.inspector_alert_publications FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.inspector_alert_publications TO service_role;

COMMIT;
