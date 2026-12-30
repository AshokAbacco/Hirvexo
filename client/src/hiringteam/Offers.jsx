import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, getSession } from '../api.js';
import { date, dateTime, money, OFFER_STATUS } from '../format.js';
import OfferBreakdown from '../OfferBreakdown.jsx';
import { Avatar, Back, Badge, Button, Card, Field, LinkButton, Loaded, PageHeader, Table, useAction, useApi, useForm } from '../ui.jsx';

const OfferBadge = ({ status }) => <Badge tone={{ ACCEPTED: 'good', COUNTERED: 'urgent', DECLINED: 'soft', REPLACED: 'soft' }[status] ?? 'pink'}>{OFFER_STATUS[status]}</Badge>;

export function Offers() {
  const state = useApi('/hiringteam/offers');
  return (
    <>
      <PageHeader title="Offers" note="Write, approve and send offers, then hand over to the new manager" />
      <Loaded state={state} empty="No offers yet. They start after a Go decision.">
        {(rows) => (
          <Card>
            <Table rows={rows} columns={[
              ['Candidate', (r) => <span className="flex items-center gap-3"><Avatar name={r.candidate.name} /><span><strong className="block">{r.candidate.name}</strong><span className="text-sm text-muted">{r.job.title}</span></span></span>],
              ['Yearly value', (r) => (r.offers[0] ? money(r.offers[0].total) : 'Not written yet')],
              ['Version', (r) => r.offers[0]?.version ?? 'None'],
              ['Status', (r) => (r.offers[0] ? <OfferBadge status={r.offers[0].status} /> : <Badge tone="urgent">Offer to write</Badge>)],
              ['', (r) => <LinkButton kind="secondary" to={`/hiringteam/offers/${r.id}`}>Open</LinkButton>]
            ]} />
          </Card>
        )}
      </Loaded>
    </>
  );
}

function OfferForm({ application, latest, onSaved, onCancel }) {
  const [form, bind] = useForm({ baseSalary: latest?.baseSalary ?? '', equity: latest?.equity ?? '', bonus: latest?.bonus ?? '', benefits: latest?.benefits ?? '', benefitsNote: latest?.benefitsNote ?? '', startDate: latest?.startDate?.slice(0, 10) ?? '' });
  const [run, busy] = useAction();
  const { salaryMin, salaryMax } = application.job;
  const outside = form.baseSalary && (form.baseSalary < salaryMin || form.baseSalary > salaryMax);
  const submit = (e) => {
    e.preventDefault();
    run(() => api.post(`/hiringteam/offers/${application.id}`, form), 'Offer saved. The hiring manager can approve it now.', onSaved);
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Base salary per year (₹)" type="number" min={1} required hint={`Approved range: ${money(salaryMin)} to ${money(salaryMax)}`} {...bind('baseSalary')} />
      <Field label="Equity per year (₹)" type="number" min={0} {...bind('equity')} />
      <Field label="Bonus per year (₹)" type="number" min={0} {...bind('bonus')} />
      <Field label="Benefits per year (₹)" type="number" min={0} {...bind('benefits')} />
      <Field label="What the benefits include" maxLength={200} {...bind('benefitsNote')} />
      <Field label="Start date" type="date" {...bind('startDate')} />
      {outside && <p role="status" className="rounded-xl bg-petal px-4 py-3 font-semibold sm:col-span-2">This base salary is outside the approved range.</p>}
      <div className="flex gap-3 sm:col-span-2"><Button type="submit" disabled={busy}>Save version {(latest?.version ?? 0) + 1}</Button>{onCancel && <Button kind="secondary" onClick={onCancel}>Cancel</Button>}</div>
    </form>
  );
}

const SignOff = ({ offer }) => (
  <Card title="Sign-off">
    <ul>
      {[
        ['Approved by', offer?.approvedBy ? `${offer.approvedBy.name}, ${date(offer.approvedAt)}` : 'Waiting'],
        ['Sent', offer?.sentAt ? date(offer.sentAt) : 'Not yet'],
        ['Signed', offer?.signedAt ? `${offer.signedName}, ${dateTime(offer.signedAt)}` : 'Not yet']
      ].map(([label, value]) => <li key={label} className="flex justify-between gap-3 border-t border-line py-3"><span>{label}</span><strong className="text-right">{value}</strong></li>)}
    </ul>
  </Card>
);

const Versions = ({ offers }) => (
  <Card title="All versions">
    <ul>
      {offers.map((o) => (
        <li key={o.id} className="border-t border-line py-3">
          <div className="flex flex-wrap items-center justify-between gap-3"><span>Version {o.version}: <strong>{money(o.total)}</strong></span><OfferBadge status={o.status} /></div>
          {o.counterComment && <p className="mt-1 text-muted">Candidate: {o.counterComment}</p>}
        </li>
      ))}
    </ul>
  </Card>
);

export function OfferPage() {
  const { id } = useParams();
  const state = useApi(`/hiringteam/offers/${id}`);
  const [editing, setEditing] = useState(false);
  const [run, busy] = useAction();
  const { position } = getSession().user;
  const act = (step, message) => run(() => api.post(`/hiringteam/offers/${id}/${step}`), message, state.reload);
  const saved = () => {
    setEditing(false);
    return state.reload();
  };
  return (
    <>
      <Back to="/hiringteam/offers">All offers</Back>
      <Loaded state={state}>
        {(application) => {
          const offer = application.offers[0];
          const open = application.stage === 'OFFER';
          const recruiter = position === 'RECRUITER';
          const showForm = open && recruiter && (!offer || editing);
          return (
            <>
              <PageHeader title={`Offer for ${application.candidate.name}`} note={application.job.title}>
                {offer && <OfferBadge status={offer.status} />}
                {application.stage === 'HIRED' && <LinkButton to={`/hiringteam/offers/${id}/handoff`}>Onboarding pack</LinkButton>}
              </PageHeader>
              <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]">
                <Card title={!showForm && offer ? `Version ${offer.version}` : 'Terms'}>
                  {showForm && <OfferForm application={application} latest={offer} onCancel={offer && (() => setEditing(false))} onSaved={saved} />}
                  {!showForm && !offer && <p className="text-muted">The recruiter has not written the offer yet.</p>}
                  {!showForm && offer && <OfferBreakdown offer={offer} />}
                  {!showForm && offer && open && (
                    <div className="mt-6 flex flex-wrap gap-3">
                      {offer.status === 'PENDING' && position === 'HIRING_MANAGER' && <Button disabled={busy} onClick={() => act('approve', 'Offer approved.')}>Approve offer</Button>}
                      {offer.status === 'APPROVED' && recruiter && <Button disabled={busy} onClick={() => act('send', 'Offer sent. The candidate can see it now.')}>Send to candidate</Button>}
                      {recruiter && <Button kind="secondary" onClick={() => setEditing(true)}>Change terms</Button>}
                    </div>
                  )}
                </Card>
                <div className="grid gap-5">
                  {offer?.counterComment && <Card title="Candidate’s reply"><p className="whitespace-pre-wrap">{offer.counterComment}</p></Card>}
                  <SignOff offer={offer} />
                  {application.offers.length > 1 && <Versions offers={application.offers} />}
                </div>
              </div>
            </>
          );
        }}
      </Loaded>
    </>
  );
}
