-- 0006 already created the catalog tables and their foreign keys.
-- This migration only adds the user columns that exist in the Drizzle schema
-- and were not created by 0000-0007. Replaying the generated CREATE TABLE
-- statements fails on a fresh database.
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email" varchar(255);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash" varchar(255);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "users" ADD CONSTRAINT "users_email_unique" UNIQUE("email");
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
