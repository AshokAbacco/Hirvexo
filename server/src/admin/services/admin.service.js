import { prisma } from '../../../db.js';
import { hashPassword } from '../../../auth.js';
import { HttpError, audit, check, checkCompetencies, eraseCandidate, found, getMetrics, getSettings } from '../../../helpers.js';

const DAY = 86400000;
const userFields = { id: true, name: true, email: true, role: true, position: true, department: true, weeklyInterviewCap: true, active: true, createdAt: true, profile: { select: { token: true, erasedAt: true } } };

// ---- Overview and analytics ----
export async function getOverview() {
  const [metrics, openJobs, pendingJobs, activeCandidates, teamMembers, auditLog, enquiries] = await Promise.all([
    getMetrics({}, new Date(Date.now() - 90 * DAY)),
    prisma.job.count({ where: { status: 'OPEN' } }),
    prisma.job.count({ where: { status: 'PENDING' } }),
    prisma.application.count({ where: { stage: { in: ['SOURCING', 'SCREENING', 'INTERVIEW', 'CALIBRATION', 'OFFER'] } } }),
    prisma.user.count({ where: { role: 'HIRING_TEAM', active: true } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 6 }),
    prisma.enquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 5 })
  ]);
  return { metrics, openJobs, pendingJobs, activeCandidates, teamMembers, auditLog, enquiries };
}

export async function getAnalytics(query) {
  const { days = 90 } = check(query, { days: 'int:7-730?' });
  const from = new Date(Date.now() - days * DAY);
  const jobs = await prisma.job.findMany({ select: { id: true, title: true, department: true, status: true }, orderBy: { createdAt: 'desc' } });
  const departments = [...new Set(jobs.map((job) => job.department))].sort();
  const [overall, byDepartment, interviewers, events] = await Promise.all([
    getMetrics({}, from),
    Promise.all(departments.map(async (department) => ({ department, ...(await getMetrics({ department }, from)) }))),
    prisma.user.findMany({
      where: { role: 'HIRING_TEAM', active: true, interviews: { some: {} } },
      select: { name: true, weeklyInterviewCap: true, _count: { select: { scorecards: { where: { submittedAt: { gte: from } } }, interviews: { where: { status: 'SCHEDULED' } } } } },
      orderBy: { name: 'asc' }
    }),
    prisma.stageEvent.findMany({ where: { stage: { in: ['SCREENING', 'HIRED'] }, createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth() - 5, 1) } }, select: { stage: true, createdAt: true } })
  ]);
  const months = Array.from({ length: 6 }, (_, i) => {
    const start = new Date(new Date().getFullYear(), new Date().getMonth() - 5 + i, 1);
    const inMonth = events.filter((e) => e.createdAt.getMonth() === start.getMonth() && e.createdAt.getFullYear() === start.getFullYear());
    return {
      label: start.toLocaleDateString('en-GB', { month: 'short' }),
      applications: inMonth.filter((e) => e.stage === 'SCREENING').length,
      hires: inMonth.filter((e) => e.stage === 'HIRED').length
    };
  });
  return { days, overall, byDepartment, months, interviewers: interviewers.map((u) => ({ name: u.name, cap: u.weeklyInterviewCap, scorecards: u._count.scorecards, upcoming: u._count.interviews })) };
}

// ---- Users ----
export async function listUsers(query) {
  const { role, search } = check(query, { role: 'ADMIN|HIRING_TEAM|CANDIDATE?', search: 'text:100?' });
  return prisma.user.findMany({
    where: {
      ...(role && { role }),
      ...(search && { OR: [{ name: { contains: search, mode: 'insensitive' } }, { email: { contains: search, mode: 'insensitive' } }] })
    },
    select: userFields,
    orderBy: [{ role: 'asc' }, { name: 'asc' }]
  });
}

const userRules = { name: 'text:100', email: 'email', role: 'ADMIN|HIRING_TEAM', position: 'RECRUITER|HIRING_MANAGER|INTERVIEWER?', department: 'text:60?', weeklyInterviewCap: 'int:1-20?' };

function checkUser(body) {
  const data = check(body, userRules);
  if (data.role === 'HIRING_TEAM' && !data.position) throw new HttpError(400, 'Choose a position for this team member.');
  if (data.role === 'ADMIN') data.position = null;
  data.weeklyInterviewCap ??= 4;
  return data;
}

export async function createUser(admin, body) {
  const data = checkUser(body);
  const user = await prisma.user.create({ data: { ...data, passwordHash: await hashPassword(body.password) }, select: userFields });
  await audit(admin, 'USER_CREATED', 'User', user.id, `${user.name}, ${user.position ?? user.role}`);
  return user;
}

export async function updateUser(admin, id, body) {
  const current = found(await prisma.user.findUnique({ where: { id } }));
  if (current.role === 'CANDIDATE') throw new HttpError(400, 'Candidates manage their own profile.');
  const data = checkUser(body);
  if (id === admin.id && data.role !== 'ADMIN') throw new HttpError(400, 'You cannot remove your own admin access.');
  if (body.password) data.passwordHash = await hashPassword(body.password);
  const user = await prisma.user.update({ where: { id }, data, select: userFields });
  await audit(admin, body.password ? 'USER_UPDATED_WITH_PASSWORD' : 'USER_UPDATED', 'User', id, `${user.name}, ${user.position ?? user.role}`);
  return user;
}

export async function setUserActive(admin, id, body) {
  const { active } = check(body, { active: 'bool' });
  if (id === admin.id) throw new HttpError(400, 'You cannot turn off your own account.');
  const current = found(await prisma.user.findUnique({ where: { id }, include: { profile: true } }));
  if (current.profile?.erasedAt) throw new HttpError(400, 'This candidate’s data was deleted.');
  const user = await prisma.user.update({ where: { id }, data: { active }, select: userFields });
  await audit(admin, active ? 'USER_TURNED_ON' : 'USER_TURNED_OFF', 'User', id, current.profile?.token ?? user.name);
  return user;
}

export async function eraseUser(admin, id) {
  await eraseCandidate(id, admin);
}

// ---- Jobs ----
export const listJobs = () =>
  prisma.job.findMany({
    include: { recruiter: { select: { name: true } }, manager: { select: { name: true } }, _count: { select: { applications: true } } },
    orderBy: { createdAt: 'desc' }
  });

export async function setJobStatus(admin, id, body) {
  const { status } = check(body, { status: 'OPEN|CLOSED' });
  const job = found(await prisma.job.findUnique({ where: { id } }));
  if (status === 'OPEN' && !job.approvedAt) throw new HttpError(400, 'The hiring manager must approve this job first.');
  const updated = await prisma.job.update({ where: { id }, data: { status, closedAt: status === 'CLOSED' ? new Date() : null } });
  await audit(admin, status === 'OPEN' ? 'JOB_REOPENED' : 'JOB_CLOSED', 'Job', id, job.title);
  return updated;
}

// ---- Scorecard templates ----
export const listTemplates = () => prisma.rubricTemplate.findMany({ orderBy: { name: 'asc' } });

export async function saveTemplate(admin, id, body) {
  const data = { ...check(body, { name: 'text:80' }), competencies: checkCompetencies(body?.competencies) };
  const template = id ? await prisma.rubricTemplate.update({ where: { id }, data }) : await prisma.rubricTemplate.create({ data });
  await audit(admin, id ? 'TEMPLATE_UPDATED' : 'TEMPLATE_CREATED', 'RubricTemplate', template.id, template.name);
  return template;
}

export async function deleteTemplate(admin, id) {
  const template = await prisma.rubricTemplate.delete({ where: { id } });
  await audit(admin, 'TEMPLATE_DELETED', 'RubricTemplate', id, template.name);
}

// ---- Audit log ----
export async function listAudit(query) {
  const { page = 1, search } = check(query, { page: 'int:1-100000?', search: 'text:100?' });
  const contains = { contains: search, mode: 'insensitive' };
  const where = search ? { OR: [{ actorName: contains }, { action: { contains: search.replace(/\s+/g, '_'), mode: 'insensitive' } }, { detail: contains }] } : {};
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * 20, take: 20 }),
    prisma.auditLog.count({ where })
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / 20)) };
}

// ---- Settings and data retention ----
const expiredCandidates = async () => {
  const { retentionMonths } = await getSettings();
  const limit = new Date();
  limit.setMonth(limit.getMonth() - retentionMonths);
  return prisma.user.findMany({
    where: {
      role: 'CANDIDATE',
      profile: { is: { erasedAt: null, internalEmployee: false } },
      applications: { some: {}, every: { stage: { in: ['REJECTED', 'WITHDRAWN'] }, updatedAt: { lt: limit } } }
    },
    select: { id: true }
  });
};

export async function getWorkspace() {
  return { settings: await getSettings(), expiredCandidates: (await expiredCandidates()).length };
}

export async function updateSettings(admin, body) {
  const data = check(body, { name: 'text:80', timezone: 'text:60', blindScreening: 'bool', screeningSlaDays: 'int:1-30', scorecardSlaHours: 'int:1-168', bufferMinutes: 'int:0-120', retentionMonths: 'int:1-120' });
  try {
    new Intl.DateTimeFormat('en', { timeZone: data.timezone });
  } catch {
    throw new HttpError(400, 'Enter a valid time zone, such as Asia/Kolkata.');
  }
  await getSettings();
  const settings = await prisma.organization.update({ where: { id: 'main' }, data });
  await audit(admin, 'SETTINGS_UPDATED', 'Organization', 'main', `Blind screening ${data.blindScreening ? 'on' : 'off'}, keep data ${data.retentionMonths} months`);
  return settings;
}

export async function eraseExpired(admin) {
  const users = await expiredCandidates();
  for (const user of users) await eraseCandidate(user.id, admin);
  return { erased: users.length };
}

// ---- Contact Us ----
export async function createEnquiry(body) {
  await prisma.enquiry.create({ data: check(body, { name: 'text:100', email: 'email', message: 'text:2000' }) });
}
