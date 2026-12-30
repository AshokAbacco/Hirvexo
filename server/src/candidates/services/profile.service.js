// Registration, My profile and the resume.
import bcrypt from 'bcrypt';
import { prisma } from '../../../db.js';
import { createSession, hashPassword } from '../../../auth.js';
import { HttpError, audit, check, eraseCandidate, found, newCandidateToken } from '../../../helpers.js';

// ---- What each kind of candidate can fill in. All of it is optional: only the name and email are required. ----
const EVERYONE = {
  phone: 'text:30?', dateOfBirth: 'date?', gender: 'text:30?', address: 'text:200?', city: 'text:80?', state: 'text:80?', pinCode: 'text:12?',
  qualification: 'text:80?', course: 'text:120?', college: 'text:160?', graduationYear: 'int:1950-2040?', score: 'text:20?',
  headline: 'text:120?', summary: 'text:3000?', languages: 'text:200?', certifications: 'text:1000?', preferredLocation: 'text:120?',
  linkedinUrl: 'text:300?', githubUrl: 'text:300?', portfolioUrl: 'text:300?',
  consentRediscovery: 'bool?', internalEmployee: 'bool?'
};
const FRESHER = { preferredRole: 'text:120?', availableFrom: 'date?', tenthScore: 'text:20?', twelfthScore: 'text:20?', internships: 'text:2000?' };
const PROJECT = { title: 'text:120?', link: 'text:300?', about: 'text:1000?' };
const EXPERIENCED = { noticePeriod: 'text:40?', currentSalary: 'int?', expectedSalary: 'int?' };
const JOB = { company: 'text:120?', title: 'text:120?', from: 'text:7?', to: 'text:7?', about: 'text:1000?' };

const checkLink = (value) => {
  if (value && !/^https?:\/\/\S+$/i.test(value)) throw new HttpError(400, 'Links must start with https://');
};

function checkList(list, rules, max) {
  if (!Array.isArray(list) || list.length > max) throw new HttpError(400, `Add up to ${max} entries.`);
  return list.map((item) => check(item, rules)).filter((item) => Object.values(item).some(Boolean));
}

function checkJobs(list) {
  const jobs = checkList(list, JOB, 15);
  for (const { from, to } of jobs) {
    if (![from, to].every((month) => !month || /^\d{4}-(0[1-9]|1[0-2])$/.test(month))) throw new HttpError(400, 'Choose the month and year for each job.');
    if (from && to && to < from) throw new HttpError(400, 'A job cannot end before it starts.');
  }
  return jobs;
}

/** Checks the whole form and returns { profile, details }. `details` depends on Fresher or Experienced. */
function checkProfile(body) {
  const { type, skills } = check({ skills: [], ...body }, { type: 'FRESHER|EXPERIENCED', skills: 'list' });
  const profile = { type, ...check(body, EVERYONE) };
  if (profile.phone && !/^\+?[\d\s()-]{7,}$/.test(profile.phone)) throw new HttpError(400, 'Enter a valid phone number.');
  if (profile.dateOfBirth && (profile.dateOfBirth > new Date() || profile.dateOfBirth.getUTCFullYear() < 1920)) throw new HttpError(400, 'Enter your real date of birth.');
  [profile.linkedinUrl, profile.githubUrl, profile.portfolioUrl].forEach(checkLink);
  profile.skills = [...new Set(skills.map((s) => String(s).trim().slice(0, 40)).filter(Boolean))].slice(0, 20);

  if (type === 'FRESHER') {
    const projects = checkList(body.projects ?? [], PROJECT, 10);
    projects.forEach((project) => checkLink(project.link));
    return { profile: { ...profile, experienceYears: 0 }, details: { ...check(body, FRESHER), projects } };
  }
  const { experienceYears } = check(body, { experienceYears: 'int:0-60?' });
  return { profile: { ...profile, experienceYears: experienceYears ?? 0 }, details: { ...check(body, EXPERIENCED), jobs: checkJobs(body.jobs ?? []) } };
}

// ---- Resume ----
const MAX_SIZE = 5 * 1024 * 1024;
const FILE_TYPES = {
  // ending: [first bytes of a real file, type]
  pdf: ['25504446', 'application/pdf'],
  doc: ['d0cf11e0', 'application/msword'],
  docx: ['504b0304', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
};

/** Reads a form sent with a file: `data` holds the fields as JSON, `resume` holds the file. */
export async function readForm(req) {
  if (!Buffer.isBuffer(req.body)) throw new HttpError(400, 'Attach your resume.');
  try {
    const form = await new Response(req.body, { headers: { 'Content-Type': req.headers['content-type'] } }).formData();
    return { data: JSON.parse(form.get('data') ?? '{}'), file: form.get('resume') };
  } catch {
    throw new HttpError(400, 'The form could not be read. Please try again.');
  }
}

async function checkResume(file) {
  if (!file?.size || typeof file === 'string') throw new HttpError(400, 'Attach your resume.');
  if (file.size > MAX_SIZE) throw new HttpError(413, 'Your resume must be smaller than 5 MB.');
  const data = Buffer.from(await file.arrayBuffer());
  const [firstBytes, mimeType] = FILE_TYPES[file.name.split('.').pop().toLowerCase()] ?? [];
  if (!firstBytes || data.subarray(0, 4).toString('hex') !== firstBytes) throw new HttpError(400, 'Your resume must be a PDF or Word file.');
  return { fileName: file.name.slice(-150), mimeType, size: file.size, data };
}

export async function saveResume(user, { file }) {
  const resume = await checkResume(file);
  await prisma.candidateProfile.update({ where: { userId: user.id }, data: { resume: { upsert: { create: resume, update: resume } } } });
  await audit(user, 'RESUME_UPDATED', 'User', user.id);
  return getProfile(user);
}

export const getResume = async (user) => found(await prisma.resume.findFirst({ where: { profile: { userId: user.id } } }));

// ---- Account and profile ----
const EMAIL_TAKEN = 'This email already has an account. Log in instead.';

export async function register({ data, file }) {
  const account = check(data, { name: 'text:100', email: 'email' });
  const { profile, details } = checkProfile(data);
  const resume = await checkResume(file);
  const passwordHash = await hashPassword(data.password);
  if (await prisma.user.findUnique({ where: { email: account.email } })) throw new HttpError(409, EMAIL_TAKEN);
  const section = profile.type === 'FRESHER' ? 'fresher' : 'experienced';
  const user = await prisma.user.create({
    data: { ...account, passwordHash, role: 'CANDIDATE', profile: { create: { ...profile, token: newCandidateToken(), resume: { create: resume }, [section]: { create: details } } } }
  });
  await audit(user, 'CANDIDATE_REGISTERED', 'User', user.id);
  return createSession(user);
}

/** Sends one flat object, the same shape as the form. */
export async function getProfile({ id }) {
  const { name, email, profile } = await prisma.user.findUnique({
    where: { id },
    include: { profile: { include: { fresher: true, experienced: true, resume: { select: { fileName: true, mimeType: true, size: true, updatedAt: true } } } } }
  });
  const { fresher, experienced, ...rest } = profile;
  return { projects: [], jobs: [], ...rest, ...fresher, ...experienced, name, email };
}

export async function updateProfile(user, body) {
  const account = check(body, { name: 'text:100', email: 'email' });
  const { profile, details } = checkProfile(body);
  if (account.email !== user.email) {
    // The email is also the login, so changing it needs the password.
    if (!(await bcrypt.compare(String(body.password ?? ''), user.passwordHash))) throw new HttpError(400, 'To change your email, enter your current password.');
    if (await prisma.user.findUnique({ where: { email: account.email } })) throw new HttpError(409, 'Another account already uses this email.');
  }
  // Changing from Fresher to Experienced keeps the old section saved, in case it was a mistake.
  const section = profile.type === 'FRESHER' ? 'fresher' : 'experienced';
  await prisma.user.update({ where: { id: user.id }, data: { ...account, profile: { update: { ...profile, [section]: { upsert: { create: details, update: details } } } } } });
  await audit(user, 'PROFILE_UPDATED', 'User', user.id);
  return getProfile(user);
}

export async function eraseMe(user, body) {
  const { password } = check(body, { password: 'text:200' });
  if (!(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(400, 'Your password is wrong.');
  await eraseCandidate(user.id, user);
}