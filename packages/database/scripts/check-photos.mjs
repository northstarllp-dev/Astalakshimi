import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const dotenv = require('dotenv');
const postgres = require('postgres');
const rootEnv = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../.env');
dotenv.config({ path: rootEnv });
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL not set');
const sql = postgres(url, { max: 1, ssl: 'require' });
const photos = await sql`select id, profile_id, s3_key, is_primary, status, display_order from profile_photos order by created_at desc nulls last limit 25`;
console.log('PHOTO_COUNT=' + photos.length);
for (const p of photos) {
  console.log(JSON.stringify({ id: p.id, s3_key: p.s3_key, primary: p.is_primary, status: p.status }));
}
const users = await sql`select id, phone from users limit 10`;
console.log('USERS=' + users.length);
for (const u of users) console.log('user ' + u.id + ' phone=' + u.phone);
await sql.end();
