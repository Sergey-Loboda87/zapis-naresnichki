-- Пароль мастера, заданный при первом запуске.
CREATE TABLE "master_credentials" (
    "id" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "master_credentials_pkey" PRIMARY KEY ("id")
);
