-- CreateEnum
CREATE TYPE "AccountRegistrationPaymentStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'VERIFIED');

-- CreateEnum
CREATE TYPE "RegistrationPaymentStatus" AS ENUM ('PENDING', 'VERIFIED', 'FAILED', 'EXPIRED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "registration_payment_status" "AccountRegistrationPaymentStatus" NOT NULL DEFAULT 'NOT_REQUIRED';

-- CreateTable
CREATE TABLE "registration_payments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "payo_order_id" TEXT,
    "status_token_hash" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'ETB',
    "provider" TEXT NOT NULL DEFAULT 'Payo',
    "status" "RegistrationPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "provider_transaction_ref" TEXT,
    "checkout_url" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "verified_at" TIMESTAMP(3),
    "provider_metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "registration_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "registration_payments_payo_order_id_key" ON "registration_payments"("payo_order_id");

-- CreateIndex
CREATE UNIQUE INDEX "registration_payments_status_token_hash_key" ON "registration_payments"("status_token_hash");

-- CreateIndex
CREATE INDEX "registration_payments_user_id_status_idx" ON "registration_payments"("user_id", "status");

-- CreateIndex
CREATE INDEX "registration_payments_status_expires_at_idx" ON "registration_payments"("status", "expires_at");

-- AddForeignKey
ALTER TABLE "registration_payments" ADD CONSTRAINT "registration_payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
