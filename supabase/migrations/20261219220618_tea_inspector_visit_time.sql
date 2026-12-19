ALTER TABLE public.visits
  ADD COLUMN IF NOT EXISTS visit_time time;
