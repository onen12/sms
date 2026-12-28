'use client';
import { useActionState } from 'react';

export default function Form({ action, classes }) {
  const [state, send, busy] = useActionState(action, {});
  const v = state.values || {};
  const field = (name, label, type = 'text', required) =>
    <label>{label}<input name={name} type={type} required={required} defaultValue={v[name]} /></label>;
  return <form action={send} className="panel">
    {state.error && <p className="error" role="alert">{state.error}</p>}
    {field('first_name', 'First name', 'text', true)}{field('last_name', 'Last name', 'text', true)}
    <label>Gender<select name="gender" defaultValue={v.gender}><option value="">Not recorded</option><option>Female</option><option>Male</option></select></label>
    {field('date_of_birth', 'Date of birth', 'date')}{field('admission_date', 'Admission date', 'date', true)}
    <label>Class<select name="class_id" defaultValue={v.class_id}>{classes.map(c => <option key={c.id} value={c.id}>{c.code}</option>)}</select></label>
    <label>Day or boarding<select name="residence" defaultValue={v.residence || 'Day'}><option>Day</option><option>Boarding</option></select></label>
    {field('dormitory', 'Dormitory (boarders only)')}
    {field('lin', 'LIN, if already issued')}
    <button disabled={busy}>Register student</button>
  </form>;
}
