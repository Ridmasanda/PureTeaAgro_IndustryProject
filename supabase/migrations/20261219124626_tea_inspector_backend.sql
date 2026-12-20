BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type AS t
    JOIN pg_namespace AS n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'user_approval_status'
  ) THEN
    CREATE TYPE public.user_approval_status AS ENUM ('pending', 'approved', 'rejected');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_type AS t
    JOIN pg_namespace AS n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'visit_advice_category'
  ) THEN
    CREATE TYPE public.visit_advice_category AS ENUM (
      'approved_chemicals',
      'safe_chemical_application',
      'phi_waiting_period',
      'fertilizer_use',
      'pest_management',
      'other'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_type AS t
    JOIN pg_namespace AS n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'inspector_visit_status'
  ) THEN
    CREATE TYPE public.inspector_visit_status AS ENUM ('completed', 'follow_up_required');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_type AS t
    JOIN pg_namespace AS n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public'
      AND t.typname = 'inspector_alert_type'
  ) THEN
    CREATE TYPE public.inspector_alert_type AS ENUM (
      'upcoming_visit',
      'follow_up_due',
      'agricultural_advisory',
      'approved_chemical_guidance',
      'system'
    );
  END IF;
END;
$$;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS approval_status public.user_approval_status;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS employee_id varchar(50);

CREATE SEQUENCE IF NOT EXISTS public.tea_inspector_employee_id_seq
  AS bigint
  START WITH 1;

DO $$
DECLARE
  max_existing_id bigint;
  sequence_last_value bigint;
  sequence_is_called boolean;
  next_sequence_value bigint;
BEGIN
  SELECT COALESCE(MAX(substring(employee_id FROM '^TI-([0-9]+)$')::bigint), 0)
    INTO max_existing_id
    FROM public.users
   WHERE employee_id ~ '^TI-[0-9]+$';

  SELECT last_value, is_called
    INTO sequence_last_value, sequence_is_called
    FROM public.tea_inspector_employee_id_seq;

  next_sequence_value := GREATEST(
    max_existing_id + 1,
    sequence_last_value + CASE WHEN sequence_is_called THEN 1 ELSE 0 END
  );

  PERFORM setval(
    'public.tea_inspector_employee_id_seq',
    next_sequence_value,
    false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_tea_inspector_registration_defaults()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  employee_number bigint;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'tea-inspector' THEN
      IF NEW.approval_status IS NULL THEN
        NEW.approval_status := 'pending'::public.user_approval_status;
      END IF;

      IF NEW.employee_id IS NULL OR btrim(NEW.employee_id) = '' THEN
        employee_number := nextval('public.tea_inspector_employee_id_seq');
        NEW.employee_id := 'TI-' || lpad(
          employee_number::text,
          GREATEST(4, length(employee_number::text)),
          '0'
        );
      END IF;
    END IF;
  ELSIF TG_OP = 'UPDATE'
    AND NEW.role = 'tea-inspector'
    AND OLD.role IS DISTINCT FROM NEW.role THEN
    IF NEW.approval_status IS NULL THEN
      NEW.approval_status := 'pending'::public.user_approval_status;
    END IF;

    IF NEW.employee_id IS NULL OR btrim(NEW.employee_id) = '' THEN
      employee_number := nextval('public.tea_inspector_employee_id_seq');
      NEW.employee_id := 'TI-' || lpad(
        employee_number::text,
        GREATEST(4, length(employee_number::text)),
        '0'
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS users_tea_inspector_registration_defaults ON public.users;
CREATE TRIGGER users_tea_inspector_registration_defaults
  BEFORE INSERT OR UPDATE OF role
  ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_tea_inspector_registration_defaults();

CREATE SEQUENCE IF NOT EXISTS public.visit_code_seq
  AS bigint
  START WITH 1;

CREATE OR REPLACE FUNCTION public.generate_visit_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  visit_number bigint;
BEGIN
  visit_number := nextval('public.visit_code_seq');
  RETURN 'VST-' || lpad(
    visit_number::text,
    GREATEST(5, length(visit_number::text)),
    '0'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.generate_visit_code() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_visit_code() TO service_role;

CREATE TABLE IF NOT EXISTS public.inspector_farmer_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspector_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  farmer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true,
  CONSTRAINT inspector_farmer_assignments_unique UNIQUE (inspector_id, farmer_id)
);

CREATE TABLE IF NOT EXISTS public.visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_code text NOT NULL UNIQUE DEFAULT public.generate_visit_code(),
  inspector_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  farmer_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tea_land_id uuid NOT NULL REFERENCES public.tea_lands(id) ON DELETE CASCADE,
  visit_date date NOT NULL,
  advice_category public.visit_advice_category NOT NULL,
  advice_text text NOT NULL,
  follow_up_required boolean NOT NULL DEFAULT false,
  next_visit_date date,
  status public.inspector_visit_status NOT NULL,
  record_status text NOT NULL DEFAULT 'submitted',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT visits_follow_up_date_check CHECK (
    NOT follow_up_required
    OR (next_visit_date IS NOT NULL AND next_visit_date > visit_date)
  )
);

CREATE TABLE IF NOT EXISTS public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspector_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type public.inspector_alert_type NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  related_visit_id uuid REFERENCES public.visits(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.inspector_notification_settings (
  inspector_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  push_enabled boolean NOT NULL,
  email_enabled boolean NOT NULL,
  visit_reminders boolean NOT NULL,
  advisory_alerts boolean NOT NULL
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON TABLE public.inspector_farmer_assignments FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.visits FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.alerts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.inspector_notification_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.support_tickets FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.inspector_farmer_assignments TO service_role;
GRANT ALL ON TABLE public.visits TO service_role;
GRANT ALL ON TABLE public.alerts TO service_role;
GRANT ALL ON TABLE public.inspector_notification_settings TO service_role;
GRANT ALL ON TABLE public.support_tickets TO service_role;

REVOKE ALL ON SEQUENCE public.tea_inspector_employee_id_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SEQUENCE public.tea_inspector_employee_id_seq TO service_role;
REVOKE ALL ON SEQUENCE public.visit_code_seq FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SEQUENCE public.visit_code_seq TO service_role;

GRANT USAGE ON TYPE public.user_approval_status TO service_role;
GRANT USAGE ON TYPE public.visit_advice_category TO service_role;
GRANT USAGE ON TYPE public.inspector_visit_status TO service_role;
GRANT USAGE ON TYPE public.inspector_alert_type TO service_role;

CREATE INDEX IF NOT EXISTS inspector_farmer_assignments_farmer_id_idx
  ON public.inspector_farmer_assignments (farmer_id);

CREATE INDEX IF NOT EXISTS visits_farmer_id_idx
  ON public.visits (farmer_id);

CREATE INDEX IF NOT EXISTS visits_tea_land_id_idx
  ON public.visits (tea_land_id);

CREATE INDEX IF NOT EXISTS visits_inspector_visit_date_idx
  ON public.visits (inspector_id, visit_date);

CREATE INDEX IF NOT EXISTS alerts_inspector_is_read_idx
  ON public.alerts (inspector_id, is_read);

CREATE INDEX IF NOT EXISTS alerts_related_visit_id_idx
  ON public.alerts (related_visit_id);

CREATE INDEX IF NOT EXISTS support_tickets_user_id_idx
  ON public.support_tickets (user_id);

CREATE INDEX IF NOT EXISTS agrochemical_applications_tea_land_id_idx
  ON public.agrochemical_applications (tea_land_id);

CREATE INDEX IF NOT EXISTS collector_farmer_assignments_farmer_id_idx
  ON public.collector_farmer_assignments (farmer_id);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tea_lands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tea_land_sectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approved_agrochemicals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agrochemical_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agrochemical_application_sectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collector_farmer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspector_farmer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspector_notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.set_inspector_visit_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS visits_set_updated_at ON public.visits;
CREATE TRIGGER visits_set_updated_at
  BEFORE UPDATE ON public.visits
  FOR EACH ROW
  EXECUTE FUNCTION public.set_inspector_visit_updated_at();

COMMIT;
