import { useState } from 'react';
import { api, clearSession, getSession, saveSession } from '../api.js';
import { Button, Card, Confirm, Field, Loaded, PageHeader, Skills, Toggle, useAction, useApi, useForm } from '../ui.jsx';

function ProfileForm({ profile }) {
  const [form, bind, setForm] = useForm({ ...profile, skills: profile.skills.join(', ') });
  const [deleting, setDeleting] = useState(false);
  const [run, busy] = useAction();
  const skills = form.skills.split(',').map((s) => s.trim()).filter(Boolean);
  const save = (e) => {
    e.preventDefault();
    run(() => api.put('/candidates/profile', { ...form, skills }), 'Your profile is saved.', (saved) => {
      const session = getSession();
      saveSession({ ...session, user: { ...session.user, name: saved.name } });
    });
  };
  const erase = (password) => run(() => api.post('/candidates/profile/erase', { password }), null, () => {
    clearSession();
    window.location.assign('/');
  });
  return (
    <>
      <form onSubmit={save} className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
        <Card title="What reviewers see first">
          <div className="grid gap-4">
            <Field label="Headline" required maxLength={120} placeholder="Full Stack Developer" {...bind('headline')} />
            <Field label="Summary" as="textarea" rows={6} required maxLength={3000} hint="Describe your work. Names, links, years and contact details are hidden during screening." {...bind('summary')} />
            <Field label="Skills, separated by commas" required placeholder="React, Node.js, PostgreSQL" {...bind('skills')} />
            {skills.length > 0 && <Skills list={[...new Set(skills)]} />}
            <Field label="Years of experience" type="number" min={0} max={60} required className="max-w-60" {...bind('experienceYears')} />
          </div>
        </Card>
        <div className="grid gap-5">
          <Card title="Shown after screening">
            <div className="grid gap-4">
              <Field label="Full name" autoComplete="name" required maxLength={100} {...bind('name')} />
              <Field label="Phone" type="tel" autoComplete="tel" maxLength={30} {...bind('phone')} />
              <Field label="Address" autoComplete="street-address" maxLength={200} {...bind('address')} />
              <Field label="Graduation year" type="number" min={1950} max={2040} {...bind('graduationYear')} />
              <Field label="Portfolio link" type="url" placeholder="https://" maxLength={300} {...bind('portfolioUrl')} />
            </div>
          </Card>
          <Card title="Your choices">
            <div className="grid gap-4">
              <Toggle label="Tell me about future jobs" hint="Recruiters can find you again and invite you." checked={form.consentRediscovery} onChange={(consentRediscovery) => setForm({ ...form, consentRediscovery })} />
              <Toggle label="I already work here and am open to a move" checked={form.internalEmployee} onChange={(internalEmployee) => setForm({ ...form, internalEmployee })} />
            </div>
          </Card>
        </div>
        <div className="flex flex-wrap gap-3 xl:col-span-2"><Button type="submit" disabled={busy}>Save profile</Button><Button kind="danger" onClick={() => setDeleting(true)}>Delete my data</Button></div>
      </form>
      {deleting && <Confirm title="Delete all your data?" text="This removes your profile, answers, messages and videos, closes your applications and ends your account. It cannot be undone." field="Enter your password to confirm" fieldType="password" button="Delete everything" busy={busy} onClose={() => setDeleting(false)} onConfirm={erase} />}
    </>
  );
}

export default function Profile() {
  const state = useApi('/candidates/profile');
  return (
    <>
      <PageHeader title="My profile" note="Used for every application you send" />
      <Loaded state={state}>{(profile) => <ProfileForm profile={profile} />}</Loaded>
    </>
  );
}
