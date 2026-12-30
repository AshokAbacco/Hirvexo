import { useState } from 'react';
import { Link } from 'react-router-dom';
import { STAGES } from '../format.js';
import { Badge, Loaded, PageHeader, Picker, SearchBox, useApi } from '../ui.jsx';

const COLUMNS = ['SOURCING', 'SCREENING', 'INTERVIEW', 'CALIBRATION', 'OFFER'];
/** Every card opens the page where the next step happens. */
const nextStep = (a) => ({ SCREENING: `/hiringteam/screening/${a.id}`, INTERVIEW: `/hiringteam/interviews/${a.interviewId}`, CALIBRATION: `/hiringteam/candidates/${a.id}?tab=calibration`, OFFER: `/hiringteam/offers/${a.id}` })[a.stage] ?? `/hiringteam/candidates/${a.id}`;

export default function Pipeline() {
  const [jobId, setJobId] = useState('');
  const [search, setSearch] = useState('');
  const state = useApi(`/hiringteam/pipeline?jobId=${jobId}`);
  const matches = (a) => [a.candidate.name, a.candidate.headline, a.jobTitle, a.transcript, ...a.candidate.skills].join(' ').toLowerCase().includes(search.trim().toLowerCase());
  return (
    <>
      <PageHeader title="Pipeline" note="Names stay hidden until a candidate passes blind screening">
        <SearchBox label="Name, skill or video text" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Picker aria-label="Filter by job" value={jobId} onChange={(e) => setJobId(e.target.value)}><option value="">All jobs</option>{state.data?.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</Picker>
      </PageHeader>
      <Loaded state={state}>
        {({ applications }) => (
          <div className="grid grid-cols-[repeat(5,minmax(210px,1fr))] items-start gap-4 overflow-x-auto pb-4">
            {COLUMNS.map((stage) => {
              const cards = applications.filter((a) => a.stage === stage && matches(a));
              return (
                <section key={stage} className="rounded-2xl bg-blush p-3">
                  <h2 className="mb-3 flex justify-between px-1 text-lg">{STAGES[stage]}<span>{cards.length}</span></h2>
                  <div className="grid gap-3">
                    {cards.map((a) => (
                      <Link key={a.id} to={nextStep(a)} className="block rounded-xl bg-card p-3.5 shadow-card transition-shadow hover:shadow-lg">
                        <strong className="block leading-tight">{a.candidate.name}</strong>
                        <span className="mt-1 block text-sm text-muted">{a.jobTitle}</span>
                        <span className="mb-3 block text-sm text-muted">{a.candidate.skills.slice(0, 3).join(', ')}</span>
                        <Badge tone={a.note.urgent ? 'urgent' : 'soft'}>{a.note.text}</Badge>
                      </Link>
                    ))}
                    {!cards.length && <p className="px-1 py-4 text-sm text-muted">Nobody here now.</p>}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </Loaded>
    </>
  );
}
