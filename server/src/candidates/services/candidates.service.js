import bcrypt from 'bcrypt';
import { prisma } from '../../../db.js';
import { createSession, hashPassword } from '../../../auth.js';
import { HttpError, addBusinessDays, audit, check, eraseCandidate, exclusive, found, getSettings, moveStage, newCandidateToken } from '../../../helpers.js';
import { freeSlots } from '../../hiringteam/services/interviews.service.js';

const OPEN_STAGES = ['SOURCING', 'SCREENING', 'INTERVIEW', 'CALIBRATION', 'OFFER'];
const CLOSED_STAGES = ['HIRED', 'REJECTED', 'WITHDRAWN'];
const publicJob = { id: true, title: true, department: true, location: true, description: true, salaryMin: true, salaryMax: true, openings: true, approvedAt: true, videoPrompt: true, competencies: true, challenge: { select: { title: true, type: true, minutes: true } } };

// ---- Account and profile ----
export async function register(body) {
  const data = check(body, { name: 'text:100', email: 'email' });
  const passwordHash = await hashPassword(body.password);
  if (await prisma.user.findUnique({ where: { email: data.email } })) throw new HttpError(409, 'This email already has an account. Sign in instead.');
  const user = await prisma.user.create({ data: { ...data, passwordHash, role: 'CANDIDATE', profile: { create: { token: newCandidateToken() } } } });
  await audit(user, 'CANDIDATE_REGISTERED', 'User', user.id);
  return createSession(user);
}

export const getProfile = async (user) => ({ name: user.name, email: user.email, ...(await prisma.candidateProfile.findUnique({ where: { userId: user.id } })) });

export async function updateProfile(user, body) {
  const { name, ...data } = check(body, { name: 'text:100', headline: 'text:120', summary: 'text:3000', experienceYears: 'int:0-60', phone: 'text:30?', address: 'text:200?', gender: 'text:30?', graduationYear: 'int:1950-2040?', portfolioUrl: 'text:300?', consentRediscovery: 'bool', internalEmployee: 'bool' });
  if (data.portfolioUrl && !/^https?:\/\//.test(data.portfolioUrl)) throw new HttpError(400, 'The portfolio link must start with https://');
  const { skills } = check(body, { skills: 'list' });
  data.skills = [...new Set(skills.map((s) => String(s).trim().slice(0, 40)).filter(Boolean))].slice(0, 20);
  if (!data.skills.length) throw new HttpError(400, 'Add at least one skill.');
  await prisma.user.update({ where: { id: user.id }, data: { name, profile: { update: data } } });
  await audit(user, 'PROFILE_UPDATED', 'User', user.id);
  return getProfile({ ...user, name });
}

export async function eraseMe(user, body) {
  const { password } = check(body, { password: 'text:200' });
  if (!(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(400, 'Your password is wrong.');
  await eraseCandidate(user.id, user);
}

// ---- Jobs ----
export async function listJobs(query) {
  const { search } = check(query, { search: 'text:100?' });
  const contains = { contains: search, mode: 'insensitive' };
  return prisma.job.findMany({ where: { status: 'OPEN', ...(search && { OR: [{ title: contains }, { department: contains }, { location: contains }, { description: contains }] }) }, select: publicJob, orderBy: { approvedAt: 'desc' } });
}

export const getJob = async (id) => found(await prisma.job.findFirst({ where: { id, status: 'OPEN' }, select: publicJob }));

const replyBy = async (db) => addBusinessDays(new Date(), (await getSettings(db)).screeningSlaDays);

export const apply = (user, jobId) =>
  exclusive(async (tx) => {
    const job = found(await tx.job.findFirst({ where: { id: jobId, status: 'OPEN' }, include: { challenge: true } }));
    const profile = await tx.candidateProfile.findUnique({ where: { userId: user.id } });
    if (!profile.skills.length || !profile.summary) throw new HttpError(400, 'Finish your profile first. Reviewers read your skills and summary.');
    if (await tx.application.findUnique({ where: { jobId_candidateId: { jobId, candidateId: user.id } } })) throw new HttpError(409, 'You already applied for this job.');
    const application = await tx.application.create({ data: { jobId, candidateId: user.id } });
    await moveStage(tx, application, 'SCREENING', user, { slaDueAt: job.challenge ? null : await replyBy(tx) });
    return { id: application.id };
  });

// ---- Applications ----
const include = {
  job: { select: { ...publicJob, id: true, status: true } },
  submission: true,
  video: { select: { transcript: true, createdAt: true } },
  events: { orderBy: { createdAt: 'asc' } },
  interviews: { where: { status: { not: 'CANCELLED' } }, include: { panel: { select: { id: true, name: true, position: true, department: true, weeklyInterviewCap: true } } } },
  offers: { where: { status: { in: ['SENT', 'COUNTERED', 'ACCEPTED', 'DECLINED'] } }, orderBy: { version: 'desc' }, take: 1 }
};

/** The tracker: what is done, what is happening now and what comes next. */
function buildSteps({ stage, events, job, submission, interviews, offers }) {
  const at = (name) => events.find((e) => e.stage === name)?.createdAt;
  const order = ['SCREENING', 'INTERVIEW', 'CALIBRATION', 'OFFER', 'HIRED'];
  const reached = Math.max(...events.map((e) => order.indexOf(e.stage)), -1);
  const interview = interviews[0];
  const skillsDone = job.challenge ? Boolean(submission?.submittedAt) : reached >= 1;
  const steps = [
    { label: 'Application submitted', done: reached >= 0, date: at('SCREENING') },
    { label: job.challenge ? 'Skill challenge' : 'Skills review', done: skillsDone, date: job.challenge ? submission?.submittedAt : at('INTERVIEW') },
    { label: 'Interview', done: reached >= 2, date: interview?.startsAt },
    { label: 'Offer', done: reached >= 4, date: offers[0]?.sentAt }
  ];
  const closed = ['REJECTED', 'WITHDRAWN'].includes(stage);
  const current = closed ? -1 : steps.findIndex((s) => !s.done);
  return steps.map((step, i) => ({ ...step, current: i === current }));
}

function present(application) {
  const { interviews, offers, events, ...rest } = application;
  const interview = interviews[0];
  return {
    id: rest.id, stage: rest.stage, statusToken: rest.statusToken, slaDueAt: rest.slaDueAt, feedback: rest.feedback, rating: rest.rating, createdAt: rest.createdAt,
    job: rest.job, submission: rest.submission, video: rest.video,
    steps: buildSteps(application),
    interview: interview && { id: interview.id, status: interview.status, startsAt: interview.startsAt, minutes: interview.minutes, meetingLink: interview.meetingLink, panel: interview.panel.map(({ name, position, department }) => ({ name, position, department })) },
    offer: offers[0] ?? null
  };
}

export const listApplications = async (user) => (await prisma.application.findMany({ where: { candidateId: user.id }, include, orderBy: { updatedAt: 'desc' } })).map(present);

const mine = async (user, id, extra = {}, db = prisma) => found(await db.application.findFirst({ where: { id, candidateId: user.id }, include: { ...include, ...extra } }));

/** The status link works without signing in, so it never shows a name or offer amounts. */
export async function getStatus(statusToken) {
  const application = found(await prisma.application.findUnique({ where: { statusToken }, include }));
  const { id, stage, slaDueAt, job, steps, interview } = present(application);
  return { id, stage, slaDueAt, job: { title: job.title, location: job.location }, steps, interview: interview && { status: interview.status, startsAt: interview.startsAt, panel: interview.panel } };
}

export const answerInvitation = (user, id, body) =>
  exclusive(async (tx) => {
    const { accept } = check(body, { accept: 'bool' });
    const application = await mine(user, id, {}, tx);
    if (application.stage !== 'SOURCING') throw new HttpError(400, 'You already answered this invitation.');
    await moveStage(tx, application, accept ? 'SCREENING' : 'WITHDRAWN', user, accept && !application.job.challenge ? { slaDueAt: await replyBy(tx) } : {});
    return { ok: true };
  });

export const withdraw = (user, id) =>
  exclusive(async (tx) => {
    const application = await mine(user, id, {}, tx);
    if (!OPEN_STAGES.includes(application.stage)) throw new HttpError(400, 'This application is already closed.');
    await tx.interview.updateMany({ where: { applicationId: id, status: { in: ['INVITED', 'SCHEDULED'] } }, data: { status: 'CANCELLED' } });
    await tx.offer.updateMany({ where: { applicationId: id, status: { in: ['SENT', 'COUNTERED'] } }, data: { status: 'DECLINED' } });
    await tx.offer.updateMany({ where: { applicationId: id, status: { in: ['PENDING', 'APPROVED'] } }, data: { status: 'REPLACED' } });
    await moveStage(tx, application, 'WITHDRAWN', user);
    return { ok: true };
  });

export async function rate(user, id, body) {
  const { rating } = check(body, { rating: 'int:1-5' });
  const application = await mine(user, id);
  if (!CLOSED_STAGES.includes(application.stage)) throw new HttpError(400, 'You can rate the process when it ends.');
  await prisma.application.update({ where: { id }, data: { rating } });
}

// ---- Challenge ----
const GRACE = 60000; // one extra minute for slow connections

export async function getChallenge(user, id) {
  const application = await mine(user, id);
  const challenge = found(await prisma.challenge.findUnique({ where: { jobId: application.jobId } }));
  const { submission } = application;
  // The question stays hidden until the timer starts.
  return { stage: application.stage, jobTitle: application.job.title, videoPrompt: application.job.videoPrompt, video: application.video, challenge: { ...challenge, prompt: submission ? challenge.prompt : null }, submission, endsAt: submission && new Date(submission.startedAt.getTime() + challenge.minutes * 60000) };
}

export async function startChallenge(user, id) {
  const application = await mine(user, id);
  if (application.stage !== 'SCREENING' || !application.job.challenge) throw new HttpError(400, 'This challenge is not open.');
  if (!application.submission) await prisma.submission.create({ data: { applicationId: id } });
  return getChallenge(user, id);
}

export async function saveAnswer(user, id, body, submit) {
  const { answer, note } = check(body, { answer: submit ? 'text:20000' : 'text:20000?', note: 'text:2000?' });
  return exclusive(async (tx) => {
    const application = await mine(user, id, {}, tx);
    const { submission } = application;
    if (application.stage !== 'SCREENING' || !submission) throw new HttpError(400, 'Start the challenge first.');
    if (submission.submittedAt) throw new HttpError(409, 'You already sent your answer.');
    const late = Date.now() > submission.startedAt.getTime() + application.job.challenge.minutes * 60000 + GRACE;
    if (late && !submit) throw new HttpError(400, 'Time is up. Send your last saved answer.');
    // After the time limit only the last saved answer counts.
    const data = late ? {} : { answer: answer ?? '', note: note ?? '' };
    if (late && !submission.answer) data.answer = '(No answer was saved in time.)';
    if (submit) data.submittedAt = new Date();
    await tx.submission.update({ where: { applicationId: id }, data });
    if (submit) {
      await tx.application.update({ where: { id }, data: { slaDueAt: await replyBy(tx) } });
      await tx.message.create({ data: { applicationId: id, body: 'We have your challenge answer. The team will reply by the date on your tracker.' } });
      await audit(user, 'CHALLENGE_SUBMITTED', 'Application', id, '', tx);
    }
    return { ok: true };
  });
}

// ---- Optional video introduction ----
export async function saveVideo(user, id, file, type) {
  const application = await mine(user, id);
  if (!application.job.videoPrompt || !OPEN_STAGES.includes(application.stage)) throw new HttpError(400, 'This job is not collecting videos.');
  const mimeType = (type ?? '').split(';')[0];
  if (!['video/webm', 'video/mp4'].includes(mimeType) || !Buffer.isBuffer(file) || !file.length) throw new HttpError(400, 'Record a video first.');
  await prisma.videoIntro.upsert({ where: { applicationId: id }, create: { applicationId: id, data: file, mimeType }, update: { data: file, mimeType, transcript: '' } });
}

export async function saveTranscript(user, id, body) {
  const { transcript } = check(body, { transcript: 'text:3000' });
  await mine(user, id);
  await prisma.videoIntro.update({ where: { applicationId: id }, data: { transcript } });
}

export async function deleteVideo(user, id) {
  await mine(user, id);
  await prisma.videoIntro.deleteMany({ where: { applicationId: id } });
}

// ---- Interview times ----
const openInterview = (application) => {
  const interview = application.interviews[0];
  if (application.stage !== 'INTERVIEW' || !interview || interview.status === 'COMPLETED' || (interview.startsAt && interview.startsAt <= new Date())) throw new HttpError(400, 'There is no interview to book.');
  return interview;
};

export async function getSlots(user, id) {
  return freeSlots(prisma, openInterview(await mine(user, id)));
}

export const bookSlot = (user, id, body) =>
  exclusive(async (tx) => {
    const { startsAt } = check(body, { startsAt: 'date' });
    const interview = openInterview(await mine(user, id, {}, tx));
    if (!(await freeSlots(tx, interview)).some((slot) => slot.getTime() === startsAt.getTime())) throw new HttpError(409, 'That time was just taken. Please pick another.');
    await tx.interview.update({ where: { id: interview.id }, data: { startsAt, status: 'SCHEDULED' } });
    await tx.message.create({ data: { applicationId: id, body: 'Your interview time is confirmed. You can see it, or change it, on the Interviews page.' } });
    await audit(user, interview.startsAt ? 'INTERVIEW_MOVED' : 'INTERVIEW_BOOKED', 'Application', id, '', tx);
    return { ok: true };
  });

// ---- Offers ----
export const answerOffer = (user, id, body) =>
  exclusive(async (tx) => {
    const { answer, signedName, comment } = check(body, { answer: 'ACCEPT|DECLINE|COUNTER', signedName: 'text:100?', comment: 'text:2000?' });
    const application = await mine(user, id, { offers: { orderBy: { version: 'desc' }, take: 1 } }, tx);
    const offer = application.offers[0];
    if (application.stage !== 'OFFER' || !['SENT', 'COUNTERED'].includes(offer?.status)) throw new HttpError(400, 'This offer is not open for an answer.');
    if (answer === 'ACCEPT') {
      if (signedName?.toLowerCase() !== user.name.toLowerCase()) throw new HttpError(400, `To sign, type your full name exactly: ${user.name}`);
      await tx.offer.update({ where: { id: offer.id }, data: { status: 'ACCEPTED', signedName, signedAt: new Date() } });
      await audit(user, 'OFFER_SIGNED', 'Application', id, `Version ${offer.version}`, tx);
      await moveStage(tx, application, 'HIRED', user);
    } else if (answer === 'DECLINE') {
      await tx.offer.update({ where: { id: offer.id }, data: { status: 'DECLINED', counterComment: comment ?? '' } });
      await audit(user, 'OFFER_DECLINED', 'Application', id, `Version ${offer.version}`, tx);
      await moveStage(tx, application, 'WITHDRAWN', user);
    } else {
      if (!comment) throw new HttpError(400, 'Write what you would like to change.');
      await tx.offer.update({ where: { id: offer.id }, data: { status: 'COUNTERED', counterComment: comment } });
      await tx.message.create({ data: { applicationId: id, senderId: user.id, body: `About the offer: ${comment}` } });
      await audit(user, 'OFFER_COUNTERED', 'Application', id, `Version ${offer.version}`, tx);
    }
    return { ok: true };
  });

// ---- Messages ----
const showMessage = (message, user) => ({ id: message.id, body: message.body, createdAt: message.createdAt, automatic: !message.senderId, mine: message.senderId === user.id, from: message.senderId ? message.sender?.name : 'Automatic update' });
const fromTeam = (user) => ({ readAt: null, OR: [{ senderId: null }, { senderId: { not: user.id } }] });

export async function listThreads(user) {
  const rows = await prisma.application.findMany({ where: { candidateId: user.id, messages: { some: {} } }, include: { job: { select: { title: true } }, messages: { orderBy: { createdAt: 'desc' }, take: 1, include: { sender: { select: { name: true } } } }, _count: { select: { messages: { where: fromTeam(user) } } } } });
  return rows.map((a) => ({ id: a.id, stage: a.stage, name: a.job.title, unread: a._count.messages, last: showMessage(a.messages[0], user) })).sort((a, b) => b.last.createdAt - a.last.createdAt);
}

export async function getThread(user, id) {
  const { messages } = await mine(user, id, { messages: { orderBy: { createdAt: 'asc' }, include: { sender: { select: { name: true } } } } });
  await prisma.message.updateMany({ where: { applicationId: id, ...fromTeam(user) }, data: { readAt: new Date() } });
  return messages.map((m) => showMessage(m, user));
}

export async function sendMessage(user, id, body) {
  const { text } = check(body, { text: 'text:3000' });
  await mine(user, id);
  await prisma.message.create({ data: { applicationId: id, senderId: user.id, body: text } });
}
