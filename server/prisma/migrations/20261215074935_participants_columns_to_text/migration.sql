/*
  Warnings:

  - The `gender` column on the `participants` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `registration_status` column on the `participants` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `payment_status` column on the `participants` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "participants" DROP COLUMN "gender",
ADD COLUMN     "gender" TEXT NOT NULL DEFAULT 'UNDISCLOSED',
DROP COLUMN "registration_status",
ADD COLUMN     "registration_status" TEXT NOT NULL DEFAULT 'PENDING',
DROP COLUMN "payment_status",
ADD COLUMN     "payment_status" TEXT NOT NULL DEFAULT 'UNPAID';

-- DropEnum
DROP TYPE "ParticipantGender";

-- DropEnum
DROP TYPE "ParticipantPaymentStatus";

-- DropEnum
DROP TYPE "RegistrationStatus";
