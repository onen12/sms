import { notFound } from 'next/navigation';
import { requireUser } from './auth';
import { q } from './db.mjs';

// Registers and marks: only the course's own teacher, or the administrator.
export async function teaching(id) {
  const user = await requireUser();
  const [c] = await q('select * from courses where id=$1 and school_id=$2 and ended_on is null', [id, user.school_id]);
  if (!c || !(user.permissions.includes('users.manage') || user.role === 'Teacher' && c.teacher_id === user.id)) notFound();
  const students = await q(`select s.id,s.first_name,s.last_name from course_students m join students s on s.id=m.student_id
    where m.course_id=$1 and m.left_on is null and s.status='active' order by s.last_name`, [id]);
  return { user, c, students };
}
