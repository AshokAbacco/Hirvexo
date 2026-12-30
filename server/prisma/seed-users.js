// Creates the login accounts. Safe to run again: existing accounts are left as they are.
// Run it alone with: npm run seed:users
import bcrypt from 'bcrypt';
import { prisma } from '../db.js';

const PASSWORD = process.env.SEED_PASSWORD ?? '123456';

const staff = [
  // [name, email, role, position, department]
  ['Kavya Iyer', 'admin@gmail.com', 'ADMIN', null, ''],
  ['Meera Nair', 'hiring@gmail.com', 'HIRING_TEAM', 'RECRUITER', 'People'],
  ['Priya Menon', 'manager@gmail.com', 'HIRING_TEAM', 'HIRING_MANAGER', 'Engineering'],
  ['Arjun Das', 'interviewer@gmail.com', 'HIRING_TEAM', 'INTERVIEWER', 'Engineering'],
  ['Neha Joshi', 'neha.joshi@gmail.com', 'HIRING_TEAM', 'INTERVIEWER', 'Engineering'],
  ['Vikram Shah', 'vikram.shah@gmail.com', 'HIRING_TEAM', 'INTERVIEWER', 'Engineering'],
  ['Zoya Khan', 'zoya.khan@gmail.com', 'HIRING_TEAM', 'HIRING_MANAGER', 'Design']
];

const candidates = [
  // [name, email, token, headline, years, skills, summary, extra]
  ['Arjun Mehta', 'candidate@gmail.com', 'A4-2718', 'Full Stack Developer', 5, ['React', 'Node.js', 'PostgreSQL', 'TypeScript'], 'I build web apps from the database to the screen. I led the rebuild of a booking tool used by 40 clinics.'],
  ['Priya Sharma', 'priya.sharma@gmail.com', 'P7-3141', 'Frontend Developer', 4, ['React', 'Accessibility', 'CSS', 'Testing'], 'I care about fast, accessible interfaces and have shipped two design systems.'],
  ['Neha Kapoor', 'neha.kapoor@gmail.com', 'T9-3160', 'Backend Developer', 6, ['Go', 'PostgreSQL', 'Kafka', 'System design'], 'Six years building payment and order services. I led a move from one large service to event-driven workers. Neha has run on-call for two years.'],
  ['Rohan Kulkarni', 'rohan.kulkarni@gmail.com', 'R5-7110', 'Backend Engineer', 7, ['Go', 'PostgreSQL', 'Kubernetes'], 'I design services that stay up. Recently I cut checkout errors by moving to a queue.'],
  ['Ananya Rao', 'ananya.rao@gmail.com', 'B4-5520', 'Senior Backend Engineer', 8, ['Java', 'Kafka', 'System design', 'PostgreSQL'], 'I have led backend teams of up to five people and enjoy hard data problems.'],
  ['Kabir Sethi', 'kabir.sethi@gmail.com', 'H1-8900', 'Backend Developer', 3, ['Node.js', 'Redis', 'PostgreSQL'], 'I write clear APIs and good tests.'],
  ['Ishita Verma', 'ishita.verma@gmail.com', 'M2-1180', 'Frontend Developer', 5, ['React', 'TypeScript', 'Testing'], 'I turn complicated forms into simple steps.'],
  ['Dev Malhotra', 'dev.malhotra@gmail.com', 'K7-2040', 'Full Stack Developer', 4, ['React', 'Node.js', 'Docker'], 'I like owning a feature from the first sketch to the release.'],
  ['Sana Qureshi', 'sana.qureshi@gmail.com', 'C3-6620', 'Frontend Engineer', 6, ['React', 'CSS', 'Performance'], 'I made a news site load in under two seconds on slow phones.'],
  ['Vivek Pillai', 'vivek.pillai@gmail.com', 'V8-4410', 'Backend Engineer', 6, ['Go', 'PostgreSQL', 'System design'], 'I build reliable data services.', { consentRediscovery: true }],
  ['Tara Bose', 'tara.bose@gmail.com', 'D6-9050', 'Support Engineer', 3, ['Node.js', 'PostgreSQL', 'React'], 'I work in customer support engineering and want to move into product development.', { internalEmployee: true }],
  ['Aditya Bansal', 'aditya.bansal@gmail.com', 'E2-7730', 'Data Engineer', 5, ['Python', 'PostgreSQL', 'Kafka'], 'I build data pipelines.'],
  ['Meghna Das', 'meghna.das@gmail.com', 'F5-1290', 'Data Engineer', 4, ['Python', 'SQL', 'Testing'], 'I keep numbers correct and easy to find.'],
  ['Karan Gill', 'karan.gill@gmail.com', 'G9-3380', 'Data Analyst', 2, ['SQL', 'Python'], 'I explain data in plain words.'],
  ['Zara Sheikh', 'zara.sheikh@gmail.com', 'J3-8470', 'Full Stack Developer', 5, ['React', 'Node.js', 'PostgreSQL'], 'I build internal tools people enjoy using.', { consentRediscovery: true }],
  ['Nikhil Jain', 'nikhil.jain@gmail.com', 'L6-5210', 'Backend Developer', 4, ['Java', 'Redis', 'PostgreSQL'], 'I focus on simple services and clear logs.']
];

async function main() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  // Older copies of this file used @hirvexo.test. Move those accounts to the new email and password.
  for (const [, email] of [...staff, ...candidates]) {
    const oldEmail = email.replace('@gmail.com', '@hirvexo.test');
    if (await prisma.user.findUnique({ where: { email } })) continue;
    await prisma.user.updateMany({ where: { email: oldEmail }, data: { email, passwordHash } });
  }

  for (const [name, email, role, position, department] of staff) {
    await prisma.user.upsert({ where: { email }, update: {}, create: { name, email, role, position, department, passwordHash } });
  }
  for (const [name, email, token, headline, experienceYears, skills, summary, extra] of candidates) {
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: { name, email, role: 'CANDIDATE', passwordHash, profile: { create: { token, type: 'EXPERIENCED', headline, experienceYears, skills, summary, phone: '+91 00000 00000', address: 'Bengaluru, India', graduationYear: 2025 - experienceYears, ...extra } } }
    });
  }
  console.log(`Users are ready: ${staff.length} staff and ${candidates.length} candidates.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());