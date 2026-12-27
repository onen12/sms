import { q } from '../../lib/db.mjs';
import Password from './password';
export const dynamic = 'force-dynamic';
import { redirect } from 'next/navigation';
import { signIn } from '../../lib/auth';

export default async function Login({ searchParams }) {
  const { failed } = await searchParams;
  async function action(form) {
    'use server';
    const ok = await signIn(String(form.get('email')), String(form.get('password')));
    redirect(ok ? '/' : '/login?failed=1');
  }
  const [school] = await q(`select name from schools where code='MAIN'`);
  return <div className="login"><section className="hero"><i /><h1>{school?.name || 'Your school'}</h1><p>Admissions, classes, results and fees in one place for staff, parents and students.</p></section>
    <form action={action} className="signin"><h2>Sign in to your account</h2>
      {failed && <p className="error" role="alert">That email and password didn’t match. After 5 wrong tries, wait 15 minutes.</p>}
      <label>Email<input name="email" type="email" autoComplete="username" required /></label><Password />
      <p>Forgot your password? Ask the school office.</p></form></div>;
}
