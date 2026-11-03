ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "required_complete" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "profiles_required_complete_idx" ON "profiles" USING btree ("required_complete");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "profiles_discover_idx" ON "profiles" USING btree ("gender","required_complete","created_at");
--> statement-breakpoint
ALTER TYPE "public"."education_level" ADD VALUE IF NOT EXISTS 'Professional';
