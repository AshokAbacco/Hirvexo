import { useState } from 'react';
import { Video } from 'lucide-react';
import { api } from '../api.js';
import { dateTime, POSITIONS } from '../format.js';
import { Avatar, Badge, Button, Card, Empty, Loaded, PageHeader, useAction, useApi } from '../ui.jsx';
import { Preparation } from './Applications.jsx';

/** { 'Monday 4 January': [times] } in the candidate's own time zone. */
function groupByDay(slots) {
  const days = {};
  for (const slot of slots) (days[new Date(slot).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })] ??= []).push(slot);
  return Object.entries(days);
}

function SlotPicker({ id, onBooked }) {
  const state = useApi(`/candidates/applications/${id}/slots`);
  const [chosen, setChosen] = useState(null);
  const [run, busy] = useAction();
  const book = async () => {
    const ok = await run(() => api.post(`/candidates/applications/${id}/slots`, { startsAt: chosen }), 'Your interview is booked.', onBooked);
    if (!ok) state.reload();
  };
  return (
    <Loaded state={state} empty="There are no free times in the next two weeks. Please message the hiring team.">
      {(slots) => (
        <div className="border-t border-line pt-5">
          <p className="mb-4 text-muted">Times are shown in your time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}</p>
          <div className="grid max-h-96 gap-5 overflow-y-auto p-1">
            {groupByDay(slots).map(([day, times]) => (
              <fieldset key={day}>
                <legend className="mb-2 font-bold">{day}</legend>
                <div className="flex flex-wrap gap-2">{times.map((slot) => <button key={slot} type="button" aria-pressed={chosen === slot} onClick={() => setChosen(slot)} className={`min-h-11 rounded-lg border px-4 font-semibold ${chosen === slot ? 'border-magenta bg-magenta text-white' : 'border-[#A98BC0] bg-white hover:bg-petal'}`}>{new Date(slot).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</button>)}</div>
              </fieldset>
            ))}
          </div>
          <Button className="mt-5" disabled={busy || !chosen} onClick={book}>{chosen ? `Book ${dateTime(chosen)}` : 'Choose a time'}</Button>
        </div>
      )}
    </Loaded>
  );
}

function InterviewCard({ application, reload }) {
  const { interview, job, stage } = application;
  const [picking, setPicking] = useState(interview.status === 'INVITED');
  const upcoming = stage === 'INTERVIEW' && interview.status !== 'COMPLETED' && (!interview.startsAt || new Date(interview.startsAt) > new Date());
  const [label, tone] = !upcoming ? ['Finished', 'soft'] : interview.startsAt ? ['Booked', 'good'] : ['Pick a time', 'urgent'];
  return (
    <Card title={job.title} action={<Badge tone={tone}>{label}</Badge>}>
      {interview.startsAt && <p className="mb-1 text-2xl font-extrabold tracking-tight">{dateTime(interview.startsAt)}</p>}
      <p className="mb-5 text-muted">{interview.minutes} minutes, online</p>
      <ul className="mb-5 flex flex-wrap gap-5">{interview.panel.map((p) => <li key={p.name} className="flex items-center gap-3"><Avatar name={p.name} /><span><strong className="block">{p.name}</strong><span className="text-muted">{POSITIONS[p.position]}</span></span></li>)}</ul>
      {upcoming && interview.startsAt && (
        <div className="mb-5 flex flex-wrap items-center gap-3">
          {interview.meetingLink ? <a href={interview.meetingLink} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-magenta px-5 font-bold text-white hover:bg-magenta-dark"><Video className="size-5" />Join the call</a> : <p className="text-muted">The meeting link will appear here.</p>}
          <Button kind="secondary" onClick={() => setPicking(!picking)}>{picking ? 'Keep this time' : 'Pick another time'}</Button>
        </div>
      )}
      {upcoming && picking && <SlotPicker id={application.id} onBooked={() => { setPicking(false); return reload(); }} />}
    </Card>
  );
}

export default function Interviews() {
  const state = useApi('/candidates/applications');
  return (
    <>
      <PageHeader title="Interviews" note="Pick a time that suits you and see who you will meet" />
      <Loaded state={state}>
        {(applications) => {
          const rows = applications.filter((a) => a.interview).sort((a, b) => (b.stage === 'INTERVIEW') - (a.stage === 'INTERVIEW'));
          if (!rows.length) return <Empty>No interviews yet. You will get a message when it is time to pick one.</Empty>;
          return <div className="grid gap-5">{rows.map((a) => <InterviewCard key={a.id} application={a} reload={state.reload} />)}<Preparation /></div>;
        }}
      </Loaded>
    </>
  );
}
