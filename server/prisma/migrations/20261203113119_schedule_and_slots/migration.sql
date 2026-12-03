-- CreateEnum
CREATE TYPE "RequestSlotStatus" AS ENUM ('PROPOSED', 'CONFIRMED');

-- CreateTable
CREATE TABLE "schedule_days" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "start_time" TEXT NOT NULL DEFAULT '10:00',
    "end_time" TEXT NOT NULL DEFAULT '19:00',
    "break_start" TEXT,
    "break_end" TEXT,
    "is_closed" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "schedule_days_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "busy_blocks" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "busy_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "request_slots" (
    "id" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "status" "RequestSlotStatus" NOT NULL DEFAULT 'PROPOSED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "request_slots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "schedule_days_date_key" ON "schedule_days"("date");

-- CreateIndex
CREATE INDEX "busy_blocks_date_idx" ON "busy_blocks"("date");

-- CreateIndex
CREATE INDEX "request_slots_request_id_idx" ON "request_slots"("request_id");

-- CreateIndex
CREATE INDEX "request_slots_date_status_idx" ON "request_slots"("date", "status");

-- AddForeignKey
ALTER TABLE "request_slots" ADD CONSTRAINT "request_slots_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
