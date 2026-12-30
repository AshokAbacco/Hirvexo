// Adds jobs, applications and everything else the three dashboards show.
// Run seed-users.js first. Safe to run again: every record has a fixed id and is only added once.
// Run it alone with: npm run seed:data
import { prisma } from '../db.js';
import { addBusinessDays } from '../helpers.js';

const DAY = 86400000;
const HOUR = 3600000;
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * HOUR);
const users = {};
const id = (email) => {
  const found = users[`${email}@gmail.com`];
  if (!found) throw new Error(`User ${email} is missing. Run "npm run seed:users" first.`);
  return found;
};
const add = (model, key, data) => prisma[model].upsert({ where: { id: key }, update: {}, create: { id: key, ...data } });

const ENGINEERING = [
  { name: 'Coding', description: 'Writes correct, readable and tested code.' },
  { name: 'System design', description: 'Chooses sensible designs and explains what can go wrong.' },
  { name: 'Communication', description: 'Explains ideas clearly and listens.' },
  { name: 'Ownership', description: 'Takes work through to the end and learns from mistakes.' }
];
const FRONTEND = [
  { name: 'Technical skills', description: 'Builds correct, fast and accessible interfaces.' },
  { name: 'Problem solving', description: 'Breaks a problem down and tests ideas.' },
  { name: 'Communication', description: 'Explains ideas clearly and listens.' },
  { name: 'Collaboration', description: 'Works well with designers and engineers.' }
];
const DESIGN = [
  { name: 'Craft', description: 'Clear layout, type and interaction details.' },
  { name: 'Research', description: 'Bases choices on what users need.' },
  { name: 'Communication', description: 'Explains the reasons behind a design.' }
];

async function seedTemplates() {
  for (const [key, name, competencies] of [['rubric-eng', 'Backend and full stack', ENGINEERING], ['rubric-fe', 'Frontend', FRONTEND], ['rubric-design', 'Product design', DESIGN]]) {
    await prisma.rubricTemplate.upsert({ where: { name }, update: {}, create: { id: key, name, competencies } });
  }
}

async function seedJobs() {
  const panel = { connect: ['interviewer', 'neha.joshi', 'vikram.shah'].map((email) => ({ id: id(email) })) };
  const base = { location: 'Bengaluru or remote in India', recruiterId: id('hiring'), managerId: id('manager'), department: 'Engineering', status: 'OPEN', panel };
  await add('job', 'job-backend', { ...base, title: 'Senior Backend Engineer', salaryMin: 2800000, salaryMax: 4500000, openings: 2, competencies: ENGINEERING, createdAt: ago(20), approvedAt: ago(18), description: 'Design and run the services behind our payments. You will work with Go or Java, PostgreSQL and Kafka, and share the on-call rota with four other engineers.' });
  await add('job', 'job-frontend', { ...base, title: 'Frontend Developer', salaryMin: 1600000, salaryMax: 2800000, competencies: FRONTEND, createdAt: ago(27), approvedAt: ago(25), videoPrompt: 'Tell us about an interface you improved and how you knew it was better.', description: 'Build fast, accessible screens in React with our design team. You will own features from the first sketch to the release, including CSS and testing.' });
  await add('job', 'job-fullstack', { ...base, title: 'Full Stack Developer', salaryMin: 1800000, salaryMax: 3200000, competencies: ENGINEERING, createdAt: ago(16), approvedAt: ago(14), description: 'Work across React, Node.js and PostgreSQL to build the tools our customers use every day.' });
  await add('job', 'job-data', { ...base, title: 'Data Engineer', status: 'CLOSED', salaryMin: 2000000, salaryMax: 3400000, openings: 2, competencies: ENGINEERING, createdAt: ago(78), approvedAt: ago(75), closedAt: ago(8), description: 'Build the pipelines that feed our reports, using Python, PostgreSQL and Kafka.' });
  await add('job', 'job-platform', { ...base, title: 'Platform Engineer', status: 'PENDING', salaryMin: 3000000, salaryMax: 4800000, competencies: ENGINEERING, createdAt: ago(1), description: 'Run the platform our engineers build on: Kubernetes, PostgreSQL and good tooling.' });
  await add('job', 'job-design', { ...base, title: 'Product Designer', department: 'Design', managerId: id('zoya.khan'), panelSize: 1, salaryMin: 1800000, salaryMax: 3000000, competencies: DESIGN, createdAt: ago(9), approvedAt: ago(7), description: 'Design clear screens for a product people use every day, from research to the final details.' });

  await add('challenge', 'challenge-backend', { jobId: 'job-backend', type: 'CODE', title: 'Stop duplicate payments', minutes: 45, prompt: 'Our payment service sometimes receives the same request twice. Write a function in any language that charges a customer only once, even when a request is repeated. Then explain what could still go wrong.' });
  await add('challenge', 'challenge-frontend', { jobId: 'job-frontend', type: 'CODE', title: 'Build an accessible menu', minutes: 60, prompt: 'Write a dropdown menu that works with a mouse, a keyboard and a screen reader. Explain the choices you made.' });
  await add('challenge', 'challenge-design', { jobId: 'job-design', type: 'DESIGN_CRITIQUE', title: 'Review a checkout page', minutes: 40, prompt: 'Pick any online checkout you know. Describe three problems a customer would face and how you would fix each one.' });
}

const GO_ANSWER = `func (s *Service) Charge(ctx context.Context, r Request) error {
    // Claim the key first, so a retry cannot charge twice
    claimed, err := s.store.ClaimKey(ctx, r.IdempotencyKey)
    if err != nil {
        return fmt.Errorf("claim key: %w", err)
    }
    if !claimed {
        return s.store.PreviousResult(ctx, r.IdempotencyKey)
    }
    return s.gateway.Charge(ctx, r.Amount, r.Account)
}`;
const MENU_ANSWER = `<button aria-expanded={open} aria-controls="menu" onClick={toggle}>Options</button>
<ul id="menu" role="menu" hidden={!open} onKeyDown={moveFocus}>
  {items.map((item) => (
    <li key={item.id} role="menuitem" tabIndex={-1}>{item.label}</li>
  ))}
</ul>`;

const EVIDENCE = {
  4: 'Gave a complete answer without a hint and explained the trade-offs with numbers.',
  3: 'Reached a good answer and explained most of the choices clearly.',
  2: 'Needed two prompts before covering the main risk. The answer stayed at a high level.',
  1: 'Could not explain the main idea, even after a prompt.'
};
const rate = (competencies, scores) => competencies.map(({ name }, i) => ({ name, score: scores[i], evidence: EVIDENCE[scores[i]] }));

/** One application with its history. `events` is a list of [stage, days ago]. */
async function application(key, jobId, candidate, stage, events, data = {}) {
  await add('application', key, { jobId, candidateId: id(candidate), stage, createdAt: ago(events[0][1]), ...data });
  for (const [i, [eventStage, days]] of events.entries()) await add('stageEvent', `${key}-event-${i}`, { applicationId: key, stage: eventStage, createdAt: ago(days) });
}

/** One interview with scorecards. `cards` is a list of [interviewer, scores, hours after the interview]. */
async function interview(key, startsAt, status, competencies, cards, panel = cards.map(([email]) => email)) {
  await add('interview', `${key}-interview`, { applicationId: key, startsAt, status, panel: { connect: panel.map((email) => ({ id: id(email) })) } });
  for (const [email, scores, hours] of cards) {
    await add('scorecard', `${key}-card-${email}`, { applicationId: key, interviewId: `${key}-interview`, interviewerId: id(email), ratings: rate(competencies, scores), submittedAt: new Date(startsAt.getTime() + hours * HOUR) });
  }
}

const submission = (key, answer, note, days) => add('submission', `${key}-submission`, { applicationId: key, answer, note, startedAt: ago(days, 1), submittedAt: ago(days) });

/** The next weekday at 11:00 in India (05:30 UTC). */
function nextInterviewTime(businessDays) {
  const date = addBusinessDays(new Date(), businessDays);
  date.setUTCHours(5, 30, 0, 0);
  return date;
}

async function seedApplications() {
  const good = [3, 3, 4, 3].map((score, i) => ({ name: ENGINEERING[i].name, score }));

  // Demo candidate: one interview, one offer and one open challenge
  await application('app-arjun-fs', 'job-fullstack', 'candidate', 'INTERVIEW', [['SCREENING', 6], ['INTERVIEW', 3]], { screeningRatings: good });
  await interview('app-arjun-fs', nextInterviewTime(2), 'SCHEDULED', ENGINEERING, [], ['interviewer', 'neha.joshi']);
  await application('app-arjun-fe', 'job-frontend', 'candidate', 'OFFER', [['SCREENING', 22], ['INTERVIEW', 17], ['CALIBRATION', 9], ['OFFER', 6]], { decision: 'GO', decisionReason: 'Strong frontend work and clear thinking.', decidedAt: ago(6) });
  await submission('app-arjun-fe', MENU_ANSWER, 'Escape closes the menu and focus goes back to the button.', 20);
  await interview('app-arjun-fe', ago(10), 'COMPLETED', FRONTEND, [['neha.joshi', [4, 3, 4, 4], 5], ['vikram.shah', [3, 3, 4, 4], 20]]);
  await application('app-arjun-be', 'job-backend', 'candidate', 'SCREENING', [['SCREENING', 1]]);

  // Backend job
  await application('app-neha', 'job-backend', 'neha.kapoor', 'SCREENING', [['SCREENING', 8]], { slaDueAt: new Date(Date.now() + 6 * HOUR) });
  await submission('app-neha', GO_ANSWER, 'With more time I would expire keys after 24 hours and handle a crash between claiming the key and charging.', 7);
  await application('app-nikhil', 'job-backend', 'nikhil.jain', 'SCREENING', [['SCREENING', 3]], { slaDueAt: addBusinessDays(new Date(), 3) });
  await submission('app-nikhil', 'function charge(request) {\n  return db.transaction(async (tx) => {\n    const done = await tx.payments.find(request.key);\n    if (done) return done.result;\n    const result = await gateway.charge(request);\n    await tx.payments.insert({ key: request.key, result });\n    return result;\n  });\n}', 'A unique index on the key stops two requests at the same moment.', 2);
  await application('app-kabir', 'job-backend', 'kabir.sethi', 'SCREENING', [['SCREENING', 1]]);
  await add('submission', 'app-kabir-submission', { applicationId: 'app-kabir', startedAt: ago(0, 0.2) });
  await application('app-rohan', 'job-backend', 'rohan.kulkarni', 'INTERVIEW', [['SCREENING', 13], ['INTERVIEW', 7]], { screeningRatings: good });
  await submission('app-rohan', GO_ANSWER, 'I would also alert on keys that never finish.', 11);
  await interview('app-rohan', ago(0, 5), 'COMPLETED', ENGINEERING, [['neha.joshi', [3, 4, 3, 3], 2]], ['interviewer', 'neha.joshi']);
  await application('app-ananya', 'job-backend', 'ananya.rao', 'CALIBRATION', [['SCREENING', 16], ['INTERVIEW', 11], ['CALIBRATION', 2]], { screeningRatings: good });
  await submission('app-ananya', GO_ANSWER, 'The gateway should also accept the key, so both sides agree.', 14);
  await interview('app-ananya', ago(3), 'COMPLETED', ENGINEERING, [['interviewer', [4, 4, 3, 4], 3], ['neha.joshi', [3, 2, 3, 4], 8], ['vikram.shah', [4, 3, 3, 3], 23]]);

  // Frontend job
  await application('app-priya', 'job-frontend', 'priya.sharma', 'CALIBRATION', [['SCREENING', 15], ['INTERVIEW', 10], ['CALIBRATION', 1]]);
  await submission('app-priya', MENU_ANSWER, 'I tested it with a screen reader and at 200% zoom.', 13);
  await interview('app-priya', ago(2), 'COMPLETED', FRONTEND, [['interviewer', [4, 4, 4, 3], 4], ['vikram.shah', [4, 3, 4, 4], 12]]);
  await application('app-ishita', 'job-frontend', 'ishita.verma', 'OFFER', [['SCREENING', 21], ['INTERVIEW', 15], ['CALIBRATION', 7], ['OFFER', 4]], { decision: 'GO', decisionReason: 'Consistent scores and strong testing habits.', decidedAt: ago(4) });
  await interview('app-ishita', ago(8), 'COMPLETED', FRONTEND, [['interviewer', [3, 4, 3, 4], 6], ['neha.joshi', [4, 4, 3, 4], 30]]);
  await application('app-sana', 'job-frontend', 'sana.qureshi', 'SCREENING', [['SCREENING', 4]], { slaDueAt: addBusinessDays(new Date(), 2) });
  await submission('app-sana', MENU_ANSWER, 'I kept it to native elements so there is less code to go wrong.', 3);

  // Full stack job
  await application('app-dev', 'job-fullstack', 'dev.malhotra', 'INTERVIEW', [['SCREENING', 7], ['INTERVIEW', 2]], { screeningRatings: good });
  await interview('app-dev', null, 'INVITED', ENGINEERING, [], ['neha.joshi', 'vikram.shah']);
  await application('app-zara', 'job-fullstack', 'zara.sheikh', 'SOURCING', [['SOURCING', 1]]);

  // Closed job: two hires and past finalists for the talent pool
  const path = [['SCREENING', 57], ['INTERVIEW', 50], ['CALIBRATION', 42]];
  await application('app-aditya', 'job-data', 'aditya.bansal', 'HIRED', [...path, ['OFFER', 40], ['HIRED', 36]], { decision: 'GO', decisionReason: 'Best design answers of the group.', decidedAt: ago(40), rating: 5 });
  await interview('app-aditya', ago(44), 'COMPLETED', ENGINEERING, [['interviewer', [4, 4, 3, 4], 4], ['neha.joshi', [4, 3, 3, 4], 10]]);
  await application('app-meghna', 'job-data', 'meghna.das', 'HIRED', [['SCREENING', 40], ['INTERVIEW', 28], ['CALIBRATION', 16], ['OFFER', 13], ['HIRED', 9]], { decision: 'GO', decisionReason: 'Careful, clear and kind. Will grow quickly.', decidedAt: ago(13), rating: 4 });
  await interview('app-meghna', ago(17), 'COMPLETED', ENGINEERING, [['neha.joshi', [4, 3, 4, 4], 6], ['vikram.shah', [4, 2, 4, 4], 9]]);
  for (const [key, person, scores] of [['app-vivek', 'vivek.pillai', [3, 4, 3, 3]], ['app-karan', 'karan.gill', [2, 2, 3, 3]]]) {
    await application(key, 'job-data', person, 'REJECTED', [...path, ['REJECTED', 39]], { decision: 'NO_GO', decisionReason: 'Another candidate was a closer match.', decidedAt: ago(39), feedback: 'You explained your ideas well. We chose someone with more experience in streaming data.', rating: 4 });
    await interview(key, ago(43), 'COMPLETED', ENGINEERING, [['interviewer', scores, 5], ['vikram.shah', scores, 18]]);
  }
}

async function seedOffers() {
  const manager = id('manager');
  const offer = (key, data) => add('offer', `${key}-offer-${data.version}`, { applicationId: key, benefits: 100000, benefitsNote: 'Health cover for the family', approvedById: manager, startDate: addBusinessDays(new Date(), 30), ...data });
  await offer('app-arjun-fe', { version: 1, baseSalary: 2000000, equity: 250000, bonus: 200000, status: 'SENT', approvedAt: ago(5), sentAt: ago(4) });
  await offer('app-ishita', { version: 1, baseSalary: 1900000, equity: 200000, bonus: 250000, status: 'COUNTERED', approvedAt: ago(3), sentAt: ago(3), counterComment: 'Could we move ₹1,00,000 from the bonus to the base salary?' });
  await offer('app-aditya', { version: 1, baseSalary: 2600000, equity: 300000, bonus: 250000, status: 'ACCEPTED', approvedAt: ago(39), sentAt: ago(38), signedAt: ago(36), signedName: 'Aditya Bansal', startDate: ago(12) });
  await offer('app-meghna', { version: 1, baseSalary: 2300000, equity: 250000, bonus: 200000, status: 'ACCEPTED', approvedAt: ago(12), sentAt: ago(11), signedAt: ago(9), signedName: 'Meghna Das', startDate: addBusinessDays(new Date(), 10) });
}

async function seedConversations() {
  const messages = [
    ['app-arjun-fs', null, 'We have your application. Reviewers will look at your skills first, without your name.', 6],
    ['app-arjun-fs', null, 'Good news: you passed the skills review. Pick an interview time that suits you.', 3],
    ['app-arjun-fs', 'hiring', 'Hi Arjun, you will meet Arjun Das and Neha Joshi. They will ask about a project you know well, so have one ready.', 2],
    ['app-arjun-fs', 'candidate', 'Thank you, that helps. Should I share my screen?', 1],
    ['app-arjun-fe', null, 'Your offer is ready. Open the Offers page to see every part of it, reply or sign.', 4],
    ['app-arjun-be', null, 'We have your application. Reviewers will look at your skills first, without your name.', 1],
    ['app-ishita', 'ishita.verma', 'About the offer: Could we move ₹1,00,000 from the bonus to the base salary?', 2]
  ];
  for (const [i, [applicationId, sender, body, days]] of messages.entries()) await add('message', `message-${i}`, { applicationId, senderId: sender && id(sender), body, createdAt: ago(days) });

  const comments = [
    ['job-backend', null, 'manager', '@Meera Nair can we aim for two final decisions this week?', 2],
    ['job-backend', null, 'hiring', '@Priya Menon yes. Ananya is ready for your decision, and Rohan needs one more scorecard.', 1],
    ['job-backend', 'app-ananya', 'neha.joshi', 'I scored system design lower because outage recovery only came up after two prompts.', 2],
    ['job-frontend', 'app-priya', 'vikram.shah', 'The best accessibility answer I have heard this year.', 1]
  ];
  for (const [i, [jobId, applicationId, author, body, days]] of comments.entries()) await add('comment', `comment-${i}`, { jobId, applicationId, authorId: id(author), body, createdAt: ago(days) });
}

async function seedAudit() {
  const rows = [
    ['manager', 'JOB_APPROVED', 'Job', 'job-backend', 'Senior Backend Engineer: budget and scorecard signed off', 18],
    ['hiring', 'IDENTITY_REVEALED', 'Application', 'app-rohan', 'R5-7110', 7],
    ['manager', 'DECISION_GO', 'Application', 'app-ishita', '', 4],
    ['manager', 'OFFER_APPROVED', 'Application', 'app-ishita', 'Version 1', 3],
    ['vikram.shah', 'SCORECARD_SUBMITTED', 'Application', 'app-ananya', '', 2],
    ['hiring', 'JOB_CREATED', 'Job', 'job-platform', 'Platform Engineer', 1]
  ];
  const names = Object.fromEntries((await prisma.user.findMany({ select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  for (const [i, [actor, action, entityType, entityId, detail, days]] of rows.entries()) await add('auditLog', `audit-${i}`, { actorId: id(actor), actorName: names[id(actor)], action, entityType, entityId, detail, createdAt: ago(days) });
}

async function main() {
  for (const user of await prisma.user.findMany({ select: { id: true, email: true } })) users[user.email] = user.id;
  await prisma.organization.upsert({ where: { id: 'main' }, update: {}, create: {} });
  await seedTemplates();
  await seedJobs();
  await seedApplications();
  await seedOffers();
  await seedConversations();
  await seedAudit();
  console.log(`Data is ready: ${await prisma.job.count()} jobs, ${await prisma.application.count()} applications, ${await prisma.offer.count()} offers.`);
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());