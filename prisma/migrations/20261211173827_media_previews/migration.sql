-- Preserve custom integrity constraints; introduce only the preview metadata column.
ALTER TABLE "MediaAsset" ADD COLUMN IF NOT EXISTS "previewKey" TEXT;
-- Idempotent recovery for development databases where the first migration attempt stopped mid-file.
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='employee_user_same_tenant') THEN
  ALTER TABLE "Employee" ADD CONSTRAINT "employee_user_same_tenant" FOREIGN KEY ("tenantId","userId") REFERENCES "User" ("tenantId","id");
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='user_client_same_tenant') THEN
  ALTER TABLE "User" ADD CONSTRAINT "user_client_same_tenant" FOREIGN KEY ("tenantId","clientId") REFERENCES "Client" ("tenantId","id");
 END IF;
END $$;
