import { redirect, notFound } from 'next/navigation';
import { requireUser } from '../../../../../lib/auth';
import { q } from '../../../../../lib/db.mjs';
import { teaching } from '../../../../../lib/course';

export default async function Register({ params, searchParams }) {
  const id = Number((await params).id) || 0;
  const { students } = await teaching(id);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Kampala' });
  const { day = today, saved } = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today ? day : today;
  const old = Object.fromEntries((await q('select student_id,status from attendance where course_id=$1 and day=$2', [id, date])).map(r => [r.student_id, r.status]));
  async function save(form) {
    'use server';
    const { user, students } = await teaching(id);
    for (const s of students) await q(`insert into attendance values($1,$2,$3,$4,$5) on conflict(course_id,student_id,day) do update set status=$4,recorded_by=$5`, [id, s.id, date, form.get(`s${s.id}`), user.id]);
    redirect(`/courses/${id}/register?day=${date}&saved=1`);
  }
  return <><h1>Attendance, {date}</h1>{saved && <p role="status">Attendance saved.</p>}
    <form><label>Another day<input type="date" name="day" defaultValue={date} max={today} /></label><button>Show day</button></form>
    <form action={save} className="panel" key={date}>{students.map(s => <label key={s.id}>{s.first_name} {s.last_name}<select name={`s${s.id}`} defaultValue={old[s.id] || 'present'}>{['present', 'absent', 'late', 'excused'].map(x => <option key={x}>{x}</option>)}</select></label>)}<button>Save attendance</button></form></>;
}
