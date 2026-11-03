-- PhonePe joins the provider enum. cashfree stays so existing captured rows still load.
-- The default is set in the next migration. Postgres will not use a value
-- added with ADD VALUE until that statement has committed.
ALTER TYPE "payment_provider" ADD VALUE IF NOT EXISTS 'phonepe';
