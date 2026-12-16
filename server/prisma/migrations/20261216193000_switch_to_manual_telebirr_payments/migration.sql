-- AlterEnum
BEGIN;
CREATE TYPE "RegistrationPaymentStatus_new" AS ENUM ('PENDING', 'PENDING_VERIFICATION', 'PAID', 'REJECTED');
ALTER TABLE "registration_payments" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "registration_payments" ALTER COLUMN "status" TYPE "RegistrationPaymentStatus_new" USING ("status"::text::"RegistrationPaymentStatus_new");
ALTER TYPE "RegistrationPaymentStatus" RENAME TO "RegistrationPaymentStatus_old";
ALTER TYPE "RegistrationPaymentStatus_new" RENAME TO "RegistrationPaymentStatus";
DROP TYPE "RegistrationPaymentStatus_old";
ALTER TABLE "registration_payments" ALTER COLUMN "status" SET DEFAULT 'PENDING';
COMMIT;

-- DropIndex
DROP INDEX "registration_payments_payo_order_id_key";

-- DropIndex
DROP INDEX "registration_payments_status_expires_at_idx";

-- AlterTable
ALTER TABLE "registration_payments" DROP COLUMN "checkout_url",
DROP COLUMN "expires_at",
DROP COLUMN "payo_order_id",
DROP COLUMN "provider",
DROP COLUMN "provider_metadata",
DROP COLUMN "provider_transaction_ref",
ADD COLUMN     "payment_method" TEXT NOT NULL DEFAULT 'telebirr',
ADD COLUMN     "rejected_at" TIMESTAMP(3),
ADD COLUMN     "rejection_reason" TEXT,
ADD COLUMN     "reviewed_by_admin_id" UUID,
ADD COLUMN     "submitted_at" TIMESTAMP(3),
ADD COLUMN     "transaction_id" TEXT,
ADD COLUMN     "verification_notes" TEXT;

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "verification_notes" TEXT,
ALTER COLUMN "provider" SET DEFAULT 'telebirr';

-- CreateIndex
CREATE UNIQUE INDEX "registration_payments_transaction_id_key" ON "registration_payments"("transaction_id");

-- CreateIndex
CREATE INDEX "registration_payments_status_submitted_at_idx" ON "registration_payments"("status", "submitted_at");

-- CreateIndex
CREATE INDEX "registration_payments_created_at_idx" ON "registration_payments"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "payments_transaction_reference_key" ON "payments"("transaction_reference");

-- AddForeignKey
ALTER TABLE "registration_payments" ADD CONSTRAINT "registration_payments_reviewed_by_admin_id_fkey" FOREIGN KEY ("reviewed_by_admin_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

