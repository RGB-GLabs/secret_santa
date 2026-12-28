-- Drop group participation payment table/enum and group fee columns.
-- Mandatory 30 ETB registration payments (`registration_payments`) remain intact.

DROP TABLE IF EXISTS "payments";
DROP TYPE IF EXISTS "PaymentVerificationStatus";

ALTER TABLE "groups"
  DROP COLUMN IF EXISTS "participationFee",
  DROP COLUMN IF EXISTS "payment_provider";

ALTER TABLE "participants"
  DROP COLUMN IF EXISTS "payment_status";

ALTER TABLE "draws"
  DROP COLUMN IF EXISTS "require_paid_if_enabled";
