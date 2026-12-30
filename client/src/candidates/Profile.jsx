import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, FileText, Pencil, Upload } from 'lucide-react';
import { api, clearSession, getSession, saveSession } from '../api.js';
import { date, money } from '../format.js';
import { Badge, Button, Card, Confirm, Field, Loaded, PageHeader, Skills, Toggle, useAction, useApi, useForm } from '../ui.jsx';
import { fileSize, ProfileFields, RESUME_TYPES, resumeProblem, toBody, toForm, TypePicker } from './ProfileFields.jsx';

const TYPE_NAMES = { FRESHER: 'Fresher', EXPERIENCED: 'Experienced' };
const month = (value) => (value ? new Date(`${value}-15`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : 'Now');

// ---- Resume: view, download, upload or replace ----
function ResumeCard({ resume, reload }) {
  const input = useRef(null);
  const [run, busy] = useAction();
  const load = () => api.get('/candidates/profile/resume', { responseType: 'blob' });

  const view = () => {
    const tab = window.open('', '_blank'); // opened first, because browsers block tabs opened later
    run(async () => {
      try {
        const url = URL.createObjectURL(await load());
        if (tab) tab.location = url;
        else window.location.assign(url);
      } catch (error) {
        tab?.close();
        throw error;
      }
    });
  };
  const download = () => run(load, null, (blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = resume.fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  });
  const upload = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    run(() => {
      const problem = resumeProblem(file);
      if (problem) throw new Error(problem);
      const body = new FormData();
      body.append('resume', file);
      return api.put('/candidates/profile/resume', body);
    }, 'Your resume is saved.', reload);
  };

  return (
    <Card title="Resume">
      <div className="flex flex-wrap items-center gap-4">
        <span aria-hidden="true" className="grid size-13 shrink-0 place-items-center rounded-full bg-blush text-magenta-dark"><FileText /></span>
        <div className="min-w-0 flex-1 basis-48">
          <p className="font-bold break-words">{resume ? resume.fileName : 'No resume yet'}</p>
          <p className="text-sm text-muted">{resume ? `${fileSize(resume.size)}, uploaded ${date(resume.updatedAt)}` : 'PDF or Word file, up to 5 MB'}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {resume?.mimeType === 'application/pdf' && <Button kind="secondary" disabled={busy} onClick={view}><Eye className="size-5" />View</Button>}
          {resume && <Button kind="secondary" disabled={busy} onClick={download}><Download className="size-5" />Download</Button>}
          <Button disabled={busy} onClick={() => input.current.click()}><Upload className="size-5" />{resume ? 'Replace resume' : 'Upload resume'}</Button>
          <input ref={input} type="file" hidden aria-label="Resume file" accept={RESUME_TYPES} onChange={upload} />
        </div>
      </div>
    </Card>
  );
}

// ---- Reading the profile ----
/** rows: [['Phone', '+91 ...']] */
const Details = ({ rows }) => (
  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
    {rows.map(([label, value]) => (
      <div key={label} className="min-w-0">
        <dt className="text-sm font-semibold text-muted">{label}</dt>
        <dd className="mt-0.5 break-words whitespace-pre-line">{value || <span className="text-muted">Not added</span>}</dd>
      </div>
    ))}
  </dl>
);
const link = (url) => url && <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-magenta-dark underline underline-offset-4">{url.replace(/^https?:\/\/(www\.)?/, '')}</a>;
const salary = (value) => (value === null || value === undefined ? '' : `${money(value)} a year`);

const History = ({ items, none }) => (items.length ? (
  <ol className="grid gap-5">
    {items.map((item, index) => (
      <li key={index} className="border-l-4 border-pink pl-4">
        {item.title && <h3 className="break-words">{item.title}</h3>}
        {item.company && <p className="font-semibold">{item.company}</p>}
        {item.from && <p className="text-sm text-muted">{`${month(item.from)} to ${month(item.to)}`}</p>}
        {item.link && <p className="break-words">{link(item.link)}</p>}
        {item.about && <p className="mt-1 break-words whitespace-pre-line">{item.about}</p>}
      </li>
    ))}
  </ol>
) : <p className="text-muted">{none}</p>);

function ProfileView({ profile: p }) {
  const fresher = p.type === 'FRESHER';
  return (
    <div className="-mb-5 gap-5 xl:mb-0 xl:columns-2 [&>section]:mb-5 [&>section]:break-inside-avoid">
      <Card title="Personal and contact details">
        <Details rows={[['Full name', p.name], ['Email address', p.email], ['Phone number', p.phone], ['Date of birth', date(p.dateOfBirth)], ['Gender', p.gender], ['City', p.city], ['State', p.state], ['PIN code', p.pinCode], ['Address', p.address]]} />
      </Card>
      <Card title="Skills and summary">
        <h3 className="break-words">{p.headline || 'No headline yet'}</h3>
        {p.summary && <p className="mt-2 break-words whitespace-pre-line">{p.summary}</p>}
        <div className="my-4">{p.skills.length ? <Skills list={p.skills} /> : <p className="text-muted">No skills added</p>}</div>
        <Details rows={[['Languages', p.languages], ['Certifications', p.certifications]]} />
      </Card>
      <Card title="Education">
        <Details rows={[['Highest qualification', p.qualification], ['Course and subject', p.course], ['College or school', p.college], ['Passing year', p.graduationYear], ['Percentage or CGPA', p.score], ...(fresher ? [['12th marks', p.twelfthScore], ['10th marks', p.tenthScore]] : [])]} />
      </Card>
      {fresher ? (
        <>
          <Card title="Job preferences"><Details rows={[['Looking for', p.preferredRole], ['Preferred location', p.preferredLocation], ['Available from', date(p.availableFrom)]]} /></Card>
          <Card title="Projects and internships">
            <History items={p.projects} none="No projects added" />
            <div className="mt-5"><Details rows={[['Internships or training', p.internships]]} /></div>
          </Card>
        </>
      ) : (
        <>
          <Card title="Work experience"><History items={p.jobs} none="No jobs added" /></Card>
          <Card title="Experience and preferences"><Details rows={[['Total experience', p.experienceYears ? `${p.experienceYears} ${p.experienceYears === 1 ? 'year' : 'years'}` : p.jobs.length ? 'Less than one year' : ''], ['Notice period', p.noticePeriod], ['Current salary', salary(p.currentSalary)], ['Expected salary', salary(p.expectedSalary)], ['Preferred location', p.preferredLocation]]} /></Card>
        </>
      )}
      <Card title="Links"><Details rows={[['LinkedIn', link(p.linkedinUrl)], ['GitHub', link(p.githubUrl)], ['Portfolio', link(p.portfolioUrl)]]} /></Card>
      <Card title="Your choices"><Details rows={[['Tell me about future jobs', p.consentRediscovery ? 'Yes' : 'No'], ['I already work here', p.internalEmployee ? 'Yes' : 'No']]} /></Card>
    </div>
  );
}

// ---- Editing the profile ----
function ProfileEdit({ profile, onDone, onSaved }) {
  const [form, bind, setForm] = useForm(() => toForm(profile));
  const [run, busy] = useAction();
  const save = (e) => {
    e.preventDefault();
    run(() => api.put('/candidates/profile', toBody(form)), 'Your profile is saved.', onSaved);
  };
  return (
    <form onSubmit={save} className="grid gap-5">
      <Card><TypePicker legend="I am" value={form.type} onChange={(type) => setForm((old) => ({ ...old, type }))} /></Card>
      <ProfileFields form={form} bind={bind} setForm={setForm} Section={Card} emailNote="You log in with this email">
        {form.email.trim().toLowerCase() !== profile.email && (
          <Card title="Confirm your new email"><Field label="Current password" type="password" autoComplete="current-password" required className="sm:max-w-sm" {...bind('password')} /></Card>
        )}
        <Card title="Your choices">
          <div className="grid gap-4">
            <Toggle label="Tell me about future jobs" hint="Recruiters can find you again and invite you." checked={form.consentRediscovery} onChange={(consentRediscovery) => setForm((old) => ({ ...old, consentRediscovery }))} />
            <Toggle label="I already work here and am open to a move" checked={form.internalEmployee} onChange={(internalEmployee) => setForm((old) => ({ ...old, internalEmployee }))} />
          </div>
        </Card>
      </ProfileFields>
      <div className="flex flex-wrap gap-3"><Button type="submit" disabled={busy}>Save profile</Button><Button kind="secondary" onClick={onDone}>Cancel</Button></div>
    </form>
  );
}

function ProfilePage({ profile, reload }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [run, busy] = useAction();
  const navigate = useNavigate();
  const show = (edit) => {
    setEditing(edit);
    window.scrollTo(0, 0);
  };
  const saved = async (updated) => {
    const session = getSession();
    saveSession({ ...session, user: { ...session.user, name: updated.name, email: updated.email } });
    await reload();
    show(false);
    navigate('/candidates/profile', { replace: true }); // shows the new name in the header
  };
  const erase = (password) => run(() => api.post('/candidates/profile/erase', { password }), null, () => {
    clearSession();
    window.location.assign('/');
  });
  return (
    <>
      <PageHeader title="My profile" note="Used for every application you send">
        <Badge>{TYPE_NAMES[profile.type]}</Badge>
        {!editing && <Button onClick={() => show(true)}><Pencil className="size-5" />Edit profile</Button>}
      </PageHeader>
      <div className="grid gap-5">
        <ResumeCard resume={profile.resume} reload={reload} />
        {editing ? <ProfileEdit profile={profile} onDone={() => show(false)} onSaved={saved} /> : <ProfileView profile={profile} />}
        {!editing && <div><Button kind="danger" onClick={() => setDeleting(true)}>Delete my data</Button></div>}
      </div>
      {deleting && <Confirm title="Delete all your data?" text="This removes your profile, resume, answers, messages and videos, closes your applications and ends your account. It cannot be undone." field="Enter your password to confirm" fieldType="password" button="Delete everything" busy={busy} onClose={() => setDeleting(false)} onConfirm={erase} />}
    </>
  );
}

export default function Profile() {
  const state = useApi('/candidates/profile');
  return <Loaded state={state}>{(profile) => <ProfilePage profile={profile} reload={state.reload} />}</Loaded>;
}