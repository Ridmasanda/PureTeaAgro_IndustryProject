ALTER TABLE users
  ADD COLUMN IF NOT EXISTS profile_photo BYTEA,
  ADD COLUMN IF NOT EXISTS profile_photo_mime_type TEXT;

CREATE TABLE IF NOT EXISTS tea_lands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  land_name TEXT NOT NULL,
  registration_number TEXT,
  address TEXT NOT NULL,
  district TEXT NOT NULL,
  division TEXT NOT NULL DEFAULT 'Division A',
  area_hectares NUMERIC(12, 4) NOT NULL CHECK (area_hectares > 0),
  ownership TEXT,
  location TEXT NOT NULL,
  tea_variety TEXT,
  tea_bushes INTEGER CHECK (tea_bushes IS NULL OR tea_bushes >= 0),
  irrigation TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE tea_lands
  ADD COLUMN IF NOT EXISTS division TEXT NOT NULL DEFAULT 'Division A';

CREATE INDEX IF NOT EXISTS tea_lands_farmer_id_created_at_idx
  ON tea_lands (farmer_id, created_at DESC);

CREATE TABLE IF NOT EXISTS tea_land_sectors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tea_land_id UUID NOT NULL REFERENCES tea_lands(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  area_hectares NUMERIC(12, 4) NOT NULL CHECK (area_hectares > 0),
  tea_variety TEXT NOT NULL,
  plant_age_years NUMERIC(6, 2) CHECK (plant_age_years IS NULL OR plant_age_years >= 0),
  boundary_points JSONB NOT NULL DEFAULT '[]'::JSONB
    CHECK (jsonb_typeof(boundary_points) = 'array'),
  status TEXT NOT NULL DEFAULT 'Ready for Plucking'
    CHECK (status IN ('Ready for Plucking', 'Fallow', 'Pruned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE tea_land_sectors
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Ready for Plucking'
  CHECK (status IN ('Ready for Plucking', 'Fallow', 'Pruned'));

CREATE INDEX IF NOT EXISTS tea_land_sectors_land_id_idx
  ON tea_land_sectors (tea_land_id, created_at);

CREATE TABLE IF NOT EXISTS approved_agrochemicals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chemical_type TEXT NOT NULL CHECK (chemical_type IN ('Fertilizer', 'Pesticide')),
  product_name TEXT NOT NULL,
  active_ingredient TEXT NOT NULL,
  phi_days INTEGER CHECK (phi_days IS NULL OR phi_days >= 0),
  minimum_gap_days INTEGER CHECK (minimum_gap_days IS NULL OR minimum_gap_days >= 0),
  minimum_gap_label TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (chemical_type, product_name)
);

ALTER TABLE approved_agrochemicals
  ADD COLUMN IF NOT EXISTS minimum_gap_label TEXT;

INSERT INTO approved_agrochemicals (
  chemical_type, product_name, active_ingredient, phi_days, minimum_gap_days, minimum_gap_label
)
VALUES
  ('Fertilizer', 'GreenGrow Fertilizer', 'GreenGrow Fertilizer', NULL, NULL, NULL),
  ('Fertilizer', 'RootBoost Fertilizer', 'RootBoost Fertilizer', NULL, NULL, NULL),
  ('Pesticide', 'Brunolium/Tar Acids', 'Brunolium/Tar Acids', NULL, NULL, NULL),
  ('Pesticide', 'Calcium hydroxide', 'Calcium hydroxide', NULL, NULL, NULL),
  ('Pesticide', 'Chlorantraniliprole', 'Chlorantraniliprole', NULL, NULL, NULL),
  ('Pesticide', 'Copper hydroxide', 'Copper hydroxide', 7, 8, '7 to 10 days'),
  ('Pesticide', 'Copper oxide', 'Copper oxide', 7, 8, '7 to 10 days'),
  ('Pesticide', 'Copper sulphate', 'Copper sulphate', 7, 8, '7 to 10 days'),
  ('Pesticide', 'Diazinon', 'Diazinon', NULL, NULL, NULL),
  ('Pesticide', 'Diuron', 'Diuron', 7, NULL, 'No gap day, max 2 applications per year'),
  ('Pesticide', 'Emamectin Benzoate', 'Emamectin Benzoate', NULL, NULL, NULL),
  ('Pesticide', 'Fipronil', 'Fipronil', NULL, NULL, NULL),
  ('Pesticide', 'Fluopyram', 'Fluopyram', NULL, NULL, NULL),
  ('Pesticide', 'Glufosinate ammonium', 'Glufosinate ammonium', 7, NULL, 'Max 2 per year'),
  ('Pesticide', 'Glyphosate', 'Glyphosate', 7, NULL, 'Max 2 per year'),
  ('Pesticide', 'Hexaconazole', 'Hexaconazole', 14, 12, '10 to 14 days'),
  ('Pesticide', 'MCPA', 'MCPA', 7, NULL, 'Max 2 per year'),
  ('Pesticide', 'Methyl Isothiocyanate/Metam', 'Methyl Isothiocyanate/Metam', NULL, NULL, NULL),
  ('Pesticide', 'Oxyfluorfen', 'Oxyfluorfen', 7, NULL, 'Max 2 per year'),
  ('Pesticide', 'Propiconazole', 'Propiconazole', 14, 12, '10 to 14 days'),
  ('Pesticide', 'Sulphur', 'Sulphur', 14, NULL, NULL),
  ('Pesticide', 'Tebuconazole', 'Tebuconazole', 14, 12, '10 to 14 days')
ON CONFLICT (chemical_type, product_name) DO NOTHING;

CREATE TABLE IF NOT EXISTS agrochemical_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tea_land_id UUID NOT NULL REFERENCES tea_lands(id) ON DELETE CASCADE,
  chemical_type TEXT NOT NULL CHECK (chemical_type IN ('Fertilizer', 'Pesticide')),
  product_name TEXT NOT NULL,
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'L', 'g', 'ml', 'packs')),
  application_date DATE NOT NULL,
  phi_days INTEGER CHECK (phi_days IS NULL OR phi_days >= 0),
  minimum_gap_days INTEGER CHECK (minimum_gap_days IS NULL OR minimum_gap_days >= 0),
  time_of_day TEXT NOT NULL CHECK (time_of_day IN ('Morning', 'Afternoon', 'Evening')),
  reason TEXT NOT NULL CHECK (reason IN ('Pest or Insects', 'Plant Disease', 'Weeds', 'Help Plants Grow', 'Other')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE agrochemical_applications
  ADD COLUMN IF NOT EXISTS phi_days INTEGER CHECK (phi_days IS NULL OR phi_days >= 0);

ALTER TABLE agrochemical_applications
  ADD COLUMN IF NOT EXISTS minimum_gap_days INTEGER
  CHECK (minimum_gap_days IS NULL OR minimum_gap_days >= 0);

CREATE INDEX IF NOT EXISTS agrochemical_applications_farmer_date_idx
  ON agrochemical_applications (farmer_id, application_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS agrochemical_application_sectors (
  application_id UUID NOT NULL REFERENCES agrochemical_applications(id) ON DELETE CASCADE,
  sector_id UUID NOT NULL REFERENCES tea_land_sectors(id) ON DELETE CASCADE,
  PRIMARY KEY (application_id, sector_id)
);

CREATE INDEX IF NOT EXISTS agrochemical_application_sectors_sector_id_idx
  ON agrochemical_application_sectors (sector_id, application_id);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS vehicle_number TEXT;

CREATE TABLE IF NOT EXISTS leaf_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  field_officer_id UUID NOT NULL REFERENCES users(id),
  farmer_id UUID NOT NULL REFERENCES users(id),
  tea_land_id UUID NOT NULL REFERENCES tea_lands(id),
  collector_id UUID NOT NULL REFERENCES users(id),
  vehicle_number TEXT NOT NULL,
  collection_date DATE NOT NULL,
  collection_time TIME NOT NULL,
  green_leaf_weight_kg NUMERIC(12, 3) NOT NULL CHECK (green_leaf_weight_kg > 0),
  leaf_quality TEXT NOT NULL CHECK (leaf_quality IN ('Good', 'Average', 'Poor')),
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Older installations may contain an incomplete leaf_collections table.
-- Add the newer columns before creating indexes that reference them.
ALTER TABLE leaf_collections
  ADD COLUMN IF NOT EXISTS vehicle_number TEXT,
  ADD COLUMN IF NOT EXISTS collection_date DATE,
  ADD COLUMN IF NOT EXISTS collection_time TIME,
  ADD COLUMN IF NOT EXISTS green_leaf_weight_kg NUMERIC(12, 3),
  ADD COLUMN IF NOT EXISTS leaf_quality TEXT,
  ADD COLUMN IF NOT EXISTS remarks TEXT,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS collected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS weight_kg NUMERIC,
  ADD COLUMN IF NOT EXISTS quality TEXT;

CREATE INDEX IF NOT EXISTS leaf_collections_officer_date_idx
  ON leaf_collections (field_officer_id, collection_date DESC, collection_time DESC);

CREATE INDEX IF NOT EXISTS leaf_collections_farmer_date_idx
  ON leaf_collections (farmer_id, collection_date DESC);

CREATE TABLE IF NOT EXISTS field_diaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  field_officer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES users(id),
  tea_land_id UUID NOT NULL REFERENCES tea_lands(id),
  diary_date DATE NOT NULL,
  activity TEXT NOT NULL CHECK (activity IN (
    'Plucking',
    'Pruning',
    'Fertilizer Application',
    'Chemical Application',
    'Weed Control',
    'Soil / Water Management',
    'Other'
  )),
  workers INTEGER NOT NULL CHECK (workers > 0),
  working_hours NUMERIC(5, 2) NOT NULL CHECK (working_hours > 0 AND working_hours <= 24),
  remarks TEXT,
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'Pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.field_diaries
  ADD COLUMN IF NOT EXISTS visit_type TEXT CHECK (visit_type IN (
    'Routine',
    'Plucking',
    'Crop Quality',
    'Agrochemical',
    'Land Maintenance',
    'Other'
  )),
  ADD COLUMN IF NOT EXISTS advice TEXT,
  ADD COLUMN IF NOT EXISTS follow_up_date DATE;

CREATE INDEX IF NOT EXISTS field_diaries_officer_date_idx
  ON field_diaries (field_officer_id, diary_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS green_leaf_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collector_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tea_land_id UUID NOT NULL REFERENCES tea_lands(id) ON DELETE CASCADE,
  collection_date DATE NOT NULL,
  collection_time TEXT NOT NULL,
  weight_kg NUMERIC(12, 3) NOT NULL CHECK (weight_kg > 0),
  vehicle_number TEXT NOT NULL CHECK (char_length(BTRIM(vehicle_number)) BETWEEN 1 AND 50),
  factory_destination TEXT NOT NULL CHECK (char_length(BTRIM(factory_destination)) BETWEEN 1 AND 150),
  leaf_quality TEXT NOT NULL CHECK (leaf_quality IN ('Good', 'Average', 'Poor')),
  moisture_percentage NUMERIC(5, 2) NOT NULL CHECK (moisture_percentage BETWEEN 0 AND 100),
  remarks TEXT CHECK (remarks IS NULL OR char_length(remarks) <= 1000),
  photo_url TEXT CHECK (photo_url IS NULL OR char_length(photo_url) <= 2048),
  status TEXT NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS green_leaf_collections_collector_created_at_idx
  ON green_leaf_collections (collector_id, created_at DESC);

CREATE INDEX IF NOT EXISTS green_leaf_collections_farmer_created_at_idx
  ON green_leaf_collections (farmer_id, created_at DESC);

-- Live database reconciliation. These statements are additive and safe at startup.
DO $$
BEGIN
  CREATE TYPE public.user_approval_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

DO $$
BEGIN
  CREATE TYPE public.inspector_alert_type AS ENUM (
    'upcoming_visit',
    'follow_up_due',
    'agricultural_advisory',
    'approved_chemical_guidance',
    'system'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

DO $$
BEGIN
  CREATE TYPE public.visit_advice_category AS ENUM (
    'approved_chemicals',
    'safe_chemical_application',
    'phi_waiting_period',
    'fertilizer_use',
    'other',
    'pest_management'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

DO $$
BEGIN
  CREATE TYPE public.inspector_visit_status AS ENUM (
    'completed',
    'follow_up_required'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE SEQUENCE IF NOT EXISTS public.green_leaf_collection_code_seq;
CREATE SEQUENCE IF NOT EXISTS public.visit_code_seq;
CREATE SEQUENCE IF NOT EXISTS public.processing_batch_code_seq;
CREATE SEQUENCE IF NOT EXISTS public.factory_dispatch_code_seq;

CREATE OR REPLACE FUNCTION public.generate_visit_code()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  visit_number BIGINT;
BEGIN
  visit_number := nextval('public.visit_code_seq');
  RETURN 'VST-' || lpad(
    visit_number::TEXT,
    GREATEST(5, length(visit_number::TEXT)),
    '0'
  );
END;
$function$;

CREATE TABLE IF NOT EXISTS factories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS approval_status public.user_approval_status,
  ADD COLUMN IF NOT EXISTS factory_id UUID REFERENCES public.factories(id);

ALTER TABLE green_leaf_collections
  ADD COLUMN IF NOT EXISTS collection_code TEXT,
  ADD COLUMN IF NOT EXISTS factory_id UUID REFERENCES public.factories(id),
  ADD COLUMN IF NOT EXISTS plucked_date DATE,
  ADD COLUMN IF NOT EXISTS sector_id UUID REFERENCES public.tea_land_sectors(id),
  ADD COLUMN IF NOT EXISTS phi_status TEXT,
  ADD COLUMN IF NOT EXISTS phi_safe_date DATE,
  ADD COLUMN IF NOT EXISTS phi_limiting_application_id UUID,
  ADD COLUMN IF NOT EXISTS phi_calculated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS factory_review_status TEXT,
  ADD COLUMN IF NOT EXISTS factory_review_reason TEXT,
  ADD COLUMN IF NOT EXISTS factory_reviewed_by UUID REFERENCES public.users(id),
  ADD COLUMN IF NOT EXISTS factory_reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS leaf_collection_id UUID REFERENCES public.leaf_collections(id),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE public.green_leaf_collections
  ALTER COLUMN collector_id DROP NOT NULL,
  ALTER COLUMN vehicle_number DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS green_leaf_collections_leaf_collection_id_uidx
  ON public.green_leaf_collections (leaf_collection_id)
  WHERE leaf_collection_id IS NOT NULL;

ALTER TABLE green_leaf_collections
  ALTER COLUMN collection_code SET DEFAULT (
    'COL-'::TEXT ||
    lpad((nextval('public.green_leaf_collection_code_seq'))::TEXT, 6, '0'::TEXT)
  );

CREATE TABLE IF NOT EXISTS public.factory_chemical_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id UUID NOT NULL REFERENCES public.factories(id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted')),
  remarks TEXT,
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS factory_chemical_orders_factory_created_idx
  ON public.factory_chemical_orders (factory_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.factory_chemical_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.factory_chemical_orders(id) ON DELETE CASCADE,
  approved_agrochemical_id UUID NOT NULL REFERENCES public.approved_agrochemicals(id) ON DELETE RESTRICT,
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'L', 'g', 'ml', 'packs')),
  expected_usage_period TEXT NOT NULL CHECK (char_length(expected_usage_period) BETWEEN 1 AND 100),
  remarks TEXT CHECK (remarks IS NULL OR char_length(remarks) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS factory_chemical_order_items_order_idx
  ON public.factory_chemical_order_items (order_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.factory_chemical_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id UUID NOT NULL REFERENCES public.factories(id) ON DELETE RESTRICT,
  approved_agrochemical_id UUID NOT NULL REFERENCES public.approved_agrochemicals(id) ON DELETE RESTRICT,
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity >= 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'L', 'g', 'ml', 'packs')),
  approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_by UUID REFERENCES public.users(id) ON DELETE RESTRICT,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, factory_id)
);

CREATE INDEX IF NOT EXISTS factory_chemical_stock_available_idx
  ON public.factory_chemical_stock (factory_id, approval_status, approved_agrochemical_id);

CREATE TABLE IF NOT EXISTS public.factory_chemical_distributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id UUID NOT NULL REFERENCES public.factories(id) ON DELETE RESTRICT,
  stock_id UUID NOT NULL,
  issued_to_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  tea_land_id UUID NOT NULL REFERENCES public.tea_lands(id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  activity TEXT NOT NULL CHECK (activity IN (
    'Plucking',
    'Pruning',
    'Fertilizer Application',
    'Chemical Application',
    'Weed Control',
    'Soil / Water Management',
    'Other'
  )),
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'L', 'g', 'ml', 'packs')),
  distribution_date DATE NOT NULL DEFAULT (timezone('Asia/Colombo', NOW())::DATE),
  remarks TEXT CHECK (remarks IS NULL OR char_length(remarks) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  FOREIGN KEY (stock_id, factory_id)
    REFERENCES public.factory_chemical_stock (id, factory_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS factory_chemical_distributions_factory_date_idx
  ON public.factory_chemical_distributions (factory_id, distribution_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS public.processing_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_code TEXT NOT NULL UNIQUE DEFAULT (
    'BATCH-' || lpad(nextval('public.processing_batch_code_seq')::TEXT, 5, '0')
  ),
  factory_id UUID NOT NULL REFERENCES public.factories(id) ON DELETE RESTRICT,
  manufactured_date DATE NOT NULL,
  responsible_officer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  current_stage TEXT NOT NULL DEFAULT 'Withering' CHECK (current_stage IN (
    'Withering', 'Rolling', 'Fermentation', 'Drying', 'Sorting', 'Completed'
  )),
  status TEXT NOT NULL DEFAULT 'Processing' CHECK (status IN ('Processing', 'Completed')),
  input_weight_kg NUMERIC(12, 3) NOT NULL CHECK (input_weight_kg > 0),
  output_weight_kg NUMERIC(12, 3) CHECK (output_weight_kg IS NULL OR output_weight_kg > 0),
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (current_stage = 'Completed' AND status = 'Completed' AND output_weight_kg IS NOT NULL)
    OR (
      current_stage <> 'Completed'
      AND status = 'Processing'
      AND output_weight_kg IS NULL
    )
  )
);

CREATE INDEX IF NOT EXISTS processing_batches_factory_created_idx
  ON public.processing_batches (factory_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.batch_collections (
  batch_id UUID NOT NULL REFERENCES public.processing_batches(id) ON DELETE CASCADE,
  green_leaf_collection_id UUID NOT NULL
    REFERENCES public.green_leaf_collections(id) ON DELETE RESTRICT,
  quantity_kg NUMERIC(12, 3) NOT NULL CHECK (quantity_kg > 0),
  PRIMARY KEY (batch_id, green_leaf_collection_id)
);

CREATE INDEX IF NOT EXISTS batch_collections_green_leaf_collection_idx
  ON public.batch_collections (green_leaf_collection_id);

CREATE TABLE IF NOT EXISTS public.batch_stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.processing_batches(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN (
    'Withering', 'Rolling', 'Fermentation', 'Drying', 'Sorting', 'Completed'
  )),
  recorded_at TIMESTAMPTZ NOT NULL,
  quantity_kg NUMERIC(12, 3) NOT NULL CHECK (quantity_kg > 0),
  remarks TEXT,
  recorded_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS batch_stage_history_batch_stage_idx
  ON public.batch_stage_history (batch_id, stage);

CREATE TABLE IF NOT EXISTS public.factory_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispatch_code TEXT NOT NULL UNIQUE DEFAULT (
    'DISP-' || lpad(nextval('public.factory_dispatch_code_seq')::TEXT, 5, '0')
  ),
  factory_id UUID NOT NULL REFERENCES public.factories(id) ON DELETE RESTRICT,
  batch_id UUID NOT NULL REFERENCES public.processing_batches(id) ON DELETE RESTRICT,
  grade TEXT NOT NULL CHECK (char_length(BTRIM(grade)) BETWEEN 1 AND 50),
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL DEFAULT 'kg' CHECK (unit = 'kg'),
  destination TEXT NOT NULL CHECK (char_length(BTRIM(destination)) BETWEEN 1 AND 150),
  vehicle_number TEXT NOT NULL CHECK (char_length(BTRIM(vehicle_number)) BETWEEN 1 AND 50),
  packed_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Dispatched')),
  remarks TEXT CHECK (remarks IS NULL OR char_length(remarks) <= 1000),
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.factory_report_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id UUID NOT NULL REFERENCES public.factories(id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  report_type TEXT NOT NULL CHECK (report_type IN (
    'green_leaf',
    'chemical_usage',
    'production',
    'tea_dispatch',
    'phi_traceability',
    'field_diary'
  )),
  status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN (
    'Draft', 'Submitted', 'Verified', 'Approved', 'Returned'
  )),
  filters JSONB NOT NULL DEFAULT '{}'::JSONB CHECK (jsonb_typeof(filters) = 'object'),
  snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS factory_report_submissions_factory_created_idx
  ON public.factory_report_submissions (factory_id, created_at DESC);

CREATE INDEX IF NOT EXISTS factory_report_submissions_factory_status_idx
  ON public.factory_report_submissions (factory_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS factory_dispatches_factory_packed_date_idx
  ON public.factory_dispatches (factory_id, packed_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS factory_dispatches_batch_idx
  ON public.factory_dispatches (batch_id);

CREATE TABLE IF NOT EXISTS field_diary_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  field_officer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  farmer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  tea_land_id UUID NOT NULL REFERENCES public.tea_lands(id) ON DELETE RESTRICT,
  work_date DATE NOT NULL,
  activity TEXT NOT NULL CHECK (activity IN (
    'Plucking',
    'Pruning',
    'Fertilizer Application',
    'Chemical Application',
    'Weed Control',
    'Soil / Water Management',
    'Other'
  )),
  workers INTEGER NOT NULL CHECK (workers > 0),
  working_hours NUMERIC NOT NULL CHECK (working_hours > 0 AND working_hours <= 24),
  remarks TEXT,
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'Pending')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS collector_farmer_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collector_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (collector_id, farmer_id)
);

CREATE TABLE IF NOT EXISTS inspector_farmer_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspector_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (inspector_id, farmer_id)
);

CREATE TABLE IF NOT EXISTS inspector_notification_settings (
  inspector_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  push_enabled BOOLEAN NOT NULL,
  email_enabled BOOLEAN NOT NULL,
  visit_reminders BOOLEAN NOT NULL,
  advisory_alerts BOOLEAN NOT NULL
);

CREATE TABLE IF NOT EXISTS visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_code TEXT NOT NULL UNIQUE DEFAULT public.generate_visit_code(),
  inspector_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tea_land_id UUID NOT NULL REFERENCES public.tea_lands(id) ON DELETE CASCADE,
  visit_date DATE NOT NULL,
  advice_category public.visit_advice_category NOT NULL,
  advice_text TEXT NOT NULL,
  follow_up_required BOOLEAN NOT NULL DEFAULT FALSE,
  next_visit_date DATE,
  status public.inspector_visit_status NOT NULL,
  record_status TEXT NOT NULL DEFAULT 'submitted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  visit_time TIME,
  CHECK (
    NOT follow_up_required
    OR (next_visit_date IS NOT NULL AND next_visit_date > visit_date)
  )
);

CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inspector_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type public.inspector_alert_type NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  related_visit_id UUID REFERENCES public.visits(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inspector_alert_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  alert_type public.inspector_alert_type NOT NULL DEFAULT 'agricultural_advisory',
  recipient_type TEXT NOT NULL CHECK (recipient_type IN (
    'all_inspectors',
    'all_farmers',
    'all_collectors',
    'specific_user',
    'specific_district'
  )),
  recipient_value TEXT,
  scheduled_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN (
    'draft',
    'scheduled',
    'sent',
    'cancelled'
  )),
  created_by UUID REFERENCES public.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sent_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS corrective_proofs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id UUID NOT NULL REFERENCES public.visits(id) ON DELETE CASCADE,
  farmer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  inspector_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  proof_url TEXT,
  file_name TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  reviewer_note TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.factories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.field_diary_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collector_farmer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspector_farmer_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspector_notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inspector_alert_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.corrective_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factory_chemical_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factory_chemical_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factory_chemical_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factory_chemical_distributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factory_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factory_report_submissions ENABLE ROW LEVEL SECURITY;
