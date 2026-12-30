import { prisma } from '../../../db.js';
import { HttpError, audit, average, check, exclusive, found } from '../../../helpers.js';
import { manageScope, withCandidate } from './access.js';
import { compareScores } from './applications.service.js';

const include = { ...withCandidate, job: { include: { manager: { select: { name: true } } } }, offers: { include: { approvedBy: { select: { name: true } } }, orderBy: { version: 'desc' } } };
const total = (offer) => offer.baseSalary + offer.equity + offer.bonus + offer.benefits;

const present = (a) => ({
  id: a.id, stage: a.stage, decisionReason: a.decisionReason,
  candidate: { name: a.candidate.name, headline: a.candidate.profile.headline },
  job: { id: a.job.id, title: a.job.title, salaryMin: a.job.salaryMin, salaryMax: a.job.salaryMax, manager: a.job.manager.name },
  offers: a.offers.map((o) => ({ ...o, total: total(o) }))
});

export async function listOffers(user) {
  const rows = await prisma.application.findMany({ where: { AND: [manageScope(user), { OR: [{ stage: 'OFFER' }, { offers: { some: {} } }] }] }, include, orderBy: { updatedAt: 'desc' } });
  return rows.map(present);
}

const findApplication = async (user, id, db = prisma) => found(await db.application.findFirst({ where: { id, ...manageScope(user) }, include }));
export const getOffer = async (user, id) => present(await findApplication(user, id));

/** Saves new terms as the next version, ready for the hiring manager to approve. */
export const createOffer = (user, id, body) =>
  exclusive(async (tx) => {
    const data = check(body, { baseSalary: 'int:1-2000000000', equity: 'int:0-2000000000?', bonus: 'int:0-2000000000?', benefits: 'int:0-2000000000?', benefitsNote: 'text:200?', startDate: 'date?' });
    for (const part of ['equity', 'bonus', 'benefits']) data[part] ??= 0;
    if (total(data) > 2000000000) throw new HttpError(400, 'The total is too high.');
    const application = await findApplication(user, id, tx);
    if (application.stage !== 'OFFER') throw new HttpError(400, 'An offer needs a Go decision first.');
    await tx.offer.updateMany({ where: { applicationId: id, status: { in: ['PENDING', 'APPROVED', 'SENT', 'COUNTERED'] } }, data: { status: 'REPLACED' } });
    const version = (application.offers[0]?.version ?? 0) + 1;
    await tx.offer.create({ data: { ...data, applicationId: id, version } });
    await audit(user, 'OFFER_CREATED', 'Application', id, `Version ${version}`, tx);
    return { ok: true };
  });

async function changeOffer(user, id, from, data, action, message) {
  return exclusive(async (tx) => {
    const application = await findApplication(user, id, tx);
    const offer = application.offers[0];
    if (application.stage !== 'OFFER' || offer?.status !== from) throw new HttpError(400, 'This offer has changed. Refresh the page.');
    await tx.offer.update({ where: { id: offer.id }, data });
    if (message) await tx.message.create({ data: { applicationId: id, body: message } });
    await audit(user, action, 'Application', id, `Version ${offer.version}`, tx);
    return { ok: true };
  });
}

export const approveOffer = (user, id) => changeOffer(user, id, 'PENDING', { status: 'APPROVED', approvedById: user.id, approvedAt: new Date() }, 'OFFER_APPROVED');
export const sendOffer = (user, id) => changeOffer(user, id, 'APPROVED', { status: 'SENT', sentAt: new Date() }, 'OFFER_SENT', 'Your offer is ready. Open the Offers page to see every part of it, reply or sign.');

/** The onboarding brief for the new manager, built from the panel's scorecards. */
export async function getHandoff(user, id) {
  const application = await findApplication(user, id);
  if (application.stage !== 'HIRED') throw new HttpError(400, 'The handoff pack is ready once the offer is signed.');
  const scorecards = await prisma.scorecard.findMany({ where: { applicationId: id }, include: { interviewer: { select: { name: true } } } });
  const comparison = compareScores(application.job.competencies, scorecards).filter((c) => c.average !== null).sort((a, b) => b.average - a.average);
  const strengths = comparison.filter((c) => c.average >= 3.5);
  const growth = comparison.filter((c) => c.average < 3.5);
  const top = strengths[0]?.name ?? comparison[0]?.name ?? 'their main skill';
  const focus = growth.at(-1)?.name;
  const offer = application.offers.find((o) => o.status === 'ACCEPTED');
  return {
    candidate: { name: application.candidate.name, headline: application.candidate.profile.headline, skills: application.candidate.profile.skills },
    job: { title: application.job.title, manager: application.job.manager.name },
    startDate: offer?.startDate, signedAt: offer?.signedAt, decisionReason: application.decisionReason,
    overall: Math.round((average(comparison.map((c) => c.average)) ?? 0) * 10) / 10,
    strengths, growth,
    plan: [
      { days: 'First 30 days', goals: [`Meet the team and learn how ${application.job.department} works.`, `Take a first task that uses ${top}.`] },
      { days: 'Days 31 to 60', goals: [focus ? `Pair with a teammate on ${focus}.` : 'Lead one small project from start to finish.', 'Agree on goals with the manager and review progress.'] },
      { days: 'Days 61 to 90', goals: ['Own a piece of work without support.', focus ? `Review progress on ${focus} against the interview notes.` : 'Share what worked well with the team.'] }
    ]
  };
}
