import { Link } from 'react-router-dom';
import { CalendarCheck, ClipboardCheck, Handshake, SmilePlus } from 'lucide-react';
import { dateTime, words } from '../format.js';
import { Card, Funnel, LinkButton, Loaded, PageHeader, useApi } from '../ui.jsx';

export function MetricCards({ metrics }) {
  const show = (value, unit) => (value === null ? 'No data' : `${value}${unit}`);
  const cards = [
    [CalendarCheck, 'Time to hire', show(metrics.timeToHire, metrics.timeToHire === 1 ? ' day' : ' days'), 'from job approval to signed offer'],
    [ClipboardCheck, 'Scorecards on time', show(metrics.scorecardsOnTime, '%'), 'sent before the deadline'],
    [SmilePlus, 'Candidate rating', show(metrics.candidateRating, ' of 5'), 'asked when the process ends'],
    [Handshake, 'Offers accepted', show(metrics.offerAcceptance, '%'), 'of offers answered']
  ];
  return (
    <div className="mb-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([Icon, label, value, note]) => (
        <Card key={label}>
          <span className="grid size-13 place-items-center rounded-full bg-petal text-magenta-dark"><Icon /></span>
          <p className="mt-3 text-3xl font-extrabold tracking-tight">{value}</p>
          <p className="font-semibold">{label}</p>
          <p className="text-sm text-muted">{note}</p>
        </Card>
      ))}
    </div>
  );
}

export default function Overview() {
  const state = useApi('/admin/overview');
  return (
    <>
      <PageHeader title="Admin overview" note="The whole company, last 90 days"><LinkButton to="/admin/users?new=1">Add a user</LinkButton></PageHeader>
      <Loaded state={state}>
        {(data) => (
          <>
            <MetricCards metrics={data.metrics} />
            <div className="mb-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {[['Open jobs', data.openJobs, '/admin/jobs'], ['Jobs to approve', data.pendingJobs, '/admin/jobs'], ['Active applications', data.activeCandidates, '/admin/analytics'], ['Team members', data.teamMembers, '/admin/users?role=HIRING_TEAM']].map(([label, value, to]) => (
                <Link key={label} to={to} className="flex items-center justify-between gap-3 rounded-2xl bg-plum px-6 py-5 text-white shadow-card hover:bg-plum-light"><span className="font-semibold">{label}</span><span className="text-3xl font-extrabold">{value}</span></Link>
              ))}
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              <Card title="Hiring pipeline"><Funnel steps={data.metrics.funnel} /></Card>
              <Card title="Latest activity" action={<Link to="/admin/audit" className="font-bold text-magenta-dark">View all</Link>}>
                <ul>
                  {data.auditLog.map((row) => (
                    <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-4 border-t border-line py-3"><span><strong>{row.actorName}</strong>: {words(row.action).toLowerCase()}</span><span className="text-sm text-muted">{dateTime(row.createdAt)}</span></li>
                  ))}
                </ul>
              </Card>
              {data.enquiries.length > 0 && (
                <Card title="Contact Us messages" className="xl:col-span-2">
                  <ul>
                    {data.enquiries.map((item) => (
                      <li key={item.id} className="border-t border-line py-4">
                        <p><strong>{item.name}</strong> <a className="text-magenta-dark underline" href={`mailto:${item.email}`}>{item.email}</a> <span className="text-sm text-muted">{dateTime(item.createdAt)}</span></p>
                        <p className="mt-1 break-words whitespace-pre-wrap">{item.message}</p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}
