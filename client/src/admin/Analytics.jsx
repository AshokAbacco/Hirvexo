import { useState } from 'react';
import { Card, Funnel, Loaded, PageHeader, Picker, Table, useApi } from '../ui.jsx';
import { MetricCards } from './Overview.jsx';

function MonthChart({ months }) {
  const top = Math.max(1, ...months.map((m) => m.applications));
  return (
    <>
      <div className="mb-4 flex gap-5 text-sm font-semibold"><span className="flex items-center gap-2"><span className="size-3 rounded bg-magenta" />Applications</span><span className="flex items-center gap-2"><span className="size-3 rounded bg-plum" />Hires</span></div>
      <div className="flex h-56 items-end gap-3 sm:gap-6">
        {months.map((m) => (
          <div key={m.label} className="flex h-full flex-1 flex-col items-center gap-2">
            <div className="flex w-full flex-1 items-end justify-center gap-1.5">
              {[[m.applications, 'bg-magenta', 'applications'], [m.hires, 'bg-plum', 'hires']].map(([value, color, label]) => (
                <div key={label} className="flex h-full w-1/2 max-w-10 flex-col justify-end text-center text-sm font-bold">
                  <span>{value}<span className="sr-only"> {label}</span></span>
                  <div className={`rounded-t-md ${color}`} style={{ height: `${(value / top) * 82}%` }} />
                </div>
              ))}
            </div>
            <span className="font-semibold text-muted">{m.label}</span>
          </div>
        ))}
      </div>
    </>
  );
}

const show = (number, unit) => (number === null ? 'No data' : `${number}${unit}`);

export default function Analytics() {
  const [days, setDays] = useState(90);
  const state = useApi(`/admin/analytics?days=${days}`);
  return (
    <>
      <PageHeader title="Analytics" note="How hiring is going across the company">
        <Picker aria-label="Period" value={days} onChange={(e) => setDays(e.target.value)}><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option><option value={365}>Last 12 months</option></Picker>
      </PageHeader>
      <Loaded state={state}>
        {(data) => (
          <>
            <MetricCards metrics={data.overall} />
            <div className="grid gap-5 xl:grid-cols-2">
              <Card title="Hiring pipeline"><Funnel steps={data.overall.funnel} /></Card>
              <Card title="Last 6 months"><MonthChart months={data.months} /></Card>
              <Card title="By department" className="xl:col-span-2">
                <Table rowKey="department" rows={data.byDepartment} columns={[
                  ['Department', (d) => <strong>{d.department}</strong>],
                  ['Applied', (d) => d.funnel[0].count],
                  ['Hired', (d) => d.funnel[4].count],
                  ['Time to hire', (d) => show(d.timeToHire, ' days')],
                  ['Scorecards on time', (d) => show(d.scorecardsOnTime, '%')],
                  ['Candidate rating', (d) => show(d.candidateRating, ' of 5')],
                  ['Offers accepted', (d) => show(d.offerAcceptance, '%')]
                ]} />
              </Card>
              <Card title="Interviewers" className="xl:col-span-2">
                <Table rowKey="name" rows={data.interviewers} columns={[
                  ['Name', (i) => <strong>{i.name}</strong>],
                  ['Scorecards sent', (i) => i.scorecards],
                  ['Interviews booked', (i) => i.upcoming],
                  ['Weekly limit', (i) => i.cap]
                ]} />
              </Card>
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}
