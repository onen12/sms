import { requireUser } from '../../../../../lib/auth';
import { q } from '../../../../../lib/db.mjs';
import { accessTo } from '../../../../../lib/access.mjs';

export async function GET(_, { params }) {
  const user = await requireUser();
  const id = Number((await params).id) || 0;
  const [p] = await accessTo(user, id) ? await q('select * from student_photos where student_id=$1', [id]) : [];
  return p ? new Response(p.data, { headers: { 'Content-Type': p.mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } }) : new Response(null, { status: 404 });
}
