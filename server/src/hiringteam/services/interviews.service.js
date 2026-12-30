import { prisma } from '../../../db.js';
import { HttpError, audit, check, exclusive, found, getSettings, moveStage } from '../../../helpers.js';
import { applicationScope, withCandidate } from './access.js';

const HOUR = 3600000;
const person = { select: { id: true, name: true, position: true, department: true, weeklyInterviewCap: true } };
const include = { panel: person, scorecards: { select: { interviewerId: true, submittedAt: true } }, application: { include: { ...withCandidate, job: { include: { panel: person } } } } };

/** Load balancer: picks the panel members with the fewest interviews coming up. */
export async function createInterview(tx, application) {
  const team = await tx.user.findMany({
    where: { panelJobs: { some: { id: application.jobId } }, active: true },
    include: { _count: { select: { interviews: { where: { OR: [{ status: 'INVITED' }, { status: 'SCHEDULED', startsAt: { gte: new Date() } }] } } } } }
  });
  if (!team.length) throw new HttpError(400, 'This job has no active interviewers. Ask an admin to turn one on.');
  const panel = team.sort((a, b) => a._count.interviews / a.weeklyInterviewCap - b._count.interviews / b.weeklyInterviewCap).slice(0, application.job.panelSize);
  return tx.interview.create({ data: { applicationId: application.id, panel: { connect: panel.map(({ id }) => ({ id })) } } });
}

function present(interview, user) {
  const { application, scorecards, ...rest } = interview;
  const started = interview.status === 'COMPLETED' || (interview.status === 'SCHEDULED' && interview.startsAt <= new Date());
  return {
    ...rest,
    applicationId: application.id,
    stage: application.stage,
    candidate: { name: application.candidate.name, headline: application.candidate.profile.headline, skills: application.candidate.profile.skills },
    job: { id: application.job.id, title: application.job.title, competencies: application.job.competencies, panel: application.job.panel },
    submittedBy: scorecards.map((s) => s.interviewerId),
    onPanel: interview.panel.some((p) => p.id === user.id),
    scorecardOpen: started && application.stage === 'INTERVIEW'
  };
}

export async function listInterviews(user) {
  const rows = await prisma.interview.findMany({ where: { status: { not: 'CANCELLED' }, application: applicationScope(user) }, include, orderBy: { startsAt: { sort: 'desc', nulls: 'first' } } });
  const weekAhead = await prisma.interview.findMany({ where: { status: 'SCHEDULED', startsAt: { gte: new Date(), lt: new Date(Date.now() + 7 * 24 * HOUR) } }, select: { panel: { select: { id: true } } } });
  const team = [...new Map(rows.flatMap((r) => r.application.job.panel).concat(rows.flatMap((r) => r.panel)).map((p) => [p.id, p])).values()];
  return {
    interviews: rows.map((row) => present(row, user)),
    load: team.map((p) => ({ name: p.name, cap: p.weeklyInterviewCap, booked: weekAhead.filter((i) => i.panel.some((x) => x.id === p.id)).length }))
  };
}

const findInterview = async (user, id, db = prisma) => found(await db.interview.findFirst({ where: { id, status: { not: 'CANCELLED' }, application: applicationScope(user) }, include }));

export async function getInterview(user, id) {
  const interview = present(await findInterview(user, id), user);
  const mine = await prisma.scorecard.findUnique({ where: { interviewId_interviewerId: { interviewId: id, interviewerId: user.id } } });
  const peers = await prisma.scorecard.findMany({ where: { interviewId: id, interviewerId: { not: user.id } }, include: { interviewer: { select: { name: true } } } });
  return { ...interview, mine, peers: mine ? peers.map((p) => ({ name: p.interviewer.name, ratings: p.ratings })) : null };
}

export const updateInterview = (user, id, body) =>
  exclusive(async (tx) => {
    const { meetingLink, panelIds } = check(body, { meetingLink: 'text:500?', panelIds: 'list?' });
    const interview = await findInterview(user, id, tx);
    if (meetingLink && !/^https?:\/\//.test(meetingLink)) throw new HttpError(400, 'The meeting link must start with https://');
    const data = meetingLink === undefined ? {} : { meetingLink };
    if (panelIds) {
      if (interview.status !== 'INVITED') throw new HttpError(400, 'The panel can only change before the candidate picks a time.');
      const allowed = interview.application.job.panel.map((p) => p.id);
      if (!panelIds.length || panelIds.some((p) => !allowed.includes(p))) throw new HttpError(400, 'Choose interviewers from this job’s panel.');
      data.panel = { set: panelIds.map((p) => ({ id: p })) };
    }
    await tx.interview.update({ where: { id }, data });
    await audit(user, 'INTERVIEW_UPDATED', 'Application', interview.applicationId, '', tx);
    return { ok: true };
  });

export const completeInterview = (user, id) =>
  exclusive(async (tx) => {
    const interview = await findInterview(user, id, tx);
    if (interview.status !== 'SCHEDULED') throw new HttpError(400, 'Only a booked interview can be marked as done.');
    // Done earlier than planned: the scorecard clock starts now.
    const startsAt = interview.startsAt > new Date() ? new Date(Date.now() - interview.minutes * 60000) : interview.startsAt;
    await tx.interview.update({ where: { id }, data: { status: 'COMPLETED', startsAt } });
    await audit(user, 'INTERVIEW_COMPLETED', 'Application', interview.applicationId, '', tx);
    return { ok: true };
  });

export const submitScorecard = (user, id, body) =>
  exclusive(async (tx) => {
    const { ratings } = check(body, { ratings: 'list' });
    const interview = await findInterview(user, id, tx);
    const view = present(interview, user);
    if (!view.onPanel) throw new HttpError(403, 'You are not on this interview panel.');
    if (view.submittedBy.includes(user.id)) throw new HttpError(409, 'You already sent this scorecard. It cannot be changed.');
    if (!view.scorecardOpen) throw new HttpError(400, 'The scorecard opens when the interview starts.');
    const clean = view.job.competencies.map(({ name }) => {
      const rating = ratings.find((r) => r?.name === name);
      if (!rating) throw new HttpError(400, `Please rate ${name}.`);
      const { score, evidence } = check(rating, { score: 'int:1-4', evidence: 'text:2000?' });
      if (!evidence || evidence.length < 10) throw new HttpError(400, `Write the evidence for ${name} (at least 10 characters).`);
      return { name, score, evidence };
    });
    await tx.scorecard.create({ data: { interviewId: id, applicationId: interview.applicationId, interviewerId: user.id, ratings: clean } });
    await audit(user, 'SCORECARD_SUBMITTED', 'Application', interview.applicationId, '', tx);
    // The last scorecard moves the candidate to calibration.
    if (view.submittedBy.length + 1 >= interview.panel.length) {
      await tx.interview.update({ where: { id }, data: { status: 'COMPLETED' } });
      await moveStage(tx, interview.application, 'CALIBRATION', user);
    }
    return { ok: true };
  });

// ---- Free times for candidates ----
function zonedTime(year, month, day, hour, timeZone) {
  const guess = Date.UTC(year, month, day, hour);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(guess).map((p) => [p.type, Number(p.value)]));
  return new Date(guess - (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - guess));
}

const weekKey = (date, timeZone) => {
  const local = new Date(date.toLocaleString('en-US', { timeZone }));
  local.setDate(local.getDate() - ((local.getDay() + 6) % 7));
  return local.toDateString();
};

/** Weekday times from 10:00 to 17:00 in the next two weeks when the whole panel is free, with a break around each interview and nobody over their weekly limit. */
export async function freeSlots(db, interview) {
  const { timezone, bufferMinutes } = await getSettings(db);
  const booked = await db.interview.findMany({
    where: { id: { not: interview.id }, status: { in: ['SCHEDULED', 'COMPLETED'] }, startsAt: { gte: new Date(Date.now() - 7 * 24 * HOUR) }, panel: { some: { id: { in: interview.panel.map((p) => p.id) } } } },
    select: { startsAt: true, minutes: true, panel: { select: { id: true } } }
  });
  const slots = [];
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: timezone }));
  for (let ahead = 1; ahead <= 14; ahead++) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + ahead);
    if (day.getDay() % 6 === 0) continue;
    for (let hour = 10; hour < 17; hour++) {
      const start = zonedTime(day.getFullYear(), day.getMonth(), day.getDate(), hour, timezone);
      const end = start.getTime() + interview.minutes * 60000;
      const free = interview.panel.every((member) => {
        const theirs = booked.filter((b) => b.panel.some((p) => p.id === member.id));
        const clash = theirs.some((b) => start.getTime() < b.startsAt.getTime() + (b.minutes + bufferMinutes) * 60000 && end + bufferMinutes * 60000 > b.startsAt.getTime());
        const thisWeek = theirs.filter((b) => weekKey(b.startsAt, timezone) === weekKey(start, timezone)).length;
        return !clash && thisWeek < member.weeklyInterviewCap;
      });
      if (free) slots.push(start);
    }
  }
  return slots;
}
