// Small functions used by more than one module.
import { randomInt } from 'node:crypto';
import { prisma } from './db.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Checks a request body and returns only the listed fields.
 * Rules: 'text', 'text:200' (max length), 'int', 'int:1-4' (range), 'email', 'bool', 'date', 'list', 'A|B' (one of).
 * Add ? at the end to make a field optional.
 */
export function check(body, rules) {
  const out = {};
  for (const [field, rule] of Object.entries(rules)) {
    const optional = rule.endsWith('?');
    const [type, limit] = rule.replace('?', '').split(':');
    let value = body?.[field];
    const label = field.replace(/([A-Z])/g, ' $1').toLowerCase();
    if (typeof value === 'string') value = value.trim();
    if (value === undefined || value === null || value === '') {
      if (!optional) throw new HttpError(400, `Please fill in: ${label}.`);
      if (value !== undefined) out[field] = type === 'text' ? '' : type === 'list' ? [] : null;
      continue;
    }
    if (type === 'text' || type === 'email') {
      if (typeof value !== 'string') throw new HttpError(400, `${label} must be text.`);
      if (value.length > Number(limit ?? 5000)) throw new HttpError(400, `${label} is too long.`);
      if (type === 'email') {
        value = value.toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new HttpError(400, 'Enter a valid email address.');
      }
    } else if (type === 'int') {
      const [min, max] = (limit ?? '0-2000000000').split('-').map(Number);
      value = Number(value);
      if (!Number.isInteger(value) || value < min || value > max) throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}.`);
    } else if (type === 'bool') {
      if (typeof value !== 'boolean') throw new HttpError(400, `${label} must be yes or no.`);
    } else if (type === 'date') {
      value = new Date(value);
      if (Number.isNaN(value.getTime())) throw new HttpError(400, `${label} must be a date.`);
    } else if (type === 'list') {
      if (!Array.isArray(value) || value.length > 50) throw new HttpError(400, `${label} must be a list.`);
    } else if (!type.split('|').includes(value)) {
      throw new HttpError(400, `${label} is not a valid choice.`);
    }
    out[field] = value;
  }
  return out;
}

export function checkCompetencies(list) {
  if (!Array.isArray(list) || !list.length || list.length > 10) throw new HttpError(400, 'Add between 1 and 10 competencies.');
  const clean = list.map((item) => check(item, { name: 'text:60', description: 'text:300?' }));
  if (new Set(clean.map((c) => c.name.toLowerCase())).size !== clean.length) throw new HttpError(400, 'Each competency needs a different name.');
  return clean;
}

export const found = (record) => {
  if (!record) throw new HttpError(404, 'Not found, or you do not have access to it.');
  return record;
};

export const audit = (actor, action, entityType, entityId, detail = '', db = prisma) =>
  db.auditLog.create({ data: { actorId: actor?.id, actorName: actor?.role === 'CANDIDATE' ? 'Candidate' : actor?.name ?? 'System', action, entityType, entityId, detail } });

export const getSettings = (db = prisma) => db.organization.upsert({ where: { id: 'main' }, create: {}, update: {} });

// One booking, scorecard or stage change at a time, so two people cannot clash.
export const exclusive = (work) =>
  prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(4242)`;
    return work(tx);
  }, { timeout: 20000, maxWait: 20000 });

export function newCandidateToken() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return `${letters[randomInt(24)]}${randomInt(1, 10)}-${randomInt(1000, 10000)}`;
}

export function addBusinessDays(from, days) {
  const date = new Date(from);
  for (let left = days; left > 0; ) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (date.getUTCDay() % 6 !== 0) left--;
  }
  return date;
}

const UPDATE_TEXT = {
  SOURCING: 'You are invited to apply for this role. Open the application to accept or decline.',
  SCREENING: 'We have your application. Reviewers will look at your skills first, without your name.',
  INTERVIEW: 'Good news: you passed the skills review. Pick an interview time that suits you.',
  CALIBRATION: 'All your interviews are complete. The team is comparing notes and will decide soon.',
  OFFER: 'The team wants to hire you. We are preparing your offer.',
  HIRED: 'Your signed offer is saved. Welcome to the team!',
  REJECTED: 'The team decided not to go ahead this time.',
  WITHDRAWN: 'You withdrew this application.'
};

/** Moves an application and records it everywhere: tracker, candidate message and audit log. */
export async function moveStage(tx, application, stage, actor, data = {}) {
  const updated = await tx.application.update({ where: { id: application.id }, data: { slaDueAt: null, ...data, stage } });
  await tx.stageEvent.create({ data: { applicationId: application.id, stage } });
  await tx.message.create({ data: { applicationId: application.id, body: [UPDATE_TEXT[stage], data.feedback].filter(Boolean).join('\n\n') } });
  await audit(actor, 'STAGE_CHANGED', 'Application', application.id, `${application.stage} to ${stage}`, tx);
  return updated;
}

export const average = (numbers) => (numbers.length ? numbers.reduce((a, b) => a + b, 0) / numbers.length : null);

/** Removes a candidate's personal data. Scores and audit rows stay, tied only to the token. */
export async function eraseCandidate(userId, actor) {
  await prisma.$transaction(async (tx) => {
    const profile = found(await tx.candidateProfile.findUnique({ where: { userId } }));
    const mine = { application: { candidateId: userId } };
    const open = await tx.application.findMany({ where: { candidateId: userId, stage: { in: ['SOURCING', 'SCREENING', 'INTERVIEW', 'CALIBRATION', 'OFFER'] } } });
    for (const application of open) await moveStage(tx, application, 'WITHDRAWN', actor);
    await tx.interview.updateMany({ where: { ...mine, status: { in: ['INVITED', 'SCHEDULED'] } }, data: { status: 'CANCELLED' } });
    await tx.offer.updateMany({ where: { ...mine, status: { in: ['PENDING', 'APPROVED', 'SENT', 'COUNTERED'] } }, data: { status: 'DECLINED' } });
    await tx.videoIntro.deleteMany({ where: mine });
    await tx.message.deleteMany({ where: mine });
    await tx.comment.deleteMany({ where: mine });
    await tx.submission.updateMany({ where: mine, data: { answer: '', note: '' } });
    await tx.offer.updateMany({ where: mine, data: { signedName: '', counterComment: '' } });
    await tx.resume.deleteMany({ where: { profileId: profile.id } });
    await tx.fresherDetails.deleteMany({ where: { profileId: profile.id } });
    await tx.experiencedDetails.deleteMany({ where: { profileId: profile.id } });
    await tx.candidateProfile.update({
      where: { userId },
      data: { headline: '', summary: '', skills: [], phone: '', address: '', gender: '', graduationYear: null, portfolioUrl: '', dateOfBirth: null, city: '', state: '', pinCode: '', qualification: '', course: '', college: '', score: '', preferredLocation: '', languages: '', certifications: '', linkedinUrl: '', githubUrl: '', consentRediscovery: false, internalEmployee: false, erasedAt: new Date() }
    });
    await tx.user.update({ where: { id: userId }, data: { name: `Candidate ${profile.token}`, email: `erased-${userId}@erased.invalid`, passwordHash: '', active: false } });
    await audit(actor, 'CANDIDATE_DATA_ERASED', 'Candidate', profile.token, '', tx);
  });
}

/** The hiring funnel and four success metrics for the jobs in `job` (a Prisma filter). */
export async function getMetrics(job, from, to = new Date()) {
  const settings = await getSettings();
  const period = { gte: from, lt: to };
  const [events, hires, interviews, ratings, offers] = await Promise.all([
    prisma.stageEvent.findMany({ where: { createdAt: period, application: { job } }, select: { stage: true, applicationId: true }, distinct: ['stage', 'applicationId'] }),
    prisma.offer.findMany({ where: { status: 'ACCEPTED', signedAt: period, application: { job } }, select: { signedAt: true, application: { select: { job: { select: { approvedAt: true, createdAt: true } } } } } }),
    prisma.interview.findMany({ where: { startsAt: period, status: { not: 'CANCELLED' }, application: { job } }, select: { startsAt: true, minutes: true, panel: { select: { id: true } }, scorecards: { select: { submittedAt: true } } } }),
    prisma.application.aggregate({ where: { job, rating: { not: null }, updatedAt: period }, _avg: { rating: true } }),
    prisma.offer.groupBy({ by: ['status'], where: { application: { job }, sentAt: period, status: { in: ['ACCEPTED', 'DECLINED'] } }, _count: true })
  ]);
  const count = (stage) => events.filter((e) => e.stage === stage).length;

  let due = 0;
  let onTime = 0;
  for (const { startsAt, minutes, panel, scorecards } of interviews) {
    const deadline = startsAt.getTime() + minutes * 60000 + settings.scorecardSlaHours * 3600000;
    const good = scorecards.filter((s) => s.submittedAt.getTime() <= deadline).length;
    onTime += good;
    due += Date.now() > deadline ? panel.length : scorecards.length;
  }
  const accepted = offers.find((o) => o.status === 'ACCEPTED')?._count ?? 0;
  const decided = offers.reduce((sum, o) => sum + o._count, 0);
  const days = average(hires.map((h) => (h.signedAt - (h.application.job.approvedAt ?? h.application.job.createdAt)) / 86400000));
  return {
    funnel: [
      { label: 'Applied', count: count('SCREENING') },
      { label: 'Screened', count: count('INTERVIEW') },
      { label: 'Interviewed', count: count('CALIBRATION') },
      { label: 'Offered', count: count('OFFER') },
      { label: 'Hired', count: count('HIRED') }
    ],
    interviews: interviews.length,
    timeToHire: days === null ? null : Math.round(days),
    scorecardsOnTime: due ? Math.round((onTime / due) * 100) : null,
    candidateRating: ratings._avg.rating === null ? null : Math.round(ratings._avg.rating * 10) / 10,
    offerAcceptance: decided ? Math.round((accepted / decided) * 100) : null
  };
}