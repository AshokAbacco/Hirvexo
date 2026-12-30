import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, Video } from 'lucide-react';
import { api } from '../api.js';
import { date, words } from '../format.js';
import { Back, Badge, Button, Card, Confirm, Empty, Field, LinkButton, Loaded, PageHeader, useAction, useApi } from '../ui.jsx';
import VideoRecorder from './VideoRecorder.jsx';

const status = (a) => (a.submission?.submittedAt ? ['Sent', 'good'] : a.stage !== 'SCREENING' ? ['Closed', 'soft'] : a.submission ? ['In progress', 'urgent'] : ['Not started', 'pink']);

export function Challenges() {
  const state = useApi('/candidates/applications');
  return (
    <>
      <PageHeader title="Challenges" note="Short work samples that let your skills speak first" />
      <Loaded state={state}>
        {(applications) => {
          const withTasks = applications.filter((a) => a.stage !== 'SOURCING' && (a.job.challenge || a.job.videoPrompt));
          if (!withTasks.length) return <Empty>None of your applications has a challenge.</Empty>;
          return (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {withTasks.map((a) => {
                const [label, tone] = status(a);
                return (
                  <Card key={a.id} className="flex flex-col items-start">
                    {a.job.challenge && <Badge tone={tone}>{label}</Badge>}
                    <h2 className="mt-3 text-xl">{a.job.challenge?.title ?? 'Video introduction'}</h2>
                    <p className="text-muted">{a.job.title}</p>
                    {a.job.challenge && <p className="mt-3 flex items-center gap-2"><Clock className="size-5 text-magenta" />{a.job.challenge.minutes} minutes, {words(a.job.challenge.type).toLowerCase()}</p>}
                    {a.job.videoPrompt && <p className="mt-2 flex items-center gap-2"><Video className="size-5 text-magenta" />Optional video: {a.video ? 'saved' : 'not recorded'}</p>}
                    <LinkButton to={`/candidates/challenges/${a.id}`} kind={tone === 'pink' || tone === 'urgent' ? 'primary' : 'secondary'} className="mt-5">Open</LinkButton>
                  </Card>
                );
              })}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

/** Saves the answer while the candidate types, and sends it when time runs out. */
function Editor({ id, data, reload }) {
  const url = `/candidates/applications/${id}/challenge`;
  const [answer, setAnswer] = useState(data.submission.answer);
  const [note, setNote] = useState(data.submission.note);
  const timeLeft = () => Math.max(0, new Date(data.endsAt) - Date.now());
  const [left, setLeft] = useState(timeLeft);
  const [saved, setSaved] = useState('Your answer saves by itself');
  const [confirming, setConfirming] = useState(false);
  const [run, busy] = useAction();
  const sending = useRef(false);
  const changed = useRef(false);
  const isCode = data.challenge.type === 'CODE';

  const submit = async () => {
    if (sending.current) return;
    sending.current = true;
    sending.current = await run(() => api.post(`${url}/submit`, { answer: answer.trim() ? answer : '(No answer)', note }), 'Your answer was sent.', reload);
  };
  const edit = (set) => (e) => {
    changed.current = true;
    set(e.target.value);
  };
  useEffect(() => {
    if (!changed.current) return;
    setSaved('Saving');
    const timer = setTimeout(() => !sending.current && api.put(url, { answer, note }).then(() => setSaved('Saved'), () => setSaved('Not saved. Check your connection.')), 800);
    return () => clearTimeout(timer);
  }, [answer, note]);
  useEffect(() => {
    const timer = setInterval(() => setLeft(timeLeft()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (left === 0) submit();
  }, [left === 0]);
  // Tab adds spaces in the code box. Escape, then Tab, moves on.
  const leaving = useRef(false);
  const handleTab = (e) => {
    if (e.key === 'Tab' && !e.shiftKey && !leaving.current) {
      e.preventDefault();
      e.currentTarget.setRangeText('  ', e.currentTarget.selectionStart, e.currentTarget.selectionEnd, 'end');
      edit(setAnswer)(e);
    }
    leaving.current = e.key === 'Escape';
  };
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <p role="timer" className={`flex items-center gap-2 text-2xl font-extrabold ${left < 300000 ? 'text-magenta-dark' : ''}`}><Clock />{clock(left)} left</p>
        <p role="status" className="text-muted">{saved}</p>
      </div>
      <p className="text-lg whitespace-pre-wrap">{data.challenge.prompt}</p>
      <label>
        <span className="mb-1.5 block font-semibold">Your answer</span>
        <textarea rows={16} maxLength={20000} spellCheck={!isCode} value={answer} onChange={edit(setAnswer)} onKeyDown={isCode ? handleTab : undefined} className={`w-full rounded-xl p-5 leading-relaxed ${isCode ? 'bg-plum font-mono text-sm text-[#F9E9FA]' : 'border border-[#A98BC0] bg-white'}`} />
        {isCode && <span className="text-sm text-muted">Tab adds spaces. Press Escape, then Tab, to leave the box.</span>}
      </label>
      <Field label="A note for the reviewer (optional)" as="textarea" rows={3} maxLength={2000} hint="What would you do with more time?" value={note} onChange={edit(setNote)} />
      <Button className="justify-self-start" disabled={busy || !answer.trim()} onClick={() => setConfirming(true)}>Send my answer</Button>
      {confirming && <Confirm title="Send your answer?" text="You cannot change it after sending." button="Send" busy={busy} onClose={() => setConfirming(false)} onConfirm={submit} />}
    </div>
  );
}

function Challenge({ id }) {
  const state = useApi(`/candidates/applications/${id}/challenge`);
  const [run, busy] = useAction();
  const start = () => run(() => api.post(`/candidates/applications/${id}/challenge/start`), null, state.reload);
  return (
    <Loaded state={state}>
      {(data) => {
        const { submission, challenge } = data;
        if (submission?.submittedAt) return (
          <Card>
            <p className="mb-4"><Badge tone="good">Sent {date(submission.submittedAt)}</Badge></p>
            <p className="mb-4 whitespace-pre-wrap text-muted">{challenge.prompt}</p>
            <pre className="overflow-x-auto rounded-xl bg-plum p-5 font-mono text-sm leading-relaxed whitespace-pre-wrap text-[#F9E9FA]">{submission.answer}</pre>
            {submission.note && <p className="mt-4 whitespace-pre-wrap">{submission.note}</p>}
          </Card>
        );
        if (data.stage !== 'SCREENING') return <Card><p className="text-muted">This challenge is closed.</p></Card>;
        if (submission) return <Card><Editor id={id} data={data} reload={state.reload} /></Card>;
        return (
          <Card>
            <div className="grid justify-items-start gap-4 text-lg">
              <p>You have <strong>{challenge.minutes} minutes</strong> once you start. The question appears when the timer begins.</p>
              <ul className="list-disc pl-6 text-muted"><li>Your answer saves by itself while you type.</li><li>It is sent when the time runs out, if this page is open.</li><li>Reviewers see your work without your name.</li></ul>
              <Button disabled={busy} onClick={start}>Start the timer</Button>
            </div>
          </Card>
        );
      }}
    </Loaded>
  );
}

export function ChallengePage() {
  const { id } = useParams();
  const applications = useApi('/candidates/applications');
  return (
    <>
      <Back to="/candidates/challenges">All challenges</Back>
      <Loaded state={applications}>
        {(rows) => {
          const application = rows.find((a) => a.id === id);
          if (!application) return <Empty>This challenge does not exist.</Empty>;
          const { job, stage } = application;
          return (
            <>
              <PageHeader title={job.challenge?.title ?? 'Video introduction'} note={job.title} />
              <div className="grid gap-5">
                {job.challenge && <Challenge id={id} />}
                {job.videoPrompt && !['HIRED', 'REJECTED', 'WITHDRAWN'].includes(stage) && <VideoRecorder application={application} reload={applications.reload} />}
              </div>
            </>
          );
        }}
      </Loaded>
    </>
  );
}
