import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { api, getSession } from '../api.js';
import { date, dateTime, money, OFFER_STATUS, POSITIONS, STAGES, words } from '../format.js';
import { Avatar, Back, Badge, Button, Card, Confirm, LinkButton, Loaded, PageHeader, useAction, useApi } from '../ui.jsx';
import Comments from './Comments.jsx';

const JobStatus = ({ status }) => <Badge tone={{ OPEN: 'good', PENDING: 'pink', CLOSED: 'soft' }[status]}>{status === 'PENDING' ? 'Waiting for approval' : words(status)}</Badge>;
const canManage = () => getSession().user.position !== 'INTERVIEWER';

export function Jobs() {
  const state = useApi('/hiringteam/jobs');
  return (
    <>
      <PageHeader title="Jobs" note="Open a job to see its hiring room">{canManage() && <LinkButton to="/hiringteam/jobs/new">New job</LinkButton>}</PageHeader>
      <Loaded state={state} empty="You have no jobs yet.">
        {(jobs) => (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {jobs.map((job) => (
              <Link key={job.id} to={`/hiringteam/jobs/${job.id}`} className="flex flex-col rounded-2xl bg-card p-6 shadow-card transition-shadow hover:shadow-lg">
                <div className="mb-3"><JobStatus status={job.status} /></div>
                <h2 className="text-2xl">{job.title}</h2>
                <p className="text-muted">{job.department}, {job.location}</p>
                <p className="mt-3 font-semibold">{money(job.salaryMin)} to {money(job.salaryMax)}</p>
                <p className="mt-auto flex justify-between gap-3 pt-5 text-muted"><span>{job._count.applications} active</span><span>{job.manager.name}</span></p>
              </Link>
            ))}
          </div>
        )}
      </Loaded>
    </>
  );
}

const Facts = ({ job }) => (
  <dl className="mt-5 grid gap-3">
    {[
      ['Salary range', `${money(job.salaryMin)} to ${money(job.salaryMax)}`],
      ['Openings', job.openings],
      ['Approved', job.approvedAt ? date(job.approvedAt) : 'Not yet'],
      ['Challenge', job.challenge ? `${job.challenge.title}, ${job.challenge.minutes} minutes` : 'None'],
      ['Video question', job.videoPrompt || 'None']
    ].map(([label, value]) => <div key={label} className="border-t border-line pt-3"><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold">{value}</dd></div>)}
  </dl>
);

export function JobPage() {
  const { id } = useParams();
  const state = useApi(`/hiringteam/jobs/${id}`);
  const [closing, setClosing] = useState(false);
  const [run, busy] = useAction();
  const me = getSession().user;
  const approve = () => run(() => api.post(`/hiringteam/jobs/${id}/approve`), 'Approved. The job is now open.', state.reload);
  const close = () => run(() => api.post(`/hiringteam/jobs/${id}/close`), 'Job closed.', () => {
    setClosing(false);
    return state.reload();
  });
  return (
    <>
      <Back to="/hiringteam/jobs">All jobs</Back>
      <Loaded state={state}>
        {(job) => {
          const team = [...new Map([job.recruiter, job.manager, ...job.panel].map((p) => [p.id, p])).values()];
          return (
            <>
              <PageHeader title={job.title} note={`${job.department}, ${job.location}`}>
                <JobStatus status={job.status} />
                {job.status === 'PENDING' && canManage() && <LinkButton kind="secondary" to={`/hiringteam/jobs/${id}/edit`}>Edit</LinkButton>}
                {job.status === 'PENDING' && me.position === 'HIRING_MANAGER' && <Button disabled={busy} onClick={approve}><CircleCheck className="size-5" />Approve budget and scorecard</Button>}
                {job.status === 'OPEN' && canManage() && <LinkButton kind="secondary" to={`/hiringteam/talent?jobId=${id}`}>Find past finalists</LinkButton>}
                {job.status === 'OPEN' && canManage() && <Button kind="secondary" onClick={() => setClosing(true)}>Close job</Button>}
              </PageHeader>
              <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
                <div className="grid min-w-0 gap-5">
                  <Card title="Applicants">
                    {job.applicants.length ? job.applicants.map((a) => (
                      <Link key={a.id} to={a.stage === 'SCREENING' && canManage() ? `/hiringteam/screening/${a.id}` : `/hiringteam/candidates/${a.id}`} className="flex flex-wrap items-center gap-4 border-t border-line py-3.5 hover:text-magenta-dark">
                        <Avatar name={a.candidate.name} />
                        <strong className="flex-1">{a.candidate.name}</strong>
                        <Badge>{a.stage === 'OFFER' && a.offerStatus && canManage() ? OFFER_STATUS[a.offerStatus] : STAGES[a.stage]}</Badge>
                      </Link>
                    )) : <p className="text-muted">Nobody has applied yet.</p>}
                  </Card>
                  <Card title="Hiring room"><Comments jobId={id} comments={job.comments} people={team.filter((p) => p.id !== me.id)} reload={state.reload} /></Card>
                </div>
                <div className="grid min-w-0 gap-5">
                  <Card title="About the job"><p className="whitespace-pre-wrap">{job.description}</p><Facts job={job} /></Card>
                  <Card title="Scorecard"><ul>{job.competencies.map((c) => <li key={c.name} className="border-t border-line py-3"><strong>{c.name}</strong><span className="block text-muted">{c.description}</span></li>)}</ul></Card>
                  <Card title="Team"><ul className="grid gap-3">{team.map((p) => <li key={p.id} className="flex items-center gap-3"><Avatar name={p.name} /><span><strong className="block">{p.name}</strong><span className="text-muted">{POSITIONS[p.position]}</span></span></li>)}</ul></Card>
                  <Card title="Activity"><ul>{job.activity.map((e) => <li key={e.id} className="border-t border-line py-3"><strong>{e.actorName}</strong>: {words(e.action).toLowerCase()}{e.subject && `, ${e.subject}`}<span className="block text-sm text-muted">{dateTime(e.createdAt)}</span></li>)}</ul></Card>
                </div>
              </div>
              {closing && <Confirm title="Close this job?" text="People can no longer apply. Candidates already in the process stay where they are." button="Close job" busy={busy} onClose={() => setClosing(false)} onConfirm={close} />}
            </>
          );
        }}
      </Loaded>
    </>
  );
}
