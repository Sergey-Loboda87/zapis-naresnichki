-- CreateEnum
CREATE TYPE "PushAudience" AS ENUM ('CLIENT', 'MASTER');

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" TEXT NOT NULL,
    "audience" "PushAudience" NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "request_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "push_subscriptions_audience_idx" ON "push_subscriptions"("audience");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_audience_key" ON "push_subscriptions"("endpoint", "audience");
