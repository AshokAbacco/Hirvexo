import { useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { date } from '../format.js';
import { Back, Button, Card, Loaded, PageHeader, Skills, Stars, useApi } from '../ui.jsx';

const Notes = ({ list, empty }) => list.length ? list.map((c) => (
  <div key={c.name} className="border-t border-line py-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-lg">{c.name}</strong><Stars value={c.average} /></div>
    <ul className="mt-1 list-disc pl-5 text-muted">{c.ratings.map((r) => <li key={r.interviewer}>{r.evidence} ({r.interviewer})</li>)}</ul>
  </div>
)) : <p className="text-muted">{empty}</p>;

export default function Handoff() {
  const { id } = useParams();
  const state = useApi(`/hiringteam/offers/${id}/handoff`);
  return (
    <>
      <Back to={`/hiringteam/offers/${id}`}>Back to the offer</Back>
      <Loaded state={state}>
        {(data) => (
          <>
            <PageHeader title={`Onboarding pack: ${data.candidate.name}`} note={`${data.job.title}, for ${data.job.manager}`}><Button onClick={() => window.print()}><Printer className="size-5" />Print or save as PDF</Button></PageHeader>
            <div className="grid gap-5 lg:grid-cols-2">
              <Card title="In short"><p>Starts {data.startDate ? date(data.startDate) : 'on a date to be agreed'}. Offer signed {date(data.signedAt)}.</p><p className="my-3">{data.decisionReason}</p><Skills list={data.candidate.skills} /></Card>
              <Card title="First 90 days"><ol>{data.plan.map((step) => <li key={step.days} className="border-t border-line py-3"><strong>{step.days}</strong><ul className="list-disc pl-5">{step.goals.map((goal) => <li key={goal}>{goal}</li>)}</ul></li>)}</ol></Card>
              <Card title="Strengths"><Notes list={data.strengths} empty="No competency averaged 3.5 or more." /></Card>
              <Card title="Areas to grow"><Notes list={data.growth} empty="Every competency averaged 3.5 or more." /></Card>
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}
