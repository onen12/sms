import { redirect } from 'next/navigation';
import { requireUser } from '../../../../../lib/auth';
import { q } from '../../../../../lib/db.mjs';
import QRCode from 'qrcode';
import { notFound } from 'next/navigation';

export default async function Card({ params }) {
  const user = await requireUser('students.manage');
  const [s] = await q(`select s.*,c.code from students s left join classes c on c.id=s.class_id where s.id=$1 and s.school_id=$2 and status='active'`, [Number((await params).id) || 0, user.school_id]);
  if (!s) notFound();
  return <><div className="idcard"><h2>{user.school}</h2><img src={`/students/${s.id}/photo`} alt="Photo" /><div><strong>{s.first_name} {s.last_name}</strong><br />{s.admission_number}<br />Class {s.code}{s.code && <><br /><span className="tag">{s.code[0] === 'P' ? 'Primary' : 'Secondary'}</span> <span className="tag sun">{s.residence}</span></>}</div>
    <img src={await QRCode.toDataURL(s.admission_number, { margin: 1 })} alt="QR code of admission number" /></div><p>Print with your browser (Ctrl+P).</p></>;
}
