import { readFile } from 'fs/promises';
import bcrypt from 'bcryptjs';
import { ROLES } from '../lib/access.mjs';
import { pool, q } from '../lib/db.mjs';

const clean = v => (v || '').trim().replace(/^["']|["']$/g, '');
const SCHOOL_NAME = clean(process.env.SCHOOL_NAME) || 'Your School Name';
const ADMIN_EMAIL = clean(process.env.ADMIN_EMAIL).toLowerCase(), ADMIN_PASSWORD = clean(process.env.ADMIN_PASSWORD);
const target = new URL(process.env.DATABASE_URL);
console.log(`Using database user ${target.username} at ${target.hostname}`);
await q(await readFile('db/schema.sql', 'utf8'));
await q(`insert into schools(code,name) values('MAIN',$1) on conflict(code) do nothing`, [SCHOOL_NAME]);
for (const [name, p] of Object.entries(ROLES))
  await q('insert into roles(name,permissions) values($1,$2) on conflict(name) do update set permissions=$2', [name, p]);
if (ADMIN_EMAIL && ADMIN_PASSWORD.length >= 12) {
  const reset = clean(process.env.ADMIN_RESET) === 'yes';
  const done = await q(`insert into users(school_id,role_id,name,email,password_hash)
    select s.id,r.id,'Administrator',$1,$2 from schools s, roles r where s.code='MAIN' and r.name='Super Administrator'
    on conflict(email) do ${reset ? 'update set password_hash=excluded.password_hash, role_id=excluded.role_id, active=true, failed_logins=0, locked_until=null' : 'nothing'} returning id`,
    [ADMIN_EMAIL, await bcrypt.hash(ADMIN_PASSWORD, 12)]);
  console.log(done.length ? `ADMIN READY: sign in as ${ADMIN_EMAIL}` : `ADMIN EXISTS: ${ADMIN_EMAIL} keeps its old password. Set ADMIN_RESET=yes to replace it.`);
} else console.log('NO ADMIN CREATED: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters).');
await pool.end();
