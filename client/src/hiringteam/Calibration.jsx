import { Link } from 'react-router-dom';
import { Avatar, Badge, Card, Empty, Loaded, PageHeader, useApi } from '../ui.jsx';

export default function Calibration() {
  const state = useApi('/hiringteam/pipeline');
  return (
    <>
      <PageHeader title="Calibration" note="All scorecards are in. Compare the evidence and decide." />
      <Loaded state={state}>
        {({ applications }) => {
          const waiting = applications.filter((a) => a.stage === 'CALIBRATION');
          if (!waiting.length) return <Empty>No candidates are waiting for a decision.</Empty>;
          return (
            <Card>
              {waiting.map((a) => (
                <Link key={a.id} to={`/hiringteam/candidates/${a.id}?tab=calibration`} className="flex flex-wrap items-center gap-4 border-t border-line py-4 first:border-0 hover:text-magenta-dark">
                  <Avatar name={a.candidate.name} />
                  <span className="flex-1"><strong className="block text-lg">{a.candidate.name}</strong><span className="text-muted">{a.jobTitle}</span></span>
                  <Badge tone={a.note.urgent ? 'urgent' : 'good'}>{a.note.text}</Badge>
                </Link>
              ))}
            </Card>
          );
        }}
      </Loaded>
    </>
  );
}
