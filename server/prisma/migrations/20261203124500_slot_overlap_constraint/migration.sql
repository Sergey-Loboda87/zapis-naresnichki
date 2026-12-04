-- Расширение для GiST-индексов по обычным типам (date).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Минуты от начала дня нужны для проверки пересечений на уровне БД.
ALTER TABLE "request_slots" ADD COLUMN "start_min" INTEGER;
ALTER TABLE "request_slots" ADD COLUMN "end_min" INTEGER;

UPDATE "request_slots"
SET
  "start_min" = split_part("start_time", ':', 1)::int * 60
    + split_part("start_time", ':', 2)::int,
  "end_min" = split_part("end_time", ':', 1)::int * 60
    + split_part("end_time", ':', 2)::int;

ALTER TABLE "request_slots" ALTER COLUMN "start_min" SET NOT NULL;
ALTER TABLE "request_slots" ALTER COLUMN "end_min" SET NOT NULL;

-- Два подтверждённых слота не могут пересекаться в один день.
-- Предложенные слоты (PROPOSED) могут пересекаться: это варианты на выбор.
ALTER TABLE "request_slots"
ADD CONSTRAINT "request_slots_confirmed_no_overlap"
EXCLUDE USING gist (
  "date" WITH =,
  int4range("start_min", "end_min", '[)') WITH &&
) WHERE ("status" = 'CONFIRMED');
