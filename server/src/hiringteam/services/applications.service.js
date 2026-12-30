import { prisma } from '../../../db.js';
import { HttpError, audit, average, check, exclusive, found, getSettings, moveStage } from '../../../helpers.js';
import { applicationScope, isBlind, jobScope, loadApplication, manageScope, presentCandidate, redact, withCandidate } from './access.js';
import { createInterview } from './interviews.service.js';

const ACTIVE = ['SOURCING', 'SCREENING', 'INTERVIEW', 'CALIBRATION', 'OFFER'];
const person = { select: { id: true, name: true, position: true } };

/** Compares scorecards one competency at a time. A gap of 2 points or more needs a discussion. */
export function compareScores(competencies, scorecards) {
  return competencies.map(({ name, description }) => {
    const ratings = scorecards.map((card) => ({ interviewer: card.interviewer.name, ...card.ratings.find((r) => r.name === name) }));
    const scores = ratings.map((r) => r.score);
    const gap = scores.length ? Math.max(...scores) - Math.min(...scores) : 0;
    return { name, description, ratings, average: average(scores), gap, discuss: gap >= 2 };
  });
}

/** Interviewers never see other scores before sending their own. Others see them once the whole panel is done. */
function canSeeScores(user, application) {
  const interview = application.interviews.find((i) => i.status !== 'CANCELLED');
  if (!interview) return true;
  if (interview.panel.some((p) => p.id === user.id)) return interview.scorecards.some((s) => s.interviewerId === user.id);
  return interview.scorecards.length >= interview.panel.length;
}

const withProgress = {
  submission: true,
  job: { include: { challenge: true } },
  interviews: { where: { status: { not: 'CANCELLED' } }, include: { panel: person, scorecards: { include: { interviewer: person } } } },
  offers: { orderBy: { version: 'desc' } }
};

function cardNote(application, settings) {
  const { stage, submission, job, slaDueAt } = application;
  const interview = application.interviews[0];
  const note = (text, urgent = false) => ({ text, urgent });
  if (stage === 'SOURCING') return note(application.candidate.profile.internalEmployee ? 'Internal move, invited' : 'Past finalist, invited');
  if (stage === 'SCREENING') {
    if (job.challenge && !submission) return note('Challenge not started');
    if (job.challenge && !submission.submittedAt) return note('Challenge in progress');
    const days = Math.ceil((slaDueAt - Date.now()) / 86400000);
    if (days < 0) return note('Reply overdue', true);
    return days <= 1 ? note('Reply due today', true) : note(`Reply in ${days} days`);
  }
  if (stage === 'INTERVIEW') {
    if (!interview || interview.status === 'INVITED') return note('Choosing a time');
    const started = interview.status === 'COMPLETED' || interview.startsAt <= new Date();
    if (!started) return note(interview.startsAt.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: settings.timezone }));
    return note(`${interview.scorecards.length} of ${interview.panel.length} scorecards in`, interview.scorecards.length < interview.panel.length);
  }
  if (stage === 'CALIBRATION') {
    const gaps = compareScores(job.competencies, interview?.scorecards ?? []).filter((c) => c.discuss).length;
    return gaps ? note(`${gaps} to discuss`, true) : note('Panel agrees');
  }
  const labels = { PENDING: 'Waiting for approval', APPROVED: 'Ready to send', SENT: 'Waiting for signature', COUNTERED: 'Candidate replied' };
  const offer = application.offers[0];
  return offer ? note(labels[offer.status] ?? offer.status.toLowerCase(), offer.status === 'COUNTERED') : note('Offer to write', true);
}

export async function getPipeline(user, query) {
  const { jobId } = check(query, { jobId: 'text?' });
  const settings = await getSettings();
  const applications = await prisma.application.findMany({
    where: { AND: [applicationScope(user), { stage: { in: ACTIVE } }, jobId ? { jobId } : {}] },
    include: { ...withCandidate, ...withProgress, video: { select: { transcript: true } } },
    orderBy: [{ slaDueAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }]
  });
  const jobs = await prisma.job.findMany({ where: jobScope(user), select: { id: true, title: true, status: true, approvedAt: true }, orderBy: { createdAt: 'desc' } });
  return {
    jobs,
    applications: applications.map((a) => ({
      id: a.id, stage: a.stage, jobId: a.jobId, jobTitle: a.job.title, interviewId: a.interviews[0]?.id,
      candidate: presentCandidate(a, settings),
      transcript: isBlind(a.stage, settings) ? '' : a.video?.transcript ?? '',
      note: cardNote(a, settings)
    }))
  };
}

export async function getApplication(user, id) {
  const settings = await getSettings();
  const application = found(await loadApplication(user, id, { ...withProgress, events: { orderBy: { createdAt: 'asc' } }, video: { select: { id: true, transcript: true } }, comments: { include: { author: person }, orderBy: { createdAt: 'desc' } } }));
  await audit(user, 'PROFILE_VIEWED', 'Application', id, application.candidate.profile.token);
  const blind = isBlind(application.stage, settings);
  const visible = canSeeScores(user, application);
  const interview = application.interviews[0];
  const scorecards = visible ? interview?.scorecards ?? [] : [];
  const comparison = compareScores(application.job.competencies, scorecards);
  const all = scorecards.flatMap((s) => s.ratings.map((r) => r.score));
  const hideOffer = user.position === 'INTERVIEWER';
  return {
    id, stage: application.stage, slaDueAt: application.slaDueAt, createdAt: application.createdAt, feedback: application.feedback,
    decision: application.decision, decisionReason: application.decisionReason, decidedAt: application.decidedAt,
    job: { id: application.job.id, title: application.job.title, competencies: application.job.competencies, challenge: application.job.challenge },
    candidate: presentCandidate(application, settings),
    submission: application.submission && { ...application.submission, answer: blind ? hideIdentity(application.submission.answer, application) : application.submission.answer, note: blind ? redact(application.submission.note, application.candidate) : application.submission.note },
    screeningRatings: visible ? application.screeningRatings ?? [] : [],
    video: blind ? null : application.video,
    interview: interview && { id: interview.id, status: interview.status, startsAt: interview.startsAt, panel: interview.panel, submitted: interview.scorecards.length },
    scoresHidden: !visible,
    comparison,
    overall: all.length ? Math.round((average(all) / 4) * 100) : null,
    offer: hideOffer ? null : application.offers[0] ?? null,
    // Notes from others could sway an interviewer, so they wait too.
    comments: visible ? application.comments : application.comments.filter((c) => c.authorId === user.id),
    events: application.events
  };
}

// Code answers keep their wording, so only names and contact details are hidden.
const hideIdentity = (text, { candidate }) =>
  candidate.name.split(/\s+/).filter((p) => p.length > 2).reduce((out, part) => out.replace(new RegExp(`\\b${part.replace(/\W/g, '')}\\b`, 'gi'), '[hidden]'), text).replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}/gi, '[hidden]');

export async function saveScreening(user, id, body) {
  const application = found(await loadApplication(user, id));
  if (application.stage !== 'SCREENING') throw new HttpError(400, 'This candidate has already left screening.');
  const { ratings } = check(body, { ratings: 'list' });
  const clean = application.job.competencies.map(({ name }) => {
    const rating = ratings.find((r) => r?.name === name);
    if (!rating) throw new HttpError(400, `Please rate ${name}.`);
    return { name, score: check(rating, { score: 'int:1-4' }).score };
  });
  await prisma.application.update({ where: { id }, data: { screeningRatings: clean } });
  await audit(user, 'SCREENING_RATED', 'Application', id);
  return { ratings: clean };
}

export const advance = (user, id) =>
  exclusive(async (tx) => {
    const application = found(await tx.application.findFirst({ where: { id, ...manageScope(user) }, include: { ...withCandidate, submission: true, job: { include: { challenge: true, panel: true } } } }));
    if (application.stage !== 'SCREENING') throw new HttpError(400, 'This candidate has already left screening.');
    if (application.job.challenge && !application.submission?.submittedAt) throw new HttpError(400, 'The candidate has not sent the challenge yet.');
    if (!application.screeningRatings) throw new HttpError(400, 'Rate the candidate before moving them forward.');
    await createInterview(tx, application);
    await audit(user, 'IDENTITY_REVEALED', 'Application', id, application.candidate.profile.token, tx);
    await moveStage(tx, application, 'INTERVIEW', user);
    return { ok: true };
  });

export async function reject(user, id, body) {
  const { feedback } = check(body, { feedback: 'text:2000' });
  return exclusive(async (tx) => {
    const application = found(await tx.application.findFirst({ where: { id, ...manageScope(user) } }));
    if (!ACTIVE.includes(application.stage)) throw new HttpError(400, 'This application is already closed.');
    if (application.stage === 'CALIBRATION' && user.position !== 'HIRING_MANAGER') throw new HttpError(403, 'At this stage the hiring manager decides.');
    await tx.interview.updateMany({ where: { applicationId: id, status: { in: ['INVITED', 'SCHEDULED'] } }, data: { status: 'CANCELLED' } });
    await tx.offer.updateMany({ where: { applicationId: id, status: { in: ['PENDING', 'APPROVED', 'SENT', 'COUNTERED'] } }, data: { status: 'REPLACED' } });
    await moveStage(tx, application, 'REJECTED', user, { feedback });
    return { ok: true };
  });
}

/** Go or No-go. Only the hiring manager decides, and always with a reason. */
export async function decide(user, id, body) {
  const { decision, reason, feedback } = check(body, { decision: 'GO|NO_GO', reason: 'text:2000', feedback: 'text:2000?' });
  if (decision === 'NO_GO' && !feedback) throw new HttpError(400, 'Write a short message for the candidate.');
  return exclusive(async (tx) => {
    const application = found(await tx.application.findFirst({ where: { id, ...manageScope(user) } }));
    if (application.stage !== 'CALIBRATION') throw new HttpError(400, 'This candidate is not waiting for a decision.');
    await audit(user, decision === 'GO' ? 'DECISION_GO' : 'DECISION_NO_GO', 'Application', id, '', tx);
    const data = { decision, decisionReason: reason, decidedAt: new Date(), ...(decision === 'NO_GO' && { feedback }) };
    await moveStage(tx, application, decision === 'GO' ? 'OFFER' : 'REJECTED', user, data);
    return { ok: true };
  });
}

export async function getVideo(user, id) {
  const application = found(await loadApplication(user, id, { video: true }));
  if (isBlind(application.stage, await getSettings())) throw new HttpError(403, 'Videos open after blind screening.');
  return found(application.video);
}

// ---- Messages ----
export async function listThreads(user) {
  const settings = await getSettings();
  const applications = await prisma.application.findMany({
    where: { ...applicationScope(user), messages: { some: {} } },
    include: { ...withCandidate, job: { select: { title: true } }, messages: { orderBy: { createdAt: 'desc' }, take: 1 }, _count: { select: { messages: { where: { readAt: null, sender: { role: 'CANDIDATE' } } } } } }
  });
  return applications
    .map((a) => ({ id: a.id, stage: a.stage, name: presentCandidate(a, settings).name, jobTitle: a.job.title, unread: a._count.messages, last: showMessage(a.messages[0], a, settings) }))
    .sort((a, b) => b.last.createdAt - a.last.createdAt);
}

const showMessage = (message, application, settings) => ({
  id: message.id,
  createdAt: message.createdAt,
  from: !message.senderId ? 'Automatic update' : message.senderId === application.candidateId ? presentCandidate(application, settings).name : message.sender?.name ?? 'Hiring team',
  mine: Boolean(message.senderId) && message.senderId !== application.candidateId,
  automatic: !message.senderId,
  body: message.senderId === application.candidateId && isBlind(application.stage, settings) ? redact(message.body, application.candidate) : message.body
});

export async function getThread(user, id) {
  const settings = await getSettings();
  const application = found(await loadApplication(user, id, { messages: { include: { sender: { select: { name: true } } }, orderBy: { createdAt: 'asc' } } }));
  await prisma.message.updateMany({ where: { applicationId: id, senderId: application.candidateId, readAt: null }, data: { readAt: new Date() } });
  return application.messages.map((m) => showMessage(m, application, settings));
}

export async function sendMessage(user, id, body) {
  const { text } = check(body, { text: 'text:3000' });
  const application = found(await loadApplication(user, id));
  if (application.candidate.profile.erasedAt) throw new HttpError(400, 'This candidate’s data was deleted.');
  await prisma.message.create({ data: { applicationId: id, senderId: user.id, body: text } });
}
