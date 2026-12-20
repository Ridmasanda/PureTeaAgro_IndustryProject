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
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (chemical_type, product_name)
);

INSERT INTO approved_agrochemicals (chemical_type, product_name, active_ingredient)
VALUES
  ('Fertilizer', 'GreenGrow Fertilizer', 'GreenGrow Fertilizer'),
  ('Fertilizer', 'RootBoost Fertilizer', 'RootBoost Fertilizer'),
  ('Pesticide', 'Brunolium/Tar Acids', 'Brunolium/Tar Acids'),
  ('Pesticide', 'Calcium hydroxide', 'Calcium hydroxide'),
  ('Pesticide', 'Chlorantraniliprole', 'Chlorantraniliprole'),
  ('Pesticide', 'Copper hydroxide', 'Copper hydroxide'),
  ('Pesticide', 'Copper oxide', 'Copper oxide'),
  ('Pesticide', 'Copper sulphate', 'Copper sulphate'),
  ('Pesticide', 'Diazinon', 'Diazinon'),
  ('Pesticide', 'Diuron', 'Diuron'),
  ('Pesticide', 'Emamectin Benzoate', 'Emamectin Benzoate'),
  ('Pesticide', 'Fipronil', 'Fipronil'),
  ('Pesticide', 'Fluopyram', 'Fluopyram'),
  ('Pesticide', 'Glufosinate ammonium', 'Glufosinate ammonium'),
  ('Pesticide', 'Glyphosate', 'Glyphosate'),
  ('Pesticide', 'Hexaconazole', 'Hexaconazole'),
  ('Pesticide', 'MCPA', 'MCPA'),
  ('Pesticide', 'Methyl Isothiocyanate/Metam', 'Methyl Isothiocyanate/Metam'),
  ('Pesticide', 'Oxyfluorfen', 'Oxyfluorfen'),
  ('Pesticide', 'Propiconazole', 'Propiconazole'),
  ('Pesticide', 'Sulphur', 'Sulphur'),
  ('Pesticide', 'Tebuconazole', 'Tebuconazole')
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
