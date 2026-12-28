import { redirect } from 'next/navigation';
import { requireUser } from '../../../../lib/auth';
import { pool, q } from '../../../../lib/db.mjs';
import { admit } from '../../../../lib/students.mjs';
import Form from './form';

export default async function New() {
  const user = await requireUser('students.manage');
  const classes = await q('select id,code from classes where school_id=$1 order by left(code,1),code', [user.school_id]);
  async function action(_, form) {
    'use server';
    const current = await requireUser('students.manage');
    let student;
    try { student = await admit(pool, current, Object.fromEntries(form)); }
    catch (e) {
      if (!e.code) return { error: e.message, values: Object.fromEntries(form) };
      return { error: 'The student was not saved. Check the dates and try again.', values: Object.fromEntries(form) };
    }
    redirect(`/students/${student.id}`);
  }
  return <><h1>Register student</h1><Form action={action} classes={classes} /></>;
}
