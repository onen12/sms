import { redirect } from 'next/navigation';
import { signIn } from '../../lib/auth';

export default async function Login({ searchParams }) {
  const { failed } = await searchParams;
  async function action(form) {
    'use server';
    const ok = await signIn(String(form.get('email')), String(form.get('password')));
    redirect(ok ? '/' : '/login?failed=1');
  }
  return <main style={{ maxWidth: 420 }}><h1>Sign in</h1>
    <form action={action} className="panel">
      {failed && <p className="error">Sign-in failed. Check your details. After 5 wrong tries, wait 15 minutes.</p>}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" required /></label>
      <button>Sign in</button>
    </form></main>;
}
