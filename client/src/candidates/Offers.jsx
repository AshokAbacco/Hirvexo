import { useState } from 'react';
import { api, getSession } from '../api.js';
import { dateTime, OFFER_STATUS } from '../format.js';
import OfferBreakdown from '../OfferBreakdown.jsx';
import { Badge, Button, Card, Confirm, Empty, Field, Loaded, PageHeader, useAction, useApi } from '../ui.jsx';

const LABELS = { ...OFFER_STATUS, SENT: 'Waiting for you', COUNTERED: 'Waiting for the team' };

function OfferCard({ application, reload }) {
  const { offer, job } = application;
  const [name, setName] = useState('');
  const [dialog, setDialog] = useState(null);
  const [run, busy] = useAction();
  const fullName = getSession().user.name;
  const open = application.stage === 'OFFER' && ['SENT', 'COUNTERED'].includes(offer.status);
  const answer = (body, message) => run(() => api.post(`/candidates/applications/${application.id}/offer`, body), message, () => {
    setDialog(null);
    return reload();
  });
  const sign = (e) => {
    e.preventDefault();
    answer({ answer: 'ACCEPT', signedName: name }, 'Signed. Welcome to the team!');
  };
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
      <Card title={job.title} action={<Badge tone={offer.status === 'ACCEPTED' ? 'good' : 'pink'}>{LABELS[offer.status]}</Badge>}><OfferBreakdown offer={offer} /></Card>
      <div className="grid gap-5">
        {open && (
          <Card title="Accept and sign">
            <form className="grid gap-4" onSubmit={sign}>
              <Field label="Type your full name to sign" autoComplete="off" required placeholder={fullName} hint="By signing you accept the terms shown on this page." value={name} onChange={(e) => setName(e.target.value)} />
              <Button type="submit" disabled={busy || name.trim().toLowerCase() !== fullName.toLowerCase()}>Accept offer</Button>
            </form>
            <div className="mt-5 grid gap-3 border-t border-line pt-5 sm:grid-cols-2"><Button kind="secondary" onClick={() => setDialog('counter')}>Ask for a change</Button><Button kind="danger" onClick={() => setDialog('decline')}>Decline</Button></div>
          </Card>
        )}
        {offer.status === 'ACCEPTED' && <Card title="Signed"><p>{offer.signedName}, {dateTime(offer.signedAt)}</p></Card>}
        {offer.counterComment && <Card title="Your reply"><p className="whitespace-pre-wrap">{offer.counterComment}</p></Card>}
      </div>
      {dialog === 'counter' && <Confirm title="Ask for a change" text="The recruiter will read this and can send you a new version." field="What would you like to change?" button="Send" busy={busy} onClose={() => setDialog(null)} onConfirm={(comment) => answer({ answer: 'COUNTER', comment }, 'Your request was sent.')} />}
      {dialog === 'decline' && <Confirm title="Decline this offer?" text="This closes your application. You cannot undo it." button="Decline offer" busy={busy} onClose={() => setDialog(null)} onConfirm={() => answer({ answer: 'DECLINE' }, 'You declined the offer.')} />}
    </div>
  );
}

export default function Offers() {
  const state = useApi('/candidates/applications');
  return (
    <>
      <PageHeader title="Offers" note="Every part of your offer, in plain numbers" />
      <Loaded state={state}>
        {(applications) => {
          const rows = applications.filter((a) => a.offer);
          return rows.length ? <div className="grid gap-8">{rows.map((a) => <OfferCard key={a.id} application={a} reload={state.reload} />)}</div> : <Empty>No offers yet. We will message you when one is ready.</Empty>;
        }}
      </Loaded>
    </>
  );
}
