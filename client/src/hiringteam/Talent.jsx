import { useDeferredValue, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { Avatar, Badge, Button, Card, Field, Loaded, PageHeader, Skills, useAction, useApi } from '../ui.jsx';

const Fact = ({ label, children }) => <div className="flex justify-between gap-3 border-t border-line pt-2"><dt className="text-muted">{label}</dt><dd className="text-right font-semibold">{children}</dd></div>;

export default function Talent() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const jobId = params.get('jobId') ?? '';
  const jobs = useApi('/hiringteam/jobs');
  const state = useApi(`/hiringteam/talent?jobId=${jobId}&search=${encodeURIComponent(useDeferredValue(search))}`);
  const [run, busy] = useAction();
  const invite = (person) => run(() => api.post('/hiringteam/talent/invite', { candidateId: person.id, jobId }), 'Invitation sent.', state.reload);
  return (
    <>
      <PageHeader title="Talent pool" note="Past finalists and employees who agreed to hear about new jobs" />
      <Card className="mb-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Find people for" as="select" value={jobId} onChange={(e) => setParams(e.target.value ? { jobId: e.target.value } : {})}><option value="">Choose a job to see matches</option>{jobs.data?.filter((j) => j.status === 'OPEN').map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</Field>
          <Field label="Search" placeholder="A skill or a role" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </Card>
      <Loaded state={state} empty="Nobody matches. People appear here when they agree to be contacted about new jobs.">
        {(people) => (
          <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
            {people.map((p) => (
              <Card key={p.id}>
                <div className="mb-4 flex items-center gap-4"><Avatar name={p.candidate.name} /><div><h2 className="text-lg">{p.candidate.name}</h2><p className="text-muted">{p.candidate.headline}</p></div></div>
                <Skills list={p.candidate.skills} highlight={p.matched} />
                <dl className="my-4 grid gap-2">
                  <Fact label="Source"><Badge>{p.source}</Badge></Fact>
                  {p.pastScore !== null && <Fact label="Past interview score">{p.pastScore} of 4</Fact>}
                  {p.history.length > 0 && <Fact label="Interviewed for">{p.history.join(', ')}</Fact>}
                  {p.match !== null && <Fact label="Skills match">{p.match}%</Fact>}
                </dl>
                <Button className="w-full" disabled={busy || !jobId} onClick={() => invite(p)}>{jobId ? 'Invite to apply' : 'Choose a job first'}</Button>
              </Card>
            ))}
          </div>
        )}
      </Loaded>
    </>
  );
}
