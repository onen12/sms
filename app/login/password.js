'use client';
import { useState } from 'react';
import { useFormStatus } from 'react-dom';

export default function Password() {
  const [show, setShow] = useState(false);
  const { pending } = useFormStatus();
  return <><label>Password<input name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required /></label>
    <label className="show"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />Show password</label>
    <button className="wide" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button></>;
}
