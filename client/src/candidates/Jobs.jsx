// Open jobs. Used on the public site and, with `inside`, in the candidate dashboard.
import { useDeferredValue, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Clock, MapPin } from 'lucide-react';
import { api, getSession } from '../api.js';
import { date, money } from '../format.js';
import { Back, Button, Card, LinkButton, Loaded, PageHeader, SearchBox, useAction, useApi } from '../ui.jsx';

const Frame = ({ inside, children }) => (inside ? children : <main className="mx-auto max-w-6xl px-5 py-12">{children}</main>);
const base = (inside) => (inside ? '/candidates/jobs' : '/jobs');

export function JobList({ inside }) {
  const [search, setSearch] = useState('');
  const state = useApi(`/candidates/jobs?search=${encodeURIComponent(useDeferredValue(search))}`);
  return (
    <Frame inside={inside}>
      <PageHeader title="Open jobs" note="Every application is reviewed by skills first, with your name hidden"><SearchBox label="Title, team or place" value={search} onChange={(e) => setSearch(e.target.value)} /></PageHeader>
      <Loaded state={state} empty="No open jobs match your search.">
        {(jobs) => (
          <div className="grid gap-5 md:grid-cols-2">
            {jobs.map((job) => (
              <Link key={job.id} to={`${base(inside)}/${job.id}`} className="flex flex-col rounded-2xl bg-card p-7 shadow-card transition-shadow hover:shadow-lg">
                <h2 className="text-2xl">{job.title}</h2>
                <p className="mt-1 flex items-center gap-1.5 text-muted"><MapPin className="size-4 shrink-0" />{job.location}</p>
                <p className="mt-3 line-clamp-2">{job.description}</p>
                <p className="mt-auto pt-4 font-bold">{money(job.salaryMin)} to {money(job.salaryMax)}</p>
              </Link>
            ))}
          </div>
        )}
      </Loaded>
    </Frame>
  );
}

export function JobDetails({ inside }) {
  const { id } = useParams();
  const state = useApi(`/candidates/jobs/${id}`);
  const role = getSession()?.user.role;
  const [run, busy] = useAction();
  const navigate = useNavigate();
  const apply = () => run(() => api.post(`/candidates/jobs/${id}/apply`), 'Your application was sent.', (application) => navigate(`/candidates?id=${application.id}`));
  const afterLogin = { from: `/candidates/jobs/${id}` };
  return (
    <Frame inside={inside}>
      <Back to={base(inside)}>All jobs</Back>
      <Loaded state={state}>
        {(job) => (
          <div className="grid items-start gap-5 lg:grid-cols-[2fr_1fr]">
            <Card>
              <h1 className="text-3xl sm:text-4xl">{job.title}</h1>
              <p className="mt-2 text-lg text-muted">{job.department}, {job.location}</p>
              <p className="mt-6 text-lg leading-relaxed whitespace-pre-wrap">{job.description}</p>
              <h2 className="mt-8 mb-2 text-xl">What we look for</h2>
              <ul>{job.competencies.map((c) => <li key={c.name} className="border-t border-line py-3"><strong>{c.name}</strong><span className="block text-muted">{c.description}</span></li>)}</ul>
            </Card>
            <Card>
              <p className="text-muted">Yearly salary</p>
              <p className="text-xl font-extrabold">{money(job.salaryMin)} to {money(job.salaryMax)}</p>
              <p className="mt-4 text-muted">Posted {date(job.approvedAt)}, {job.openings} {job.openings === 1 ? 'opening' : 'openings'}</p>
              {job.challenge && <p className="mt-4 flex gap-3 rounded-xl bg-petal p-4"><Clock className="shrink-0 text-magenta-dark" /><span>One skill challenge: <strong>{job.challenge.title}</strong>, up to {job.challenge.minutes} minutes.</span></p>}
              <div className="mt-6 grid gap-3">
                {!role && <LinkButton to="/login" state={afterLogin}>Log in to apply</LinkButton>}
                {!role && <LinkButton kind="secondary" to="/register" state={afterLogin}>Create an account</LinkButton>}
                {role === 'CANDIDATE' && <Button disabled={busy} onClick={apply}>Apply with my profile</Button>}
                {role === 'CANDIDATE' && <LinkButton kind="secondary" to="/candidates/profile">Check my profile</LinkButton>}
                {role && role !== 'CANDIDATE' && <p className="text-muted">This account cannot apply for jobs.</p>}
              </div>
            </Card>
          </div>
        )}
      </Loaded>
    </Frame>
  );
}