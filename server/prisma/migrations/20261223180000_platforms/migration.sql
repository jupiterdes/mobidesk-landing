ALTER TYPE "Board" ADD VALUE 'PLATFORM';
ALTER TYPE "ReviewKind" ADD VALUE 'ACCOUNT';
ALTER TYPE "TokenKind" RENAME VALUE 'CODEFORCES' TO 'ACCOUNT';

-- Platforms now come from shared/platforms.ts, so adding one needs no migration.
ALTER TABLE "ConnectedAccount" ALTER COLUMN "provider" TYPE TEXT USING lower("provider"::text);
DROP TYPE "Provider";
ALTER TABLE "ConnectedAccount" ADD COLUMN "value" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "checkedBy" TEXT;
UPDATE "ConnectedAccount" SET "value" = COALESCE(("data"->>'rating')::int, 0);
CREATE INDEX "ConnectedAccount_provider_value_idx" ON "ConnectedAccount"("provider", "value");

ALTER TABLE "Review" ADD COLUMN "provider" TEXT, ADD COLUMN "handle" TEXT, ADD COLUMN "claim" INTEGER, ADD COLUMN "code" TEXT;

ALTER TABLE "User" ALTER COLUMN "banner" SET DEFAULT 'saturn';
UPDATE "User" SET "banner" = CASE "banner" WHEN 'split' THEN 'eclipse' WHEN 'chevrons' THEN 'comet' WHEN 'blueprint' THEN 'constellation' WHEN 'facets' THEN 'moons' WHEN 'bars' THEN 'orbits' ELSE 'saturn' END;
