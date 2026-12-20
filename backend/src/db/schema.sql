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
ON CONFLICT (chemical_type, product_name) DO UPDATE
SET phi_days = COALESCE(approved_agrochemicals.phi_days, EXCLUDED.phi_days),
    minimum_gap_days = COALESCE(approved_agrochemicals.minimum_gap_days, EXCLUDED.minimum_gap_days),
    minimum_gap_label = COALESCE(approved_agrochemicals.minimum_gap_label, EXCLUDED.minimum_gap_label);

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

UPDATE agrochemical_applications AS application
SET phi_days = COALESCE(application.phi_days, chemical.phi_days),
    minimum_gap_days = COALESCE(application.minimum_gap_days, chemical.minimum_gap_days)
FROM approved_agrochemicals AS chemical
WHERE application.chemical_type = chemical.chemical_type
  AND application.product_name = chemical.product_name
  AND (application.phi_days IS NULL OR application.minimum_gap_days IS NULL);

CREATE INDEX IF NOT EXISTS agrochemical_applications_farmer_date_idx
  ON agrochemical_applications (farmer_id, application_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS agrochemical_application_sectors (
  application_id UUID NOT NULL REFERENCES agrochemical_applications(id) ON DELETE CASCADE,
  sector_id UUID NOT NULL REFERENCES tea_land_sectors(id) ON DELETE CASCADE,
  PRIMARY KEY (application_id, sector_id)
);

CREATE INDEX IF NOT EXISTS agrochemical_application_sectors_sector_id_idx
  ON agrochemical_application_sectors (sector_id, application_id);
