import { prisma } from '../../../db.js';
import { HttpError, audit, average, check, checkCompetencies, found, getMetrics, getSettings, moveStage } from '../../../helpers.js';
import { applicationScope, jobScope, presentCandidate, withCandidate } from './access.js';

const DAY = 86400000;
const ACTIVE = ['SOURCING', 'SCREENING', 'INTERVIEW', 'CALIBRATION', 'OFFER'];
const person = { select: { id: true, name: true, position: true } };

// ---- Dashboard ----
export async function getDashboard(user, query) {
  const { days = 30 } = check(query, { days: 'int:7-365?' });
  const from = new Date(Date.now() - days * DAY);
  const before = new Date(from - days * DAY);
  const jobs = jobScope(user);
  const settings = await getSettings();
  const jobsPosted = (gte, lt) => prisma.job.count({ where: { AND: [jobs, { approvedAt: { gte, lt } }] } });
  const now = new Date();
  const [current, previous, jobsNow, jobsBefore, recent, mentions] = await Promise.all([
    getMetrics(jobs, from),
    getMetrics(jobs, before, from),
    jobsPosted(from, now),
    jobsPosted(before, from),
    prisma.application.findMany({ where: { stage: { in: ACTIVE }, ...applicationScope(user) }, include: { ...withCandidate, job: true }, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.comment.findMany({ where: { body: { contains: `@${user.name}` }, job: jobs, authorId: { not: user.id } }, include: { author: person, job: { select: { id: true, title: true } } }, orderBy: { createdAt: 'desc' }, take: 3 })
  ]);
  const card = (label, value, last) => ({ label, value, change: last ? Math.round(((value - last) / last) * 100) : null });
  const step = (metrics, label) => metrics.funnel.find((f) => f.label === label).count;
  return {
    cards: [
      card('Jobs posted', jobsNow, jobsBefore),
      card('Applications', step(current, 'Applied'), step(previous, 'Applied')),
      card('Interviews', current.interviews, previous.interviews),
      card('Hires', step(current, 'Hired'), step(previous, 'Hired'))
    ],
    metrics: current,
    recent: recent.map((a) => ({ id: a.id, stage: a.stage, jobTitle: a.job.title, candidate: presentCandidate(a, settings) })),
    tasks: await getTasks(user, settings),
    mentions
  };
}

/** Things waiting for this person: replies, scorecards and approvals. */
async function getTasks(user, settings) {
  const soon = new Date(Date.now() + DAY);
  const jobs = jobScope(user);
  const manages = user.position !== 'INTERVIEWER';
  const [replies, interviews, offers, approvals, decisions] = await Promise.all([
    manages ? prisma.application.findMany({ where: { stage: 'SCREENING', slaDueAt: { lte: soon }, job: jobs }, include: { ...withCandidate, job: true } }) : [],
    prisma.interview.findMany({ where: { panel: { some: { id: user.id } }, scorecards: { none: { interviewerId: user.id } }, OR: [{ status: 'COMPLETED' }, { status: 'SCHEDULED', startsAt: { lte: new Date() } }], application: { stage: 'INTERVIEW' } }, include: { application: { include: withCandidate } } }),
    user.position === 'HIRING_MANAGER' ? prisma.offer.findMany({ where: { status: 'PENDING', application: { job: jobs } }, include: { application: { include: withCandidate } } }) : [],
    user.position === 'HIRING_MANAGER' ? prisma.job.findMany({ where: { AND: [jobs, { status: 'PENDING' }] } }) : [],
    user.position === 'HIRING_MANAGER' ? prisma.application.findMany({ where: { stage: 'CALIBRATION', job: jobs }, include: withCandidate }) : []
  ]);
  return [
    ...replies.map((a) => ({ text: `Reply to ${presentCandidate(a, settings).name}`, due: a.slaDueAt, link: `/hiringteam/screening/${a.id}` })),
    ...interviews.map((i) => ({ text: `Send your scorecard for ${i.application.candidate.name}`, due: new Date((i.startsAt ?? i.updatedAt).getTime() + i.minutes * 60000 + settings.scorecardSlaHours * 3600000), link: `/hiringteam/interviews/${i.id}` })),
    ...decisions.map((a) => ({ text: `Decide on ${a.candidate.name}`, due: null, link: `/hiringteam/candidates/${a.id}?tab=calibration` })),
    ...offers.map((o) => ({ text: `Approve the offer for ${o.application.candidate.name}`, due: null, link: `/hiringteam/offers/${o.applicationId}` })),
    ...approvals.map((j) => ({ text: `Approve the job ${j.title}`, due: null, link: `/hiringteam/jobs/${j.id}` }))
  ];
}

// ---- Jobs ----
export const listJobs = (user) =>
  prisma.job.findMany({
    where: jobScope(user),
    include: { recruiter: person, manager: person, _count: { select: { applications: { where: { stage: { in: ACTIVE } } } } } },
    orderBy: { createdAt: 'desc' }
  });

export async function getFormOptions() {
  const [team, templates] = await Promise.all([
    prisma.user.findMany({ where: { role: 'HIRING_TEAM', active: true }, select: { id: true, name: true, position: true, department: true }, orderBy: { name: 'asc' } }),
    prisma.rubricTemplate.findMany({ orderBy: { name: 'asc' } })
  ]);
  return { team, templates };
}

export async function getJob(user, id) {
  const job = found(await prisma.job.findFirst({
    where: { AND: [{ id }, jobScope(user)] },
    include: {
      recruiter: person, manager: person, panel: person, challenge: true,
      applications: { where: applicationScope(user), include: { ...withCandidate, offers: { orderBy: { version: 'desc' }, take: 1 } }, orderBy: { createdAt: 'desc' } },
      comments: { where: { applicationId: null }, include: { author: person }, orderBy: { createdAt: 'desc' } }
    }
  }));
  const settings = await getSettings();
  const { applications, ...rest } = job;
  const events = await prisma.auditLog.findMany({ where: { OR: [{ entityId: id }, { entityId: { in: applications.map((a) => a.id) } }], action: { notIn: ['PROFILE_VIEWED'] } }, orderBy: { createdAt: 'desc' }, take: 15 });
  const applicants = applications.map((a) => ({ id: a.id, stage: a.stage, offerStatus: a.offers[0]?.status, candidate: presentCandidate({ ...a, job }, settings) }));
  const nameOf = Object.fromEntries(applicants.map((a) => [a.id, a.candidate.name]));
  return { ...rest, applicants, activity: events.map((e) => ({ id: e.id, action: e.action, actorName: e.actorName, subject: nameOf[e.entityId] ?? null, detail: e.detail, createdAt: e.createdAt })) };
}

async function checkJob(user, body) {
  const data = check(body, { title: 'text:120', department: 'text:60', location: 'text:100', description: 'text:5000', salaryMin: 'int:1-2000000000', salaryMax: 'int:1-2000000000', openings: 'int:1-100', panelSize: 'int:1-6', videoPrompt: 'text:300?', managerId: 'text' });
  if (data.salaryMax < data.salaryMin) throw new HttpError(400, 'The highest salary must be above the lowest salary.');
  data.competencies = checkCompetencies(body.competencies);
  if (user.position === 'HIRING_MANAGER') data.managerId = user.id;
  const { panelIds } = check(body, { panelIds: 'list' });
  if (panelIds.length < data.panelSize) throw new HttpError(400, `Choose at least ${data.panelSize} interviewers for the panel.`);
  const team = await prisma.user.findMany({ where: { id: { in: [...panelIds, data.managerId].map(String) }, role: 'HIRING_TEAM', active: true } });
  if (!team.some((u) => u.id === data.managerId && u.position === 'HIRING_MANAGER')) throw new HttpError(400, 'Choose a hiring manager.');
  if (panelIds.some((id) => !team.some((u) => u.id === id))) throw new HttpError(400, 'One of the interviewers is no longer available.');
  const challenge = body.challenge ? check(body.challenge, { type: 'CODE|PRODUCT_TEARDOWN|DESIGN_CRITIQUE|CASE_STUDY', title: 'text:150', prompt: 'text:5000', minutes: 'int:10-240' }) : null;
  return { data, panel: panelIds.map((id) => ({ id })), challenge };
}

export async function createJob(user, body) {
  const { data, panel, challenge } = await checkJob(user, body);
  let recruiterId = user.id;
  if (user.position === 'HIRING_MANAGER') {
    ({ recruiterId } = check(body, { recruiterId: 'text' }));
    if (!(await prisma.user.findFirst({ where: { id: recruiterId, position: 'RECRUITER', active: true } }))) throw new HttpError(400, 'Choose a recruiter.');
  }
  const job = await prisma.job.create({ data: { ...data, recruiterId, panel: { connect: panel }, ...(challenge && { challenge: { create: challenge } }) } });
  await audit(user, 'JOB_CREATED', 'Job', job.id, job.title);
  return job;
}

export async function updateJob(user, id, body) {
  const current = found(await prisma.job.findFirst({ where: { AND: [{ id }, jobScope(user)] }, include: { challenge: true, _count: { select: { applications: true } } } }));
  if (current.status !== 'PENDING') throw new HttpError(400, 'Only jobs waiting for approval can be edited, so every candidate is judged by the same rules.');
  const { data, panel, challenge } = await checkJob(user, body);
  const job = await prisma.job.update({
    where: { id },
    data: {
      ...data,
      panel: { set: panel },
      challenge: challenge ? { upsert: { create: challenge, update: challenge } } : current.challenge ? { delete: true } : undefined
    }
  });
  await audit(user, 'JOB_UPDATED', 'Job', id, job.title);
  return job;
}

export async function approveJob(user, id) {
  const job = found(await prisma.job.findFirst({ where: { AND: [{ id, status: 'PENDING' }, jobScope(user)] } }));
  const updated = await prisma.job.update({ where: { id }, data: { status: 'OPEN', approvedAt: new Date() } });
  await audit(user, 'JOB_APPROVED', 'Job', id, `${job.title}: budget and scorecard signed off`);
  return updated;
}

export async function closeJob(user, id) {
  const job = found(await prisma.job.findFirst({ where: { AND: [{ id, status: { not: 'CLOSED' } }, jobScope(user)] } }));
  const updated = await prisma.job.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date() } });
  await audit(user, 'JOB_CLOSED', 'Job', id, job.title);
  return updated;
}

export async function addComment(user, jobId, body) {
  const { text, applicationId } = check(body, { text: 'text:2000', applicationId: 'text?' });
  if (applicationId) found(await prisma.application.findFirst({ where: { id: applicationId, jobId, ...applicationScope(user) } }));
  else found(await prisma.job.findFirst({ where: { AND: [{ id: jobId }, jobScope(user)] } }));
  return prisma.comment.create({ data: { jobId, applicationId: applicationId || null, authorId: user.id, body: text }, include: { author: person } });
}

// ---- Talent pool: past finalists and employees who agreed to be found again ----
export async function searchTalent(user, query) {
  const { jobId, search } = check(query, { jobId: 'text?', search: 'text:100?' });
  const settings = await getSettings();
  const job = jobId ? found(await prisma.job.findFirst({ where: { AND: [{ id: jobId }, jobScope(user)] } })) : null;
  const people = await prisma.user.findMany({
    where: {
      role: 'CANDIDATE', active: true,
      profile: { is: { erasedAt: null, OR: [{ internalEmployee: true }, { consentRediscovery: true }] } },
      OR: [{ profile: { is: { internalEmployee: true } } }, { applications: { some: { stage: 'REJECTED', scorecards: { some: {} } } } }],
      ...(job && { applications: { none: { jobId: job.id } } })
    },
    include: { profile: true, applications: { include: { job: { select: { title: true } }, scorecards: true } } }
  });
  const wanted = job ? `${job.title} ${job.description} ${job.competencies.map((c) => `${c.name} ${c.description}`).join(' ')}`.toLowerCase() : '';
  const needle = search?.toLowerCase();
  return people
    .map((candidate) => {
      const scores = candidate.applications.flatMap((a) => a.scorecards.flatMap((s) => s.ratings.map((r) => r.score)));
      const matched = candidate.profile.skills.filter((skill) => wanted.includes(skill.toLowerCase()));
      return {
        id: candidate.id,
        candidate: presentCandidate({ candidate, stage: 'SOURCING' }, settings),
        source: candidate.profile.internalEmployee ? 'Employee open to a move' : 'Past finalist',
        pastScore: average(scores) === null ? null : Math.round(average(scores) * 10) / 10,
        history: candidate.applications.filter((a) => a.scorecards.length).map((a) => a.job.title),
        matched,
        match: job && candidate.profile.skills.length ? Math.round((matched.length / candidate.profile.skills.length) * 100) : null
      };
    })
    .filter((p) => !needle || [p.candidate.name, p.candidate.headline, ...p.candidate.skills].join(' ').toLowerCase().includes(needle))
    .sort((a, b) => (b.match ?? 0) - (a.match ?? 0) || (b.pastScore ?? 0) - (a.pastScore ?? 0));
}

export async function inviteTalent(user, body) {
  const { candidateId, jobId } = check(body, { candidateId: 'text', jobId: 'text' });
  const job = found(await prisma.job.findFirst({ where: { AND: [{ id: jobId, status: 'OPEN' }, jobScope(user)] } }));
  if (!(await searchTalent(user, { jobId })).some((p) => p.id === candidateId)) throw new HttpError(400, 'This person cannot be invited to this job.');
  return prisma.$transaction(async (tx) => {
    const application = await tx.application.create({ data: { jobId: job.id, candidateId, stage: 'SOURCING' } });
    return moveStage(tx, application, 'SOURCING', user);
  });
}

