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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tea_land_sectors_land_id_idx
  ON tea_land_sectors (tea_land_id, created_at);

CREATE TABLE IF NOT EXISTS agrochemical_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tea_land_id UUID NOT NULL REFERENCES tea_lands(id) ON DELETE CASCADE,
  chemical_type TEXT NOT NULL CHECK (chemical_type IN ('Fertilizer', 'Pesticide')),
  product_name TEXT NOT NULL,
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'L', 'g', 'ml', 'packs')),
  application_date DATE NOT NULL,
  time_of_day TEXT NOT NULL CHECK (time_of_day IN ('Morning', 'Afternoon', 'Evening')),
  reason TEXT NOT NULL CHECK (reason IN ('Pest or Insects', 'Plant Disease', 'Weeds', 'Help Plants Grow', 'Other')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS agrochemical_applications_farmer_date_idx
  ON agrochemical_applications (farmer_id, application_date DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS agrochemical_application_sectors (
  application_id UUID NOT NULL REFERENCES agrochemical_applications(id) ON DELETE CASCADE,
  sector_id UUID NOT NULL REFERENCES tea_land_sectors(id) ON DELETE CASCADE,
  PRIMARY KEY (application_id, sector_id)
);

CREATE INDEX IF NOT EXISTS agrochemical_application_sectors_sector_id_idx
  ON agrochemical_application_sectors (sector_id, application_id);
