import { api } from '../api.js';
import { date, money, words } from '../format.js';
import { Badge, Button, Card, Loaded, PageHeader, Table, useAction, useApi } from '../ui.jsx';

export default function Jobs() {
  const state = useApi('/admin/jobs');
  const [run, busy] = useAction();
  const change = (job, status) => run(() => api.patch(`/admin/jobs/${job.id}/status`, { status }), status === 'OPEN' ? 'Job reopened.' : 'Job closed.', state.reload);
  return (
    <>
      <PageHeader title="Jobs" note="Every job in the company" />
      <Loaded state={state} empty="No jobs yet. Recruiters and hiring managers create them.">
        {(jobs) => (
          <Card>
            <Table rows={jobs} columns={[
              ['Job', (j) => <><strong>{j.title}</strong><span className="block text-sm text-muted">{j.department}, {date(j.createdAt)}</span></>],
              ['Team', (j) => <>{j.recruiter.name}<span className="block text-sm text-muted">Manager: {j.manager.name}</span></>],
              ['Salary range', (j) => <span className="whitespace-nowrap">{money(j.salaryMin)} to {money(j.salaryMax)}</span>],
              ['Applications', (j) => j._count.applications],
              ['Status', (j) => <Badge tone={{ OPEN: 'good', PENDING: 'pink', CLOSED: 'soft' }[j.status]}>{j.status === 'PENDING' ? 'Waiting for approval' : words(j.status)}</Badge>],
              ['', (j) => (j.status !== 'CLOSED' ? <Button kind="secondary" disabled={busy} onClick={() => change(j, 'CLOSED')}>Close</Button> : j.approvedAt && <Button kind="secondary" disabled={busy} onClick={() => change(j, 'OPEN')}>Reopen</Button>)]
            ]} />
          </Card>
        )}
      </Loaded>
    </>
  );
}
