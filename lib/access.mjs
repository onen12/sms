import { q } from './db.mjs';

const see = ['students.view', 'students.details', 'results.view'];
export const ROLES = {
  'Super Administrator': [...see, 'students.manage', 'courses.manage', 'results.publish', 'fees.view', 'fees.manage', 'users.manage', 'announce'],
  Director: [...see, 'fees.view'],
  Headteacher: [...see, 'courses.manage', 'results.publish', 'fees.view', 'announce'],
  'Deputy Headteacher': [...see, 'announce'],
  'Director of Studies': [...see, 'courses.manage', 'results.publish'],
  Registrar: ['students.view', 'students.details', 'students.manage'],
  Bursar: ['students.view', 'fees.view', 'fees.manage'],
  Accountant: ['students.view', 'fees.view'],
  'Matron/Patron': ['students.view'],
  Librarian: [], Storekeeper: [], 'Transport Manager': [], 'HR Manager': [],
  Teacher: [], Parent: [], Student: [],
};

// 'full' | 'basic' | 'own' | 'course' | null. Every student page and photo goes through this.
export async function accessTo(user, id) {
  const [s] = await q(`select s.user_id,
    exists(select 1 from student_guardians sg join guardians g on g.id=sg.guardian_id where sg.student_id=s.id and g.user_id=$3) child,
    exists(select 1 from course_students m join courses c on c.id=m.course_id where m.student_id=s.id and m.left_on is null
      and c.ended_on is null and c.teacher_id=$3 and s.status='active') taught
    from students s where s.id=$1 and s.school_id=$2`, [id, user.school_id, user.id]);
  if (!s) return null;
  if (user.permissions.includes('students.details')) return 'full';
  if (user.permissions.includes('students.view')) return 'basic';
  if (user.role === 'Parent' && s.child || user.role === 'Student' && s.user_id === user.id) return 'own';
  return user.role === 'Teacher' && s.taught ? 'course' : null;
}
