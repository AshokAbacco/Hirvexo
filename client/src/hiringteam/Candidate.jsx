import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { api, getSession } from '../api.js';
import { date, dateTime, OFFER_STATUS, STAGES } from '../format.js';
import { Avatar, Back, Badge, Button, Card, Confirm, Field, LinkButton, Loaded, Ring, Skills, Stars, Tabs, useAction, useApi, useForm } from '../ui.jsx';
import Comments from './Comments.jsx';
import { Answer } from './Screening.jsx';

function Locked({ interview }) {
  const onPanel = interview.panel.some((p) => p.id === getSession().user.id);
  return <Card><p className="flex items-center gap-3 text-lg"><LockKeyhole className="shrink-0 text-magenta" />Scores stay hidden until {onPanel ? 'you send your own scorecard' : 'the whole panel has sent theirs'}. {interview.submitted} of {interview.panel.length} are in.</p></Card>;
}

const verdict = (percent) => (percent >= 85 ? 'Excellent' : percent >= 70 ? 'Strong' : percent >= 55 ? 'Mixed' : 'Weak');

function Scorecard({ data }) {
  if (data.scoresHidden) return <Locked interview={data.interview} />;
  if (data.overall === null) return <Card><p className="text-muted">Scores appear here after the interview.</p></Card>;
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_310px]">
      <Card title="Evaluation criteria">
        {data.comparison.map((c) => <div key={c.name} className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line py-4"><strong className="w-44 text-lg">{c.name}</strong><span className="min-w-40 flex-1 text-muted">{c.description}</span>{c.average !== null && <Stars value={c.average} />}</div>)}
      </Card>
      <Card title="Overall score" className="text-center"><Ring percent={data.overall} /><p className="mt-3 text-2xl font-extrabold text-magenta-dark">{verdict(data.overall)}</p></Card>
    </div>
  );
}

function VideoIntro({ id, video }) {
  const [url, setUrl] = useState(null);
  const [run, busy] = useAction();
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  const load = () => run(() => api.get(`/hiringteam/applications/${id}/video`, { responseType: 'blob' }), null, (blob) => setUrl(URL.createObjectURL(blob)));
  return (
    <Card title="Video introduction">
      {url ? <video src={url} controls className="w-full max-w-xl rounded-xl" /> : <Button kind="secondary" disabled={busy} onClick={load}>Load video</Button>}
      <p className="mt-4 font-bold">Transcript</p>
      <p className="whitespace-pre-wrap">{video.transcript || 'The candidate did not add a transcript.'}</p>
    </Card>
  );
}

const Quotes = ({ ratings }) => (
  <div className="grid gap-4 md:grid-cols-2">
    {ratings.map((r) => <div key={r.interviewer} className="rounded-xl bg-[#FDEBF8] p-4"><p className="mb-1 flex justify-between gap-3 font-bold"><span>{r.interviewer}</span><span>{r.score} of 4</span></p><p>{r.evidence}</p></div>)}
  </div>
);

function Evidence({ data }) {
  const scored = data.comparison.filter((c) => c.ratings.length);
  if (!data.submission?.submittedAt && !data.video && !data.scoresHidden && !scored.length) return <Card><p className="text-muted">There is no evidence yet.</p></Card>;
  return (
    <div className="grid gap-5">
      {data.submission?.submittedAt && <Card title={data.job.challenge?.title ?? 'Challenge'}><Answer submission={data.submission} challenge={data.job.challenge} /></Card>}
      {data.video && <VideoIntro id={data.id} video={data.video} />}
      {data.scoresHidden && <Locked interview={data.interview} />}
      {scored.map((c) => <Card key={c.name} title={c.name}><Quotes ratings={c.ratings} /></Card>)}
    </div>
  );
}

function Decision({ data, reload }) {
  const [form, bind] = useForm({ reason: '', feedback: '' });
  const [run, busy] = useAction();
  const decide = (decision) => run(() => api.post(`/hiringteam/applications/${data.id}/decision`, { decision, ...form }), decision === 'GO' ? 'Decision saved. The recruiter can write the offer.' : 'Decision saved and the candidate was told.', reload);
  return (
    <section className="on-dark rounded-2xl bg-plum p-6 text-white sm:p-7">
      <h2 className="mb-4 text-xl">Log the decision</h2>
      <div className="grid gap-4">
        <Field label="Reason, based on evidence" as="textarea" rows={3} {...bind('reason')} />
        <Field label="Message to the candidate (for a No-go)" as="textarea" rows={3} {...bind('feedback')} />
        <div className="grid grid-cols-2 gap-3">
          <Button kind="pink" disabled={busy || !form.reason.trim()} onClick={() => decide('GO')}>Go</Button>
          <Button kind="dark" disabled={busy || !form.reason.trim() || !form.feedback.trim()} onClick={() => decide('NO_GO')}>No-go</Button>
        </div>
      </div>
    </section>
  );
}

function Compare({ data, reload }) {
  if (data.scoresHidden) return <Locked interview={data.interview} />;
  const panel = data.comparison[0]?.ratings.map((r) => r.interviewer) ?? [];
  if (!panel.length) return <Card><p className="text-muted">There are no scorecards to compare yet.</p></Card>;
  const gaps = data.comparison.filter((c) => c.discuss);
  const waiting = data.stage === 'CALIBRATION';
  const canDecide = waiting && getSession().user.position === 'HIRING_MANAGER';
  const cell = 'border-t border-line py-4 pr-4';
  return (
    <div className="grid gap-5">
      <Card title="Scores side by side">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left">
            <thead><tr className="text-muted">{['Competency', ...panel, 'Difference'].map((name, i) => <th key={name} scope="col" className={`py-3 pr-4 font-semibold ${i ? '' : 'pl-3'}`}>{name}</th>)}</tr></thead>
            <tbody>
              {data.comparison.map((c) => (
                <tr key={c.name} className={c.discuss ? 'bg-petal' : ''}>
                  <th scope="row" className={`${cell} pl-3`}>{c.name}</th>
                  {c.ratings.map((r) => <td key={r.interviewer} className={`${cell} text-xl font-bold`}>{r.score}</td>)}
                  <td className={`${cell} ${c.discuss ? 'font-bold' : ''}`}>{c.discuss ? `Discuss, ${c.gap} points apart` : 'Close'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className={`grid items-start gap-5 ${canDecide ? 'xl:grid-cols-[2fr_1fr]' : ''}`}>
        <Card title={gaps.length ? 'Evidence to discuss' : 'The panel agrees'}>
          {gaps.length ? gaps.map((c) => <div key={c.name} className="mb-4"><h3 className="mb-2 text-lg">{c.name}</h3><Quotes ratings={c.ratings} /></div>) : <p className="text-muted">No competency is 2 or more points apart.</p>}
          {data.decision && <div className="mt-4 border-t border-line pt-4"><Badge tone={data.decision === 'GO' ? 'good' : 'pink'}>{data.decision === 'GO' ? 'Go' : 'No-go'}, {date(data.decidedAt)}</Badge><p className="mt-2">{data.decisionReason}</p></div>}
          {waiting && !canDecide && <p className="mt-4 border-t border-line pt-4 text-muted">The hiring manager makes the decision.</p>}
        </Card>
        {canDecide && <Decision data={data} reload={reload} />}
      </div>
    </div>
  );
}

const History = ({ data }) => (
  <Card title="Stages">
    <ol>{data.events.map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-3 border-t border-line py-3"><strong>{STAGES[e.stage]}</strong><span className="text-muted">{dateTime(e.createdAt)}</span></li>)}</ol>
    {data.feedback && <p className="border-t border-line pt-4"><strong>Feedback sent:</strong> {data.feedback}</p>}
  </Card>
);

const TABS = [['scorecard', 'Scorecard'], ['evidence', 'Evidence'], ['notes', 'Notes'], ['calibration', 'Calibration'], ['history', 'History']];

export default function Candidate() {
  const { id } = useParams();
  const state = useApi(`/hiringteam/applications/${id}`);
  const [params, setParams] = useSearchParams();
  const [rejecting, setRejecting] = useState(false);
  const [run, busy] = useAction();
  const canManage = getSession().user.position !== 'INTERVIEWER';
  const tab = params.get('tab') ?? 'scorecard';
  const reject = (feedback) => run(() => api.post(`/hiringteam/applications/${id}/reject`, { feedback }), 'The candidate was told.', () => {
    setRejecting(false);
    return state.reload();
  });
  return (
    <>
      <Back to={canManage ? '/hiringteam/pipeline' : '/hiringteam/interviews'}>Back to candidates</Back>
      <Loaded state={state}>
        {(data) => {
          const { candidate, stage } = data;
          return (
            <>
              <div className="mb-6 flex flex-wrap items-center gap-5">
                <Avatar name={candidate.name} large />
                <div className="min-w-60 flex-1">
                  <h1 className="text-3xl sm:text-4xl">{candidate.name}</h1>
                  <p className="text-lg text-muted">{data.job.title}, applied {date(data.createdAt)}</p>
                  {!candidate.blind && canManage && <p className="flex flex-wrap gap-x-4 text-muted"><a className="underline" href={`mailto:${candidate.email}`}>{candidate.email}</a><span>{candidate.phone}</span>{candidate.portfolioUrl && <a className="underline" href={candidate.portfolioUrl} target="_blank" rel="noreferrer">Portfolio</a>}</p>}
                  <div className="mt-2"><Skills list={candidate.skills} /></div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone={stage === 'HIRED' ? 'good' : 'pink'}>{STAGES[stage]}</Badge>
                  {stage === 'INTERVIEW' && data.interview && <LinkButton to={`/hiringteam/interviews/${data.interview.id}`}>Interview</LinkButton>}
                  {canManage && stage === 'SCREENING' && <LinkButton to={`/hiringteam/screening/${id}`}>Screen</LinkButton>}
                  {canManage && ['OFFER', 'HIRED'].includes(stage) && <LinkButton to={`/hiringteam/offers/${id}`}>{data.offer ? `Offer: ${OFFER_STATUS[data.offer.status].toLowerCase()}` : 'Write the offer'}</LinkButton>}
                  {canManage && <LinkButton kind="secondary" to={`/hiringteam/messages?id=${id}`}>Message</LinkButton>}
                  {canManage && ['SOURCING', 'INTERVIEW', 'OFFER'].includes(stage) && <Button kind="danger" onClick={() => setRejecting(true)}>Decline</Button>}
                </div>
              </div>
              <Tabs tabs={TABS} value={tab} onChange={(next) => setParams({ tab: next }, { replace: true })} />
              {tab === 'scorecard' && <Scorecard data={data} />}
              {tab === 'evidence' && <Evidence data={data} />}
              {tab === 'notes' && <Card><Comments jobId={data.job.id} applicationId={id} comments={data.comments} reload={state.reload} /></Card>}
              {tab === 'calibration' && <Compare data={data} reload={state.reload} />}
              {tab === 'history' && <History data={data} />}
              {rejecting && <Confirm title={`Decline ${candidate.name}`} text="They will see your message, so be kind and specific." field="Feedback for the candidate" button="Send and decline" busy={busy} onClose={() => setRejecting(false)} onConfirm={reject} />}
            </>
          );
        }}
      </Loaded>
    </>
  );
}
