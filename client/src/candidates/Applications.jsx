import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, Check, Clock, Gift, Link2, Mail, PartyPopper, Star } from 'lucide-react';
import { api } from '../api.js';
import { date, dateTime, POSITIONS, STAGES } from '../format.js';
import { Avatar, Badge, Button, Card, Confirm, Empty, LinkButton, Loaded, PageHeader, useAction, useApi } from '../ui.jsx';
import Tracker from './Tracker.jsx';

const CLOSED = ['HIRED', 'REJECTED', 'WITHDRAWN'];

/** What the candidate should do now: [icon, title, text, button label, link] */
function nextStep({ id, stage, job, submission, interview, offer, feedback, slaDueAt }) {
  const message = ['Send a message', `/candidates/messages?id=${id}`];
  if (stage === 'SCREENING' && job.challenge && !submission?.submittedAt) return [Clock, submission ? 'Finish your challenge' : 'Start your skill challenge', `${job.challenge.title}. You have ${job.challenge.minutes} minutes once you start.`, submission ? 'Continue' : 'Open challenge', `/candidates/challenges/${id}`];
  if (stage === 'SCREENING') return [Clock, 'We are reviewing your skills', slaDueAt ? `You will hear from us by ${date(slaDueAt)}.` : 'The team will reply soon.', ...message];
  if (stage === 'INTERVIEW' && interview?.status === 'INVITED') return [CalendarDays, 'Pick an interview time', 'Choose the time that suits you best.', 'See free times', '/candidates/interviews'];
  if (stage === 'INTERVIEW' && interview?.status === 'SCHEDULED' && new Date(interview.startsAt) > new Date()) return [CalendarDays, 'Your interview', dateTime(interview.startsAt), 'View details', '/candidates/interviews'];
  if (stage === 'INTERVIEW') return [Clock, 'Interview finished', 'The interviewers are writing their notes.', ...message];
  if (stage === 'CALIBRATION') return [Clock, 'The team is deciding', 'They are comparing notes from your interviews.', ...message];
  if (stage === 'OFFER' && offer) return [Gift, 'You have an offer', 'See every part of it, reply or sign.', 'Open offer', '/candidates/offers'];
  if (stage === 'OFFER') return [Gift, 'Your offer is on its way', 'We are preparing the details.', ...message];
  if (stage === 'HIRED') return [PartyPopper, 'Welcome to the team', 'Your signed offer is saved.', 'See your offer', '/candidates/offers'];
  return [Mail, STAGES[stage], feedback || 'This application is closed.', 'Find more jobs', '/candidates/jobs'];
}

export const Preparation = () => (
  <Card className="relative overflow-hidden sm:!pr-64">
    <h2 className="mb-5 text-2xl">Interview preparation</h2>
    <ul className="grid gap-4 text-lg">
      {['Read the job page again', 'Pick two projects you can explain well', 'Check your camera and sound'].map((text) => <li key={text} className="flex items-center gap-4"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-magenta text-white"><Check className="size-5" strokeWidth={3} /></span>{text}</li>)}
    </ul>
    <svg viewBox="0 0 300 282" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-y-0 right-0 hidden h-full w-60 sm:block">
      <circle cx="190" cy="141" r="180" fill="#F9B4E4" />
      <path d="M52 226h200l22 20H30z" fill="#4A0A5C" /><rect x="72" y="104" width="160" height="122" rx="8" fill="#5F1475" />
      <rect x="82" y="50" width="122" height="166" rx="12" fill="#DB0683" /><rect x="93" y="66" width="100" height="140" rx="6" fill="#FFF6FD" /><rect x="118" y="40" width="50" height="22" rx="7" fill="#4A0A5C" />
      <path d="M103 91l5 5 8-9M103 121l5 5 8-9M103 151l5 5 8-9" stroke="#DB0683" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M128 92h50M128 122h42M128 152h50" stroke="#C9A5DC" strokeWidth="6" strokeLinecap="round" />
      <circle cx="212" cy="190" r="25" fill="#1FA557" /><path d="M201 191l8 8 15-17" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </Card>
);

function Rating({ application, reload }) {
  const [run, busy] = useAction();
  const rate = (rating) => run(() => api.post(`/candidates/applications/${application.id}/rating`, { rating }), 'Thank you for telling us.', reload);
  return (
    <Card title={application.rating ? 'Thank you for your rating' : 'How was the process for you?'}>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" disabled={busy || Boolean(application.rating)} aria-label={`${n} out of 5`} onClick={() => rate(n)} className="!opacity-100"><Star className={`size-10 stroke-none ${n <= (application.rating ?? 0) ? 'fill-gold' : 'fill-[#E6CDEB] hover:fill-gold'}`} /></button>)}
      </div>
    </Card>
  );
}

const NextStep = ({ application, closed }) => {
  const [Icon, title, text, button, link] = nextStep(application);
  return (
    <Card className="flex flex-col items-start">
      <div className="mb-4 flex items-center gap-4"><span className="grid size-13 shrink-0 place-items-center rounded-full bg-petal text-magenta-dark"><Icon /></span><h2 className="text-xl">{closed ? 'Result' : 'Next step'}</h2></div>
      <p className="text-2xl leading-tight font-extrabold tracking-tight">{title}</p>
      <p className="mt-1.5 mb-5 text-lg whitespace-pre-wrap text-muted">{text}</p>
      <LinkButton to={link} className="mt-auto">{button} <ArrowRight className="size-5" /></LinkButton>
    </Card>
  );
};

function Journey({ application: a, reload }) {
  const [run, busy] = useAction();
  const [leaving, setLeaving] = useState(false);
  const closed = CLOSED.includes(a.stage);
  const answer = (accept) => run(() => api.post(`/candidates/applications/${a.id}/invitation`, { accept }), accept ? 'You are in. Good luck!' : 'Invitation declined.', reload);
  const copyLink = () => run(() => navigator.clipboard.writeText(`${window.location.origin}/status/${a.statusToken}`), 'Status link copied. It works without logging in.');
  const withdraw = () => run(() => api.post(`/candidates/applications/${a.id}/withdraw`), 'Your application was withdrawn.', () => {
    setLeaving(false);
    return reload();
  });
  return (
    <div className="grid gap-5">
      <Card className="sm:!p-9">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h1 className="text-3xl sm:text-4xl">Your application journey</h1><p className="mt-1 text-xl text-muted">{a.job.title}</p></div>
          {closed ? <Badge tone={a.stage === 'HIRED' ? 'good' : 'pink'}>{STAGES[a.stage]}</Badge> : <Badge tone="good"><span className="size-2.5 rounded-full bg-good" />{STAGES[a.stage]}</Badge>}
        </div>
        <Tracker steps={a.steps} closed={closed} />
      </Card>
      <div className="grid gap-5 xl:grid-cols-[5fr_7fr]">
        {a.stage === 'SOURCING' ? (
          <Card title="You are invited">
            <p className="mb-5">The team thinks you would be a good match for {a.job.title}. Would you like to apply?</p>
            <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => answer(true)}>Yes, apply</Button><Button kind="secondary" disabled={busy} onClick={() => answer(false)}>No, thank you</Button></div>
          </Card>
        ) : <NextStep application={a} closed={closed} />}
        {closed && a.stage !== 'WITHDRAWN' ? <Rating application={a} reload={reload} /> : <Preparation />}
      </div>
      {a.interview && !closed && (
        <Card title="Who you will meet">
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{a.interview.panel.map((p) => <li key={p.name} className="flex items-center gap-4 rounded-xl bg-[#FDEBF8] p-4"><Avatar name={p.name} /><span><strong className="block text-lg">{p.name}</strong><span className="text-muted">{POSITIONS[p.position]}, {p.department}</span></span></li>)}</ul>
        </Card>
      )}
      <div className="flex flex-wrap gap-3">
        <Button kind="secondary" onClick={copyLink}><Link2 className="size-5" />Copy status link</Button>
        {!closed && <Button kind="danger" onClick={() => setLeaving(true)}>Withdraw application</Button>}
      </div>
      {leaving && <Confirm title="Withdraw your application?" text="This cancels any interview and closes any offer for this job. You cannot apply for it again." button="Withdraw" busy={busy} onClose={() => setLeaving(false)} onConfirm={withdraw} />}
    </div>
  );
}

export default function Applications() {
  const state = useApi('/candidates/applications');
  const [params, setParams] = useSearchParams();
  return (
    <Loaded state={state}>
      {(applications) => {
        if (!applications.length) return <><PageHeader title="My applications" /><Empty><p className="mb-5 text-lg">You have not applied for a job yet.</p><LinkButton to="/candidates/jobs">Find a job</LinkButton></Empty></>;
        const active = applications.find((a) => a.id === params.get('id')) ?? applications.find((a) => a.stage === 'INTERVIEW') ?? applications[0];
        return (
          <>
            {applications.length > 1 && (
              <nav aria-label="Your applications" className="mb-5 flex gap-3 overflow-x-auto p-1">
                {applications.map((a) => <button key={a.id} type="button" aria-current={a.id === active.id} onClick={() => setParams({ id: a.id })} className={`shrink-0 rounded-xl px-5 py-3 text-left ${a.id === active.id ? 'bg-magenta text-white' : 'bg-card shadow-card hover:bg-petal'}`}><strong className="block">{a.job.title}</strong><span className="text-sm">{STAGES[a.stage]}</span></button>)}
              </nav>
            )}
            <Journey key={active.id} application={active} reload={state.reload} />
          </>
        );
      }}
    </Loaded>
  );
}
