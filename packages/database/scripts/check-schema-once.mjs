import postgres from 'postgres';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
dotenv.config({ path: path.join(root, '.env') });

const sql = postgres(process.env.DATABASE_URL, {
  connect_timeout: 8,
  ssl: 'require',
  max: 1,
});

try {
  const cols = await sql`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'required_complete'
  `;
  const enums = await sql`
    SELECT e.enumlabel
    FROM pg_enum e
    JOIN pg_type t ON t.oid = e.enumtypid
    WHERE t.typname = 'education_level'
    ORDER BY e.enumsortorder
  `;
  const indexes = await sql`
    SELECT indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname IN ('profiles_required_complete_idx', 'profiles_discover_idx')
  `;
  const tables = await sql`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename
  `;
  let migrations;
  try {
    migrations = await sql`
      SELECT created_at
      FROM drizzle.__drizzle_migrations
      ORDER BY created_at
    `;
  } catch (error) {
    migrations = { error: error.message };
  }
  console.log(JSON.stringify({
    required_complete: cols,
    education_level: enums.map((row) => row.enumlabel),
    indexes,
    table_count: tables.length,
    tables: tables.map((row) => row.tablename),
    migration_count: Array.isArray(migrations) ? migrations.length : null,
    migration_error: Array.isArray(migrations) ? null : migrations,
    last_migration_times: Array.isArray(migrations) ? migrations.slice(-5) : null,
  }, null, 2));
} finally {
  await sql.end({ timeout: 2 });
}
