-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'SLOTS_PROPOSED', 'CONFIRMED', 'CANCELLED');

-- CreateTable
CREATE TABLE "requests" (
    "id" TEXT NOT NULL,
    "public_token" TEXT NOT NULL,
    "service_id" TEXT NOT NULL,
    "client_name" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "desired_date" DATE NOT NULL,
    "comment" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'NEW',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "requests_public_token_key" ON "requests"("public_token");

-- CreateIndex
CREATE INDEX "requests_status_created_at_idx" ON "requests"("status", "created_at");

-- AddForeignKey
ALTER TABLE "requests" ADD CONSTRAINT "requests_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
