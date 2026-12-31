ALTER TABLE "PetState" ADD COLUMN "equipped" TEXT,
 ADD COLUMN "earnedOn" TEXT, ADD COLUMN "earnedToday" INTEGER NOT NULL DEFAULT 0;
CREATE TABLE "LearningClaim" (
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
 "key" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("userId","key")
);
CREATE TABLE "GemEntry" (
 "id" BIGSERIAL PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
 "delta" INTEGER NOT NULL, "balance" INTEGER NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "GemEntry_userId_createdAt_idx" ON "GemEntry"("userId","createdAt");

-- Cover native and web writes. PostgreSQL serializes concurrent updates on the pet row.
CREATE FUNCTION apply_gem_limit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  day_key text := to_char(statement_timestamp() AT TIME ZONE 'Asia/Tehran','YYYY-MM-DD');
  prior integer := CASE WHEN TG_OP='INSERT' THEN 0 ELSE OLD.gems END;
  earned integer := CASE WHEN TG_OP='UPDATE' AND OLD."earnedOn"=day_key THEN OLD."earnedToday" ELSE 0 END;
BEGIN
  IF NEW.gems < 0 THEN RAISE EXCEPTION 'Insufficient gems'; END IF;
  NEW.gems := least(NEW.gems, prior + greatest(0,50-earned));
  NEW."earnedOn" := day_key;
  NEW."earnedToday" := earned + greatest(0,NEW.gems-prior);
  RETURN NEW;
END $$;
CREATE TRIGGER pet_gem_limit BEFORE INSERT OR UPDATE OF gems ON "PetState"
 FOR EACH ROW EXECUTE FUNCTION apply_gem_limit();

CREATE FUNCTION audit_gem_balance() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  prior integer := CASE WHEN TG_OP='INSERT' THEN 0 ELSE OLD.gems END;
BEGIN
  IF prior <> NEW.gems THEN
    INSERT INTO "GemEntry" ("userId",delta,balance) VALUES (NEW."userId",NEW.gems-prior,NEW.gems);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pet_gem_entry AFTER INSERT OR UPDATE OF gems ON "PetState"
 FOR EACH ROW EXECUTE FUNCTION audit_gem_balance();
ALTER TABLE "PetState" ADD COLUMN energy INTEGER NOT NULL DEFAULT 85,
 ADD COLUMN "hungerLevel" INTEGER NOT NULL DEFAULT 25,
 ADD COLUMN happiness INTEGER NOT NULL DEFAULT 70,
 ADD COLUMN bond INTEGER NOT NULL DEFAULT 0;
