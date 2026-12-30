import { useNavigate, useParams } from 'react-router-dom';
import { api, getSession } from '../api.js';
import { POSITIONS } from '../format.js';
import CompetencyEditor from '../CompetencyEditor.jsx';
import { Back, Button, Card, Field, Loaded, PageHeader, Picker, Toggle, useAction, useApi, useForm } from '../ui.jsx';

const CHALLENGES = { CODE: 'Code', PRODUCT_TEARDOWN: 'Product teardown', DESIGN_CRITIQUE: 'Design critique', CASE_STUDY: 'Case study' };
const BLANK = { title: '', department: '', location: '', description: '', salaryMin: '', salaryMax: '', openings: 1, panelSize: 2, videoPrompt: '', managerId: '', recruiterId: '', panelIds: [], competencies: [{ name: '', description: '' }], challenge: null };

function Form({ job, options }) {
  const user = getSession().user;
  const [form, bind, setForm] = useForm(job ? { ...job, panelIds: job.panel.map((p) => p.id) } : { ...BLANK, department: user.position === 'HIRING_MANAGER' ? user.department : '', managerId: user.position === 'HIRING_MANAGER' ? user.id : '' });
  const [run, busy] = useAction();
  const navigate = useNavigate();
  const set = (values) => setForm((old) => ({ ...old, ...values }));
  const bindChallenge = (name) => ({ value: form.challenge[name], onChange: (e) => set({ challenge: { ...form.challenge, [name]: e.target.value } }) });
  const submit = (e) => {
    e.preventDefault();
    const body = Object.fromEntries(Object.keys(BLANK).map((key) => [key, form[key]]));
    run(() => (job ? api.put(`/hiringteam/jobs/${job.id}`, body) : api.post('/hiringteam/jobs', body)), 'Job saved. It opens once the hiring manager approves it.', (saved) => navigate(`/hiringteam/jobs/${saved.id}`));
  };
  const people = (position) => options.team.filter((p) => p.position === position).map((p) => <option key={p.id} value={p.id}>{p.name}, {p.department}</option>);
  return (
    <form onSubmit={submit} className="grid max-w-4xl gap-5">
      <Card title="The job">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Job title" required maxLength={120} className="sm:col-span-2" {...bind('title')} />
          <Field label="Department" required maxLength={60} {...bind('department')} />
          <Field label="Location" required maxLength={100} {...bind('location')} />
          <Field label="Description" as="textarea" rows={5} required className="sm:col-span-2" {...bind('description')} />
          <Field label="Lowest yearly salary (₹)" type="number" min={1} required {...bind('salaryMin')} />
          <Field label="Highest yearly salary (₹)" type="number" min={1} required {...bind('salaryMax')} />
          <Field label="Openings" type="number" min={1} max={100} required {...bind('openings')} />
          {user.position === 'RECRUITER' && <Field label="Hiring manager" as="select" required {...bind('managerId')}><option value="">Choose</option>{people('HIRING_MANAGER')}</Field>}
          {user.position === 'HIRING_MANAGER' && !job && <Field label="Recruiter" as="select" required {...bind('recruiterId')}><option value="">Choose</option>{people('RECRUITER')}</Field>}
        </div>
      </Card>
      <Card title="Scorecard" action={options.templates.length > 0 && (
        <Picker aria-label="Start from a saved scorecard" value="" onChange={(e) => set({ competencies: options.templates.find((t) => t.id === e.target.value).competencies })}><option value="" disabled>Start from a saved scorecard</option>{options.templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Picker>
      )}>
        <CompetencyEditor value={form.competencies} onChange={(competencies) => set({ competencies })} />
      </Card>
      <Card title="Interview panel">
        <div className="grid gap-3 sm:grid-cols-2">
          {options.team.map((p) => <Toggle key={p.id} label={p.name} hint={`${POSITIONS[p.position]}, ${p.department}`} checked={form.panelIds.includes(p.id)} onChange={(on) => set({ panelIds: on ? [...form.panelIds, p.id] : form.panelIds.filter((x) => x !== p.id) })} />)}
        </div>
        <Field label="Interviewers for each candidate" type="number" min={1} max={6} required className="mt-5 max-w-80" hint="Hirvexo picks the people with the fewest interviews" {...bind('panelSize')} />
      </Card>
      <Card title="Skill challenge">
        <Toggle label="Ask candidates for a short work sample" checked={Boolean(form.challenge)} onChange={(on) => set({ challenge: on ? { type: 'CODE', title: '', prompt: '', minutes: 45 } : null })} />
        {form.challenge && (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Type" as="select" {...bindChallenge('type')}>{Object.entries(CHALLENGES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Field>
            <Field label="Time limit in minutes" type="number" min={10} max={240} required {...bindChallenge('minutes')} />
            <Field label="Title" required maxLength={150} className="sm:col-span-2" {...bindChallenge('title')} />
            <Field label="Question" as="textarea" rows={4} required className="sm:col-span-2" {...bindChallenge('prompt')} />
          </div>
        )}
        <Field label="Video question (optional)" className="mt-5" maxLength={300} hint="Candidates can record up to 60 seconds. Reviewers see it only after blind screening." {...bind('videoPrompt')} />
      </Card>
      <Button type="submit" disabled={busy} className="justify-self-start text-lg">Save job</Button>
    </form>
  );
}

function EditForm({ id, options }) {
  const state = useApi(`/hiringteam/jobs/${id}`);
  return <Loaded state={state}>{(job) => <Form job={job} options={options} />}</Loaded>;
}

export default function JobForm() {
  const { id } = useParams();
  const options = useApi('/hiringteam/jobs/options');
  return (
    <>
      <Back to={id ? `/hiringteam/jobs/${id}` : '/hiringteam/jobs'}>Back</Back>
      <PageHeader title={id ? 'Edit job' : 'New job'} note="The hiring manager approves the budget and scorecard before the job opens" />
      <Loaded state={options}>{(data) => (id ? <EditForm id={id} options={data} /> : <Form options={data} />)}</Loaded>
    </>
  );
}
