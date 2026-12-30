// The login-free status page behind a private link.
import { useParams } from 'react-router-dom';
import { date, dateTime, STAGES } from '../format.js';
import { Badge, Card, LinkButton, Loaded, useApi } from '../ui.jsx';
import Tracker from './Tracker.jsx';

export default function Status() {
  const { token } = useParams();
  const state = useApi(`/candidates/status/${token}`);
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <Loaded state={state}>
        {({ stage, job, steps, slaDueAt, interview }) => (
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl sm:text-4xl">Application status</h1><p className="mt-1 text-xl text-muted">{job.title}, {job.location}</p></div><Badge>{STAGES[stage]}</Badge></div>
            <Tracker steps={steps} closed={['HIRED', 'REJECTED', 'WITHDRAWN'].includes(stage)} />
            {slaDueAt && <p className="mt-8 text-lg">You will hear from us by <strong>{date(slaDueAt)}</strong>.</p>}
            {interview?.startsAt && stage === 'INTERVIEW' && <p className="mt-8 text-lg">Interview: <strong>{dateTime(interview.startsAt)}</strong> with {interview.panel.map((p) => p.name).join(' and ')}.</p>}
            <LinkButton to="/candidates" className="mt-8">Log in for details</LinkButton>
          </Card>
        )}
      </Loaded>
    </main>
  );
}
