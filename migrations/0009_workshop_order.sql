-- Werkstatt als eine einzige geordnete Bildfolge pro Piece (kein Before/Interventions mehr).
-- Bestehende Fotos: zuerst die bisherigen "raw", dann die "change", jeweils nach Upload-Zeit.
--   npx wrangler d1 execute karten-db --remote --file migrations/0009_workshop_order.sql
ALTER TABLE workshop_entries ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

UPDATE workshop_entries SET sort_order = (
  SELECT COUNT(*) FROM workshop_entries o
  WHERE o.point_id = workshop_entries.point_id
    AND (CASE o.kind WHEN 'raw' THEN 0 ELSE 1 END, o.created_at, o.id)
      < (CASE workshop_entries.kind WHEN 'raw' THEN 0 ELSE 1 END, workshop_entries.created_at, workshop_entries.id)
);
