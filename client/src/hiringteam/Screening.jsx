import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { date } from '../format.js';
import { Avatar, Back, Badge, Button, Card, Confirm, Empty, LinkButton, Loaded, PageHeader, ScoreInput, Skills, useAction, useApi } from '../ui.jsx';

export function Screening() {
  const state = useApi('/hiringteam/pipeline');
  return (
    <>
      <PageHeader title="Blind screening" note="Skills and work samples first. Names come later." />
      <Loaded state={state}>
        {({ applications }) => {
          const queue = applications.filter((a) => a.stage === 'SCREENING');
          if (!queue.length) return <Empty>No candidates are waiting for screening.</Empty>;
          return (
            <Card>
              {queue.map((a) => (
                <Link key={a.id} to={`/hiringteam/screening/${a.id}`} className="flex flex-wrap items-center gap-4 border-t border-line py-4 first:border-0 hover:text-magenta-dark">
                  <Avatar name={a.candidate.name} />
                  <span className="min-w-48 flex-1"><strong className="block text-lg">{a.candidate.name}</strong><span className="text-muted">{a.jobTitle}</span></span>
                  <Skills list={a.candidate.skills.slice(0, 3)} />
                  <Badge tone={a.note.urgent ? 'urgent' : 'pink'}>{a.note.text}</Badge>
                </Link>
              ))}
            </Card>
          );
        }}
      </Loaded>
    </>
  );
}

export const Answer = ({ submission, challenge }) => (
  <>
    {challenge && <><p className="font-bold">Question</p><p className="mb-4 whitespace-pre-wrap text-muted">{challenge.prompt}</p></>}
    <pre className="overflow-x-auto rounded-xl bg-plum p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap text-[#F9E9FA]">{submission.answer}</pre>
    {submission.note && <><p className="mt-4 font-bold">Candidate’s note</p><p className="whitespace-pre-wrap">{submission.note}</p></>}
  </>
);

const Hidden = () => (
  <div className="mt-6 border-t border-line pt-5">
    <h3 className="mb-3 text-lg">Hidden for now</h3>
    <dl className="grid grid-cols-[100px_1fr] items-center gap-3 text-muted">
      {[['Name', '80%'], ['Contact', '65%'], ['Gender', '40%'], ['Graduated', '35%'], ['Address', '95%']].map(([label, width]) => (
        <div key={label} className="contents"><dt>{label}</dt><dd><span className="sr-only">Hidden</span><span aria-hidden="true" className="block h-4 rounded bg-plum" style={{ width }} /></dd></div>
      ))}
    </dl>
    <p className="mt-4 text-sm text-muted">You see these after the candidate moves forward. Every reveal is logged.</p>
  </div>
);

function Review({ data }) {
  const [scores, setScores] = useState(Object.fromEntries(data.screeningRatings.map((r) => [r.name, r.score])));
  const [rejecting, setRejecting] = useState(false);
  const [run, busy] = useAction();
  const navigate = useNavigate();
  const { candidate, job, submission } = data;
  const ready = !job.challenge || submission?.submittedAt;
  const ratings = job.competencies.filter((c) => scores[c.name]).map((c) => ({ name: c.name, score: scores[c.name] }));
  const url = `/hiringteam/applications/${data.id}`;
  const advance = () => run(async () => {
    await api.put(`${url}/screening`, { ratings });
    return api.post(`${url}/advance`);
  }, 'Moved to interviews. The candidate can now pick a time.', () => navigate(`/hiringteam/candidates/${data.id}`));
  const reject = (feedback) => run(() => api.post(`${url}/reject`, { feedback }), 'The candidate was told, with your feedback.', () => navigate('/hiringteam/screening'));
  const waiting = !job.challenge ? 'Rate the skills summary.' : submission ? 'The candidate is working on the challenge now.' : 'The candidate has not started the challenge yet.';
  return (
    <>
      <PageHeader title={candidate.name} note={job.title}>{data.slaDueAt && <Badge tone={new Date(data.slaDueAt) - Date.now() < 86400000 ? 'urgent' : 'pink'}>Reply by {date(data.slaDueAt)}</Badge>}</PageHeader>
      <div className="grid items-start gap-5 lg:grid-cols-2 2xl:grid-cols-[1fr_1.7fr_1fr]">
        <Card title="Skills summary">
          <p className="text-lg font-bold">{candidate.headline}</p>
          <p className="mb-3 text-muted">{candidate.experienceYears} years of experience</p>
          <p className="mb-4 whitespace-pre-wrap">{candidate.summary}</p>
          <Skills list={candidate.skills} />
          {candidate.blind && <Hidden />}
        </Card>
        <Card title={job.challenge?.title ?? 'No challenge for this job'} className="lg:order-first lg:col-span-2 2xl:order-none 2xl:col-span-1">
          {submission?.submittedAt ? <Answer submission={submission} challenge={job.challenge} /> : <p className="text-muted">{waiting}</p>}
        </Card>
        <Card title="Your rating">
          <div className="grid gap-5">
            {job.competencies.map((c) => <ScoreInput key={c.name} name={c.name} value={scores[c.name]} disabled={!ready} onChange={(score) => setScores({ ...scores, [c.name]: score })} />)}
            <Button disabled={busy || !ready || ratings.length < job.competencies.length} onClick={advance}>Move to interviews</Button>
            <Button kind="secondary" disabled={busy} onClick={() => setRejecting(true)}>Decline with feedback</Button>
          </div>
        </Card>
      </div>
      {rejecting && <Confirm title="Decline this candidate" text="They will see your message, so be kind and specific." field="Feedback for the candidate" button="Send and decline" busy={busy} onClose={() => setRejecting(false)} onConfirm={reject} />}
    </>
  );
}

export function ScreeningReview() {
  const { id } = useParams();
  const state = useApi(`/hiringteam/applications/${id}`);
  return (
    <>
      <Back to="/hiringteam/screening">Back to screening</Back>
      <Loaded state={state}>
        {(data) => (data.stage === 'SCREENING' ? <Review data={data} /> : <Card className="grid justify-items-start gap-4"><p className="text-lg">{data.candidate.name} is not in screening now.</p><LinkButton to={`/hiringteam/candidates/${id}`}>Open the candidate page</LinkButton></Card>)}
      </Loaded>
    </>
  );
}
