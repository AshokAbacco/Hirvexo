import { useState } from 'react';
import { api } from '../api.js';
import { Button, Card, Confirm, Field, Loaded, PageHeader, Toggle, useAction, useApi, useForm } from '../ui.jsx';

function SettingsForm({ data, reload }) {
  const [form, bind, setForm] = useForm(data.settings);
  const [erasing, setErasing] = useState(false);
  const [run, busy] = useAction();
  const save = (e) => {
    e.preventDefault();
    run(() => api.put('/admin/settings', form), 'Settings saved.', reload);
  };
  const erase = () => run(() => api.post('/admin/settings/erase-expired'), 'Old data was deleted.', () => {
    setErasing(false);
    return reload();
  });
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
      <Card title="Workspace">
        <form onSubmit={save} className="grid gap-5 sm:grid-cols-2">
          <Field label="Company name" required maxLength={80} {...bind('name')} />
          <Field label="Time zone" required hint="Used for interview times, such as Asia/Kolkata" {...bind('timezone')} />
          <Field label="Days to reply after screening" type="number" min={1} max={30} required hint="Working days" {...bind('screeningSlaDays')} />
          <Field label="Hours to send a scorecard" type="number" min={1} max={168} required {...bind('scorecardSlaHours')} />
          <Field label="Break between interviews" type="number" min={0} max={120} required hint="Minutes" {...bind('bufferMinutes')} />
          <Field label="Keep closed applications for" type="number" min={1} max={120} required hint="Months" {...bind('retentionMonths')} />
          <div className="sm:col-span-2"><Toggle label="Hide names during screening" hint="Reviewers see a code instead of the name, contact details, address and graduation year." checked={form.blindScreening} onChange={(blindScreening) => setForm({ ...form, blindScreening })} /></div>
          <Button type="submit" disabled={busy} className="justify-self-start sm:col-span-2">Save settings</Button>
        </form>
      </Card>
      <Card title="Old candidate data">
        <p className="text-4xl font-extrabold">{data.expiredCandidates}</p>
        <p className="mt-1 mb-5 text-muted">candidates have only closed applications older than {data.settings.retentionMonths} months.</p>
        <Button kind="danger" disabled={!data.expiredCandidates} onClick={() => setErasing(true)}>Delete their data</Button>
      </Card>
      {erasing && <Confirm title="Delete old candidate data" text={`This removes the personal data of ${data.expiredCandidates} candidates. It cannot be undone.`} button="Delete data" busy={busy} onClose={() => setErasing(false)} onConfirm={erase} />}
    </div>
  );
}

export default function Settings() {
  const state = useApi('/admin/settings');
  return (
    <>
      <PageHeader title="Settings" note="Rules that apply to every job" />
      <Loaded state={state}>{(data) => <SettingsForm data={data} reload={state.reload} />}</Loaded>
    </>
  );
}
