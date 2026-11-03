-- Runs in its own migrate after 0021 commits the new enum value.
ALTER TABLE "payments" ALTER COLUMN "provider" SET DEFAULT 'phonepe';
