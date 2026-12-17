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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tea_land_sectors_land_id_idx
  ON tea_land_sectors (tea_land_id, created_at);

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

ALTER TABLE leaf_collections
  ALTER COLUMN vehicle_number DROP NOT NULL;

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

CREATE INDEX IF NOT EXISTS field_diaries_officer_date_idx
  ON field_diaries (field_officer_id, diary_date DESC, created_at DESC);
