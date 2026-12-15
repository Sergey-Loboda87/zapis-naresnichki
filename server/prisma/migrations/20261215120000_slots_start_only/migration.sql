-- Слот задаёт только время начала: запись больше не занимает период.
ALTER TABLE "request_slots" DROP CONSTRAINT IF EXISTS "request_slots_confirmed_no_overlap";

UPDATE "request_slots"
SET "end_time" = "start_time", "end_min" = "start_min"
WHERE "end_time" <> "start_time" OR "end_min" <> "start_min";

UPDATE "request_messages"
SET "proposed_end_time" = NULL
WHERE "proposed_end_time" IS NOT NULL;

-- Две подтверждённые записи не могут начинаться в одно и то же время.
CREATE UNIQUE INDEX IF NOT EXISTS "request_slots_confirmed_start_unique"
ON "request_slots" ("date", "start_time") WHERE "status" = 'CONFIRMED';
