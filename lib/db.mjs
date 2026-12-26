import pg from 'pg';
pg.types.setTypeParser(1082, v => v); // keep DATE as text, no timezone shifts
export const pool = globalThis.smisPool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5,
  ssl: /@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL || '') ? false
    : process.env.DATABASE_CA ? { ca: process.env.DATABASE_CA } : { rejectUnauthorized: false } });
export const q = async (text, params) => (await pool.query(text, params)).rows;
pool.on('error', e => console.error(e.message));
