-- One unlock row per profile pair. A concurrent double-click must not burn
-- two monthly credits or charge twice for the same contact.
-- Keep the earliest row per pair, then enforce uniqueness.
DELETE FROM "unlocked_contacts" a
USING "unlocked_contacts" b
WHERE a.id > b.id
  AND a.unlocker_profile_id = b.unlocker_profile_id
  AND a.unlocked_profile_id = b.unlocked_profile_id;
--> statement-breakpoint
DROP INDEX IF EXISTS "unlocked_contacts_profiles_idx";
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "unlocked_contacts_pair_unique"
  ON "unlocked_contacts" ("unlocker_profile_id", "unlocked_profile_id");
