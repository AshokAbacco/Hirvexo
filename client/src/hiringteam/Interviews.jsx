import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LockKeyhole, Video } from 'lucide-react';
import { api, getSession } from '../api.js';
import { dateTime, POSITIONS, words } from '../format.js';
import { Avatar, Back, Badge, Button, Card, Field, LinkButton, Loaded, PageHeader, ScoreInput, Skills, Table, Toggle, useAction, useApi } from '../ui.jsx';

const statusText = (i) => (i.status === 'INVITED' ? 'Choosing a time' : i.scorecardOpen ? `${i.submittedBy.length} of ${i.panel.length} scorecards in` : words(i.status));

export function Interviews() {
  const state = useApi('/hiringteam/interviews');
  const me = getSession().user;
  const toScore = (i) => i.scorecardOpen && i.onPanel && !i.submittedBy.includes(me.id);
  return (
    <>
      <PageHeader title="Interviews" note="Candidates pick from times when the whole panel is free" />
      <Loaded state={state}>
        {({ interviews, load }) => (
          <div className="grid gap-5">
            <Card title="All interviews">
              {interviews.length ? <Table rows={interviews} columns={[
                ['Candidate', (i) => <Link to={`/hiringteam/interviews/${i.id}`} className="flex items-center gap-3 hover:text-magenta-dark"><Avatar name={i.candidate.name} /><span><strong className="block">{i.candidate.name}</strong><span className="text-sm text-muted">{i.job.title}</span></span></Link>],
                ['When', (i) => (i.startsAt ? <span className="whitespace-nowrap">{dateTime(i.startsAt)}</span> : 'Not booked yet')],
                ['Panel', (i) => i.panel.map((p) => p.name).join(', ')],
                ['Status', (i) => <Badge tone={i.scorecardOpen ? 'urgent' : i.status === 'COMPLETED' ? 'good' : 'pink'}>{statusText(i)}</Badge>],
                ['', (i) => <LinkButton kind={toScore(i) ? 'primary' : 'secondary'} to={`/hiringteam/interviews/${i.id}`}>{toScore(i) ? 'Score' : 'Open'}</LinkButton>]
              ]} /> : <p className="text-muted">No interviews yet. They start when a candidate passes screening.</p>}
            </Card>
            {me.position !== 'INTERVIEWER' && load.length > 0 && (
              <Card title="Interview load, next 7 days">
                <ul className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
                  {load.map((p) => (
                    <li key={p.name}>
                      <div className="mb-1.5 flex justify-between"><strong>{p.name}</strong><span className="text-muted">{p.booked} of {p.cap}</span></div>
                      <div className="h-3 overflow-hidden rounded-full bg-blush"><div className="h-full rounded-full bg-magenta" style={{ width: `${Math.min(100, (p.booked / p.cap) * 100)}%` }} /></div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}

function ScorecardForm({ interview, reload }) {
  const [ratings, setRatings] = useState(interview.job.competencies.map((c) => ({ name: c.name, score: null, evidence: '' })));
  const [run, busy] = useAction();
  const edit = (i, change) => setRatings(ratings.map((r, index) => (index === i ? { ...r, ...change } : r)));
  const submit = (e) => {
    e.preventDefault();
    run(() => api.post(`/hiringteam/interviews/${interview.id}/scorecard`, { ratings }), 'Your scorecard was sent.', reload);
  };
  return (
    <form onSubmit={submit} className="grid gap-6">
      {interview.job.competencies.map((c, i) => (
        <div key={c.name} className="grid gap-4 border-t border-line pt-5 first:border-0 first:pt-0 md:grid-cols-[1fr_1.4fr]">
          <div><ScoreInput name={c.name} value={ratings[i].score} onChange={(score) => edit(i, { score })} /><p className="mt-1 text-sm text-muted">{c.description}</p></div>
          <Field label="Evidence" as="textarea" rows={4} required minLength={10} maxLength={2000} placeholder="What did they say or do?" value={ratings[i].evidence} onChange={(e) => edit(i, { evidence: e.target.value })} />
        </div>
      ))}
      <p className="text-muted">You cannot change your scorecard after sending it.</p>
      <Button type="submit" disabled={busy || ratings.some((r) => !r.score)}>Send scorecard</Button>
    </form>
  );
}

function YourScorecard({ interview, reload }) {
  if (interview.mine) return <ul>{interview.mine.ratings.map((r) => <li key={r.name} className="border-t border-line py-3"><div className="flex justify-between gap-3"><strong>{r.name}</strong><strong>{r.score} of 4</strong></div><p className="text-muted">{r.evidence}</p></li>)}</ul>;
  if (!interview.onPanel) return <p className="text-muted">You are not on this panel. {interview.submittedBy.length} of {interview.panel.length} scorecards are in.</p>;
  if (interview.scorecardOpen) return <ScorecardForm interview={interview} reload={reload} />;
  return <p className="flex items-center gap-3 text-muted"><LockKeyhole className="shrink-0" />The scorecard opens when the interview starts.</p>;
}

function Peers({ peers }) {
  return (
    <section className="rounded-2xl bg-plum p-6 text-white">
      <h2 className="mb-3 text-xl">Other interviewers</h2>
      {!peers && <p className="flex gap-3"><LockKeyhole className="shrink-0 text-pink" />Their scores appear after you send yours, so nobody sways anybody else.</p>}
      {peers?.length === 0 && <p>Nobody else has sent a scorecard yet.</p>}
      {peers?.map((p) => <p key={p.name} className="flex justify-between gap-3 border-t border-white/20 py-3"><span>{p.name}</span><strong className="text-pink">{p.ratings.map((r) => r.score).join(', ')}</strong></p>)}
    </section>
  );
}

function Manage({ interview, reload }) {
  const [link, setLink] = useState(interview.meetingLink);
  const [panelIds, setPanelIds] = useState(interview.panel.map((p) => p.id));
  const [run, busy] = useAction();
  const url = `/hiringteam/interviews/${interview.id}`;
  const save = (e) => {
    e.preventDefault();
    run(() => api.put(url, { meetingLink: link, ...(interview.status === 'INVITED' && { panelIds }) }), 'Interview saved.', reload);
  };
  const complete = () => run(() => api.post(`${url}/complete`), 'Marked as done. The panel can send scorecards now.', reload);
  return (
    <Card title="Manage">
      <form className="grid gap-4" onSubmit={save}>
        <Field label="Meeting link" type="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
        {interview.status === 'INVITED' && (
          <fieldset className="grid gap-2"><legend className="mb-2 font-semibold">Panel</legend>{interview.job.panel.map((p) => <Toggle key={p.id} label={p.name} checked={panelIds.includes(p.id)} onChange={(on) => setPanelIds(on ? [...panelIds, p.id] : panelIds.filter((x) => x !== p.id))} />)}</fieldset>
        )}
        <Button type="submit" kind="secondary" disabled={busy}>Save</Button>
        {interview.status === 'SCHEDULED' && <Button disabled={busy} onClick={complete}>Mark interview as done</Button>}
      </form>
    </Card>
  );
}

export function InterviewPage() {
  const { id } = useParams();
  const state = useApi(`/hiringteam/interviews/${id}`);
  const canManage = getSession().user.position !== 'INTERVIEWER';
  return (
    <>
      <Back to="/hiringteam/interviews">All interviews</Back>
      <Loaded state={state}>
        {(interview) => (
          <>
            <PageHeader title={interview.candidate.name} note={`${interview.job.title}, ${interview.startsAt ? dateTime(interview.startsAt) : 'time not chosen yet'}`}>
              {interview.meetingLink && interview.status === 'SCHEDULED' && <a href={interview.meetingLink} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-magenta px-5 font-bold text-white hover:bg-magenta-dark"><Video className="size-5" />Join</a>}
              <LinkButton kind="secondary" to={`/hiringteam/candidates/${interview.applicationId}`}>Candidate page</LinkButton>
            </PageHeader>
            <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
              <Card title="Your scorecard"><YourScorecard interview={interview} reload={state.reload} /></Card>
              <div className="grid gap-5">
                <Card title="Candidate"><p className="mb-3">{interview.candidate.headline}</p><Skills list={interview.candidate.skills} /></Card>
                <Card title="Panel">
                  <ul className="grid gap-3">
                    {interview.panel.map((p) => (
                      <li key={p.id} className="flex items-center gap-3"><Avatar name={p.name} /><span className="flex-1"><strong className="block">{p.name}</strong><span className="text-muted">{POSITIONS[p.position]}</span></span><Badge tone={interview.submittedBy.includes(p.id) ? 'good' : 'soft'}>{interview.submittedBy.includes(p.id) ? 'Sent' : 'Waiting'}</Badge></li>
                    ))}
                  </ul>
                </Card>
                {canManage && interview.status !== 'COMPLETED' && interview.stage === 'INTERVIEW' && <Manage interview={interview} reload={state.reload} />}
                {interview.onPanel && <Peers peers={interview.peers} />}
              </div>
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}
