-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('male', 'female', 'non_binary', 'other', 'undisclosed');

-- CreateEnum
CREATE TYPE "DrawStatus" AS ENUM ('COMPLETED');

-- CreateTable
CREATE TABLE "draws" (
    "id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "executed_by_user_id" UUID NOT NULL,
    "status" "DrawStatus" NOT NULL DEFAULT 'COMPLETED',
    "participant_count" INTEGER NOT NULL,
    "cross_gender_matches" INTEGER NOT NULL,
    "same_gender_matches" INTEGER NOT NULL,
    "maximize_cross_gender" BOOLEAN NOT NULL DEFAULT true,
    "allow_same_gender_fallback" BOOLEAN NOT NULL DEFAULT true,
    "require_paid_if_enabled" BOOLEAN NOT NULL DEFAULT true,
    "reveal_at" TIMESTAMP(3),
    "executed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "draws_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" UUID NOT NULL,
    "draw_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "giver_participant_id" UUID NOT NULL,
    "giver_user_id" UUID,
    "recipient_participant_id" UUID NOT NULL,
    "recipient_user_id" UUID,
    "recipient_name" TEXT NOT NULL,
    "recipient_gender" "Gender" NOT NULL,
    "is_cross_gender" BOOLEAN NOT NULL DEFAULT false,
    "is_revealed" BOOLEAN NOT NULL DEFAULT false,
    "revealed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "draws_group_id_key" ON "draws"("group_id");

-- CreateIndex
CREATE INDEX "draws_executed_by_user_id_idx" ON "draws"("executed_by_user_id");

-- CreateIndex
CREATE INDEX "draws_executed_at_idx" ON "draws"("executed_at");

-- CreateIndex
CREATE INDEX "assignments_draw_id_idx" ON "assignments"("draw_id");

-- CreateIndex
CREATE INDEX "assignments_group_id_giver_user_id_idx" ON "assignments"("group_id", "giver_user_id");

-- CreateIndex
CREATE INDEX "assignments_giver_user_id_idx" ON "assignments"("giver_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "assignments_draw_id_giver_participant_id_key" ON "assignments"("draw_id", "giver_participant_id");

-- CreateIndex
CREATE UNIQUE INDEX "assignments_draw_id_recipient_participant_id_key" ON "assignments"("draw_id", "recipient_participant_id");

-- AddForeignKey
ALTER TABLE "draws" ADD CONSTRAINT "draws_executed_by_user_id_fkey" FOREIGN KEY ("executed_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_draw_id_fkey" FOREIGN KEY ("draw_id") REFERENCES "draws"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_giver_user_id_fkey" FOREIGN KEY ("giver_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
