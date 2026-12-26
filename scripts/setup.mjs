import { readFile } from 'fs/promises';
import bcrypt from 'bcryptjs';
import { ROLES } from '../lib/access.mjs';
import { pool, q } from '../lib/db.mjs';

const { SCHOOL_NAME = 'Your School Name', ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
await q(await readFile('db/schema.sql', 'utf8'));
await q(`insert into schools(code,name) values('MAIN',$1) on conflict(code) do nothing`, [SCHOOL_NAME]);
for (const [name, p] of Object.entries(ROLES))
  await q('insert into roles(name,permissions) values($1,$2) on conflict(name) do update set permissions=$2', [name, p]);
if (ADMIN_EMAIL && ADMIN_PASSWORD?.length >= 12) {
  await q(`insert into users(school_id,role_id,name,email,password_hash)
    select s.id,r.id,'Administrator',$1,$2 from schools s, roles r where s.code='MAIN' and r.name='Super Administrator' on conflict(email) do nothing`,
    [ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 12)]);
  console.log('Database and administrator ready.');
} else console.log('Database ready. No administrator: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters).');
await pool.end();
