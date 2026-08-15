-- AlterTable
ALTER TABLE "model_routing_config" DROP COLUMN IF EXISTS "fallback_1_model_name",
DROP COLUMN IF EXISTS "fallback_2_model_name",
ADD COLUMN IF NOT EXISTS "config" JSONB,
ADD COLUMN IF NOT EXISTS "fallback_models" TEXT[] DEFAULT ARRAY[]::TEXT[];
