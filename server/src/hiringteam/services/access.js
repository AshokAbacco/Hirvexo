// Who can see what, and how a candidate looks during blind screening.
import { prisma } from '../../../db.js';


const BLIND_STAGES = ['SOURCING', 'SCREENING'];

/** Jobs this person may open. Interviewers only see jobs they interview for. */
export function jobScope(user) {
  const onPanel = { applications: { some: { interviews: { some: { status: { not: 'CANCELLED' }, panel: { some: { id: user.id } } } } } } };
  if (user.position === 'INTERVIEWER') return onPanel;
  if (user.position === 'HIRING_MANAGER') return { OR: [{ managerId: user.id }, ...(user.department ? [{ department: user.department }] : [])] };
  return { recruiterId: user.id };
}

/** Applications this person may open. Being on an interview panel always gives access to that one candidate. */
export function applicationScope(user) {
  const onPanel = { interviews: { some: { status: { not: 'CANCELLED' }, panel: { some: { id: user.id } } } } };
  return user.position === 'INTERVIEWER' ? onPanel : { OR: [{ job: jobScope(user) }, onPanel] };
}

/** Applications this person may decide on. Only the job's own recruiter and manager, not panel guests. */
export const manageScope = (user) => ({ job: jobScope(user) });

/** Removes names, contact details, years and gendered words from free text. */
export function redact(text, person) {
  if (!text) return '';
  const names = person.name.split(/\s+/).filter((part) => part.length > 2).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  let out = text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[hidden]')
    .replace(/(https?:\/\/|www\.)\S+/gi, '[hidden]')
    .replace(/\+?\d[\d\s-]{8,}\d/g, '[hidden]')
    .replace(/\b(19|20)\d{2}\b/g, '[year]')
    .replace(/\b(mr|mrs|ms|miss|he|she|him|his|her|hers|male|female|man|woman)\b\.?/gi, '[hidden]');
  if (names.length) out = out.replace(new RegExp(`\\b(${names.join('|')})\\b`, 'gi'), '[hidden]');
  return out;
}

export const isBlind = (stage, settings) => settings.blindScreening && BLIND_STAGES.includes(stage);

/** The only function that turns a candidate into something the hiring team can see. */
export function presentCandidate(application, settings) {
  const { candidate, stage } = application;
  const profile = candidate.profile;
  const blind = isBlind(stage, settings);
  const shared = {
    blind,
    token: profile.token,
    skills: profile.skills,
    experienceYears: profile.experienceYears,
    internalEmployee: profile.internalEmployee
  };
  if (blind) return { ...shared, name: `Candidate ${profile.token}`, headline: redact(profile.headline, candidate), summary: redact(profile.summary, candidate) };
  return {
    ...shared,
    name: candidate.name,
    headline: profile.headline,
    summary: profile.summary,
    email: candidate.email,
    phone: profile.phone,
    address: profile.address,
    graduationYear: profile.graduationYear,
    portfolioUrl: profile.portfolioUrl
  };
}

export const withCandidate = { candidate: { include: { profile: true } } };

export const loadApplication = (user, id, include = {}) =>
  prisma.application.findFirst({ where: { id, ...applicationScope(user) }, include: { ...withCandidate, job: true, ...include } });

