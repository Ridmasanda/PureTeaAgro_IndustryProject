BEGIN;

WITH duplicate_alerts AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY inspector_id, related_visit_id, type
           ORDER BY is_read, created_at, id
         ) AS duplicate_number
  FROM public.alerts
  WHERE type = 'upcoming_visit'
    AND related_visit_id IS NOT NULL
)
DELETE FROM public.alerts AS alert
USING duplicate_alerts
WHERE alert.id = duplicate_alerts.id
  AND duplicate_alerts.duplicate_number > 1;

CREATE UNIQUE INDEX IF NOT EXISTS alerts_upcoming_visit_unique_idx
  ON public.alerts (inspector_id, related_visit_id, type)
  WHERE type = 'upcoming_visit'
    AND related_visit_id IS NOT NULL;

COMMIT;
