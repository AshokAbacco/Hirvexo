import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUp, BriefcaseBusiness, CalendarDays, Check, UsersRound } from 'lucide-react';
import { getSession } from '../api.js';
import { dateTime, POSITIONS, STAGES } from '../format.js';
import { Avatar, Badge, Card, Funnel, Loaded, PageHeader, Picker, useApi } from '../ui.jsx';

const ICONS = [BriefcaseBusiness, UsersRound, CalendarDays, Check];

function Change({ value }) {
  if (!value) return null;
  const Icon = value < 0 ? ArrowDown : ArrowUp;
  return <Badge tone={value < 0 ? 'pink' : 'good'}><Icon className="size-4" />{Math.abs(value)}%<span className="sr-only"> {value < 0 ? 'less' : 'more'} than the period before</span></Badge>;
}

const Tasks = ({ tasks }) => (
  <Card title="Waiting for you" className="mb-5">
    <ul>
      {tasks.map((task) => {
        const overdue = task.due && new Date(task.due) < new Date();
        return (
          <li key={task.link} className="border-t border-line">
            <Link to={task.link} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3.5 font-semibold hover:text-magenta-dark">
              <span className="flex-1">{task.text}</span>
              {task.due && <Badge tone={overdue ? 'urgent' : 'pink'}>{overdue ? 'Overdue since' : 'Due'} {dateTime(task.due)}</Badge>}
              <ArrowRight className="size-5 text-magenta" />
            </Link>
          </li>
        );
      })}
    </ul>
  </Card>
);

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const state = useApi(`/hiringteam/dashboard?days=${days}`);
  const { position } = getSession().user;
  return (
    <>
      <PageHeader title={`${POSITIONS[position]} dashboard`} note="Your hiring at a glance">
        <Picker aria-label="Period" value={days} onChange={(e) => setDays(e.target.value)}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></Picker>
      </PageHeader>
      <Loaded state={state}>
        {(data) => (
          <>
            <div className="mb-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {data.cards.map((card, i) => {
                const Icon = ICONS[i];
                return (
                  <Card key={card.label}>
                    <span className={`grid size-14 place-items-center rounded-full ${i === 3 ? 'bg-good-soft text-good-ink' : 'bg-petal text-magenta-dark'}`}><Icon className="size-7" /></span>
                    <p className="mt-3 text-4xl font-extrabold tracking-tight">{card.value}</p>
                    <div className="flex items-center justify-between gap-2 text-lg text-muted">{card.label}<Change value={card.change} /></div>
                  </Card>
                );
              })}
            </div>
            {data.tasks.length > 0 && <Tasks tasks={data.tasks} />}
            <div className="grid gap-5 xl:grid-cols-2">
              <Card title="Hiring pipeline"><Funnel steps={data.metrics.funnel} /></Card>
              <Card title="Recent applicants" action={position !== 'INTERVIEWER' && <Link to="/hiringteam/pipeline" className="flex items-center gap-1.5 font-bold text-magenta-dark">View all <ArrowRight className="size-5" /></Link>}>
                {data.recent.length ? data.recent.map((row) => (
                  <Link key={row.id} to={row.stage === 'SCREENING' ? `/hiringteam/screening/${row.id}` : `/hiringteam/candidates/${row.id}`} className="flex items-center gap-4 border-t border-line py-3.5 hover:text-magenta-dark">
                    <Avatar name={row.candidate.name} />
                    <span className="min-w-0 flex-1"><strong className="block text-lg leading-tight">{row.candidate.name}</strong><span className="text-muted">{row.jobTitle}</span></span>
                    <Badge>{STAGES[row.stage]}</Badge>
                  </Link>
                )) : <p className="border-t border-line py-8 text-center text-muted">No applicants yet.</p>}
              </Card>
              {data.mentions.length > 0 && (
                <Card title="You were mentioned" className="xl:col-span-2">
                  {data.mentions.map((m) => <Link key={m.id} to={`/hiringteam/jobs/${m.job.id}`} className="block border-t border-line py-3.5 hover:text-magenta-dark"><strong>{m.author.name}</strong> in {m.job.title} <span className="text-sm text-muted">{dateTime(m.createdAt)}</span><span className="block">{m.body}</span></Link>)}
                </Card>
              )}
            </div>
          </>
        )}
      </Loaded>
    </>
  );
}
