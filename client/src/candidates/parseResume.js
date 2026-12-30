// Finds the candidate's details in the text of a resume. It never guesses: what is not written stays blank.

const SECTIONS = [
  ['summary', /^(?:(?:professional|career|personal|executive|profile)\s+)?(?:summary|profile|objective|overview)$|^about(?: me)?$/],
  ['skills', /^(?:(?:technical|key|core|professional|it|computer|soft|relevant|primary|my)\s+)*(?:skills?|skill ?sets?|competenc(?:y|ies)|expertise|proficienc(?:y|ies))(?:\s*(?:&|and)\s*(?:tools|technologies|abilities|expertise|competencies))?$|^(?:technologies|tech stack|tools (?:&|and) technologies)$/],
  ['internships', /^(?:internships?|training)(?:\s*(?:experience|details|(?:&|and)\s*(?:training|internships?)))?$|^(?:industrial|internship) training$/],
  ['experience', /^(?:(?:work|professional|employment|job|relevant|career|industry)\s+)*(?:experiences?|history|employment)(?:\s+(?:details|summary))?$/],
  ['education', /^(?:education(?:al)?|academics?)(?:\s*(?:&|and)\s*\w+)?(?:\s+(?:qualifications?|background|details|history|profile|credentials))?$|^qualifications?$/],
  ['projects', /^(?:(?:academic|personal|key|major|main|college|selected|notable|final year)\s+)*projects?(?:\s+(?:details|work|undertaken|experience))?$/],
  ['certifications', /^(?:(?:professional|licen[sc]es)\s*(?:&|and)?\s*)?(?:certifications?|certificates?|courses)(?:\s*(?:&|and)\s*\w+)?$/],
  ['languages', /^languages?(?:\s+(?:known|spoken|proficiency|skills))?$/],
  ['personal', /^(?:personal|contact|bio)\s*-?\s*(?:details?|information|info|data|profile|me)?$|^address$/],
  ['other', /^(?:key\s+)?(?:achievements?|awards?|accomplishments|honou?rs|hobbies|interests|strengths|declaration|references?|activities|volunteer\w*|publications|extra[- ]?curricular\w*|co-?curricular)\b.{0,30}$/]
];

const STATES = 'Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|Delhi|Jammu and Kashmir|Ladakh|Puducherry|Chandigarh';
const CITIES = 'Hyderabad|Secunderabad|Bengaluru|Bangalore|Chennai|Mumbai|Navi Mumbai|Pune|New Delhi|Delhi|Noida|Greater Noida|Gurugram|Gurgaon|Ghaziabad|Faridabad|Kolkata|Ahmedabad|Surat|Vadodara|Rajkot|Jaipur|Jodhpur|Udaipur|Kota|Lucknow|Kanpur|Varanasi|Agra|Meerut|Prayagraj|Indore|Bhopal|Gwalior|Jabalpur|Nagpur|Nashik|Aurangabad|Thane|Kolhapur|Solapur|Visakhapatnam|Vizag|Vijayawada|Guntur|Nellore|Tirupati|Kakinada|Rajahmundry|Kurnool|Anantapur|Warangal|Karimnagar|Nizamabad|Khammam|Kochi|Cochin|Thiruvananthapuram|Trivandrum|Kozhikode|Thrissur|Coimbatore|Madurai|Salem|Tiruchirappalli|Trichy|Vellore|Mysuru|Mysore|Mangaluru|Mangalore|Hubli|Belagavi|Bhubaneswar|Cuttack|Patna|Ranchi|Jamshedpur|Raipur|Guwahati|Dehradun|Shimla|Ludhiana|Amritsar|Jalandhar|Mohali|Chandigarh|Puducherry|Siliguri|Goa';
const LANGUAGES = 'English|Hindi|Telugu|Tamil|Kannada|Malayalam|Marathi|Gujarati|Bengali|Punjabi|Urdu|Odia|Oriya|Assamese|Sanskrit|Konkani|Nepali|Sindhi|Tulu|French|German|Spanish|Arabic|Japanese|Chinese|Mandarin|Korean|Russian|Italian|Portuguese|Dutch';
const anyOf = (list, flags = 'i') => new RegExp(`\\b(?:${list})\\b`, flags);
const TITLE = /\b(?:engineers?|developers?|programmers?|managers?|analysts?|interns?|internship|designers?|consultants?|executives?|leads?|architects?|officers?|associates?|specialists?|administrators?|testers?|accountants?|teachers?|lecturers?|professors?|nurses?|trainees?|assistants?|co-?ordinators?|heads?|directors?|technicians?|operators?|supervisors?|recruiters?|writers?|editors?|marketers?|scientists?|representatives?|advisors?|apprentices?|freelancers?|founders?|sde|qa|devops|full[- ]?stack|front[- ]?end|back[- ]?end)\b/i;
const COMPANY = /\b(?:pvt|private|ltd|limited|inc|llp|llc|corp|corporation|technologies|technology|tech|solutions|systems|services|software|softwares|labs|consulting|consultancy|group|bank|hospital|industries|enterprises|studio|agency|infotech|global)\b/i;
const COLLEGE = /\b(?:university|college|institute|institution|school|academy|vidyalaya|vidyalayam|polytechnic|iit|nit|iiit|bits|jntu\w*|campus|vidya\w*|gurukul\w*)\b/i;

// ---- Dates ----
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const POINT = `(?:${MONTH}\\.?[\\s,'’-]*(?:19|20)?\\d{2}(?!\\d)|(?:0?[1-9]|1[0-2])\\s*[/.-]\\s*(?:19|20)\\d{2}|(?:19|20)\\d{2})`;
const NOW = '(?:present|current(?:ly)?|now|till\\s*(?:date|now)|to\\s*date|today|ongoing|continuing)';
const RANGE = new RegExp(`[([]?\\s*(?:from\\s+|since\\s+)?\\b(${POINT})\\s*(?:-|–|—|−|to|until|till)\\s*(${POINT}|${NOW})\\b\\.?\\s*[)\\]]?`, 'i');
const SINCE = new RegExp(`\\bsince\\s+(${POINT})`, 'i');
const YEAR = /\b(?:19[5-9]\d|20[0-4]\d)\b/g;

/** "June 2021" gives { month: '2021-06' }. A year alone gives { year: '2021' }, because the month is not known. */
function readPoint(text) {
  if (!text || new RegExp(NOW, 'i').test(text)) return { now: true };
  const name = text.toLowerCase().match(/[a-z]{3}/)?.[0];
  const digits = text.match(/\d{4}|\d{2}(?!.*\d)/)?.[0];
  const year = digits?.length === 2 ? `20${digits}` : digits;
  if (name) return { month: `${year}-${String(MONTHS.indexOf(name) + 1).padStart(2, '0')}`, year };
  const number = text.match(/^(\d{1,2})\s*[/.-]/)?.[1];
  return number ? { month: `${year}-${number.padStart(2, '0')}`, year } : { year };
}

/** Reads a full date the Indian way, day first, and returns YYYY-MM-DD. */
function readDate(text) {
  const clean = text.replace(/(\d)(?:st|nd|rd|th)\b/gi, '$1');
  let [, y, m, d] = clean.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/) ?? [];
  if (!y) [, d, m, y] = clean.match(/\b(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})\b/) ?? [];
  if (!y) [, d, m, y] = clean.match(new RegExp(`\\b(\\d{1,2})[\\s,.-]*(${MONTH})[\\s,.'-]*(\\d{4})\\b`, 'i')) ?? [];
  if (!y) [, m, d, y] = clean.match(new RegExp(`\\b(${MONTH})\\s*(\\d{1,2})[\\s,]+(\\d{4})\\b`, 'i')) ?? [];
  if (!y) return '';
  const month = Number(m) || MONTHS.indexOf(m.slice(0, 3).toLowerCase()) + 1;
  const value = `${y}-${String(month).padStart(2, '0')}-${d.padStart(2, '0')}`;
  const real = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(real.getTime()) && real.toISOString().startsWith(value) && real < new Date() ? value : '';
}

// ---- Text helpers ----
const tidy = (text) => text.replace(/\s+/g, ' ').replace(/\s(?:in|with|from|at|and)$/i, '').replace(/^[\s,;:|–—-]+|[\s,;:|–—-]+$/g, '').replace(/\(\s*\)/g, '').trim();
const cut = (text, max) => (text.length > max ? text.slice(0, max).replace(/\s+\S*$/, '') : text);
const nice = (text) => (text === text.toUpperCase() ? text.toLowerCase().replace(/(^|[\s.'-])\p{L}/gu, (c) => c.toUpperCase()) : text);
/** Splits on commas and similar, but not inside brackets: "AWS (EC2, S3), Git" gives two parts. */
const splitList = (text) => {
  const parts = [''];
  let depth = 0;
  for (const char of text) {
    if (char === '(') depth++;
    if (char === ')') depth = Math.max(0, depth - 1);
    if (/[,;|\t•·●\n]/.test(char) && !depth) parts.push('');
    else parts[parts.length - 1] += char;
  }
  return parts.map(tidy).filter(Boolean);
};
/** A bullet, or a line after a full stop, starts on a new row. */
const joinText = (lines) => lines.map((l, i) => (l.bullet || /[.;]$/.test(lines[i - 1]?.text ?? '') ? `\n${l.text}` : ` ${l.text}`)).join('').replace(/\t/g, ' ').replace(/ {2,}/g, ' ').trim();

/** Joins a line that was only wrapped to the next row. */
function mergeWrapped(lines) {
  const out = [];
  let bulletX = null;
  for (const line of lines) {
    const last = out[out.length - 1];
    const wrapped = last && !line.bullet && !headingOf(line.text) && ((bulletX !== null && line.x > bulletX + 3) || (last.text.length > 45 && /^[a-z(]/.test(line.text)));
    if (wrapped) last.text += ` ${line.text}`;
    else {
      out.push({ ...line });
      bulletX = line.bullet && line.x ? line.x : null;
    }
  }
  return out;
}

function headingOf(text) {
  if (text.length > 45) return null;
  let clean = text.toLowerCase().replace(/[:.\-–—_|]+$/, '').trim();
  if (/^(?:\p{L} ){3,}\p{L}$/u.test(clean)) clean = clean.replaceAll(' ', ''); // S K I L L S
  return SECTIONS.find(([, pattern]) => pattern.test(clean))?.[0] ?? null;
}

/** { top: lines before the first heading, skills: [...], ... } */
function splitSections(lines) {
  const sections = { top: [] };
  let current = 'top';
  for (const line of lines) {
    const heading = line.bullet ? null : headingOf(line.text);
    const [, label, rest] = line.text.match(/^([^:]{3,30}):\s*(.+)$/) ?? [];
    const inline = !heading && label && !line.bullet && ['skills', 'summary', 'certifications', 'top', 'personal', 'other', 'languages'].includes(current) && headingOf(label);
    if (heading) current = heading;
    else if (['summary', 'skills'].includes(inline) && current !== 'skills') current = inline;
    sections[current] ??= [];
    if (!heading) sections[current].push(inline === current && inline !== 'skills' && rest ? { ...line, text: rest } : line);
  }
  return sections;
}

// ---- Each part of the form ----
function readContact(lines, links, top) {
  const all = lines.map((l) => l.text).join('\n');
  const urls = [...links, ...(all.match(/(?:https?:\/\/|www\.)[^\s|,;)]+|(?:linkedin\.com|github\.com)\/[^\s|,;)]+/gi) ?? [])]
    .map((url) => (/^https?:/i.test(url) ? url : `https://${url}`).replace(/[.,]+$/, ''));
  const email = (all.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] ?? links.find((l) => l.startsWith('mailto:'))?.slice(7).split('?')[0] ?? '').toLowerCase();
  const phone = all.match(/(?<![\d/])(?:\+?91[\s-]*|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/)?.[0]
    ?? all.match(/(?<![\d/])(?:\+?91[\s-]*)?[6-9]\d{2}[\s-]\d{3}[\s-]\d{4}(?!\d)/)?.[0]
    ?? all.match(/\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}(?!\d)/)?.[0] ?? '';
  const topText = top.map((l) => l.text).join('\n');
  const site = topText.match(/(?:portfolio|website|web)\s*[:-]\s*((?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+\S*)/i)?.[1];
  const written = urls.find((url) => !/linkedin\.com|github\.com|@/i.test(url) && topText.includes(url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')));
  return {
    email,
    phone: phone.replace(/\s+/g, ' ').trim(),
    linkedinUrl: urls.find((url) => /linkedin\.com\/\w/i.test(url)) ?? '',
    githubUrl: urls.find((url) => /github\.com\/[\w-]+\/?$/i.test(url)) ?? '',
    portfolioUrl: site ? (/^https?:/i.test(site) ? site : `https://${site}`) : written ?? ''
  };
}

const notName = new RegExp(`${TITLE.source}|\\b(?:resume|curriculum|vitae|cv|page|india|phone|mobile|email|address|contact|linkedin|github|skills)\\b|\\b(?:${STATES}|${CITIES})\\b`, 'i');
function readName(lines, label) {
  const looksLikeName = (text) => {
    const words = text.split(' ');
    return /^[\p{L}.'’ -]+$/u.test(text) && words.length <= 5 && text.length >= 3 && text.length <= 50 && !notName.test(text) && !headingOf(text) && (words.length > 1 || text.length > 3);
  };
  const first = (text) => tidy(text.split(/[\t|,]/)[0].replace(/^(?:mr|mrs|ms|dr)\.?\s+/i, ''));
  const labelled = label(/^(?:full |candidate )?name$/);
  if (labelled && looksLikeName(first(labelled))) return nice(first(labelled));
  const biggest = [...lines.slice(0, 80)].filter((l) => l.size && looksLikeName(first(l.text))).sort((a, b) => b.size - a.size)[0];
  const usual = lines.slice(0, 6).find((l) => looksLikeName(first(l.text)));
  const top = biggest && usual && biggest.size > usual.size * 1.15 ? biggest : usual ?? biggest;
  return top ? nice(first(top.text)) : '';
}

function readPlace(top, personal, label) {
  const labelled = label(/^(?:(?:current|permanent|present|residential|home)\s+)?(?:address|location|residence|city)$/);
  const near = [labelled, ...top.map((l) => l.text), ...personal.map((l) => l.text)].filter(Boolean).filter((text) => text.length < 200);
  const line = near.find((text) => anyOf(STATES).test(text) || anyOf(CITIES).test(text)) ?? '';
  const state = line.match(anyOf(STATES))?.[0] ?? '';
  const city = line.match(anyOf(CITIES))?.[0] ?? (state && tidy(line.slice(0, line.indexOf(state)).split(/[,|\t]/).filter((p) => p.trim()).pop() ?? '')) ?? '';
  const pin = (labelled + '\n' + line).match(/(?<!\d)[1-9]\d{2}\s?\d{3}(?!\d)/)?.[0] ?? label(/^pin ?code$/).match(/\d{6}/)?.[0] ?? '';
  const full = labelled.split(',').length > 2 || (labelled && pin) ? labelled : '';
  const sameWord = city && city.toLowerCase() === state.toLowerCase();
  return { city: nice(/\d|@/.test(city) ? '' : city), state: sameWord ? '' : nice(state), pinCode: pin.replace(/\s/g, ''), address: cut(tidy(full), 200) };
}

// Highest first.
const DEGREES = [
  ['PhD', /\bph\.?\s?d\b|\bdoctorate\b|\bdoctor of\b/i],
  ['Master’s degree', /\bm\.?\s?(?:tech|sc|com|phil|e|s|a|arch|pharm(?:acy)?|ed)\b\.?(?=[\s,.(:–|\t-]|$)|\bm\.?\s?c\.?\s?a\b|\bm\.?\s?b\.?\s?a\b|\bmasters?\b|\bpgdm\b|\bpost[- ]?graduat\w+/i],
  ['Bachelor’s degree', /\bb\.?\s?(?:tech|sc|com|arch|pharm(?:acy)?|ed|des|e|a|s)\b\.?(?=[\s,.(:–|\t-]|$)|\bb\.?\s?c\.?\s?a\b|\bb\.?\s?b\.?\s?a\b|\bbachelors?\b|\bmbbs\b|\bll\.?b\b|\bgraduation\b/i],
  ['Diploma', /\bdiploma\b|\bpolytechnic\b|\biti\b/i],
  ['12th', /\b(?:12\s?th|xii(?:th)?|class (?:12|xii)|intermediate|higher secondary|senior secondary|h\.?s\.?c|puc|plus two)\b|\+2\b/i],
  ['10th', /\b(?:10\s?th|xth|class (?:10|x)|s\.?s\.?c|sslc|matric\w*|secondary school|high school)\b/i]
];
const degreeOf = (text) => DEGREES.findIndex(([, pattern]) => pattern.test(text));

function readScore(text) {
  const percent = text.match(/(\d{2,3}(?:\.\d+)?)\s*(?:%|percent)/i);
  if (percent && Number(percent[1]) <= 100) return `${percent[1]}%`;
  const grade = text.match(/\b(\d{1,2}(?:\.\d+)?)\s*\/\s*(10|4)(?:\.0)?\b/) ?? text.match(/\b(?:c?gpa|sgpa|grade)\b[\s:of–-]*(\d{1,2}(?:\.\d+)?)/i) ?? text.match(/\b(\d(?:\.\d+)?)\s*(?:c?gpa)\b/i);
  if (grade) return grade[2] ? `${grade[1]}/${grade[2]}` : grade[1];
  const marks = text.match(/\b(?:percentage|marks|aggregate|score)\b[\s:of–-]*(\d{2}(?:\.\d+)?)/i);
  return marks ? `${marks[1]}%` : '';
}

const TABLE_HEADING = /\b(?:course|degree|examination|exam|qualification|institut\w+|college|board|university|school|years?|passing|percentage|marks|c?gpa|grade|specialization)\b/gi;

/** In a PDF table each cell comes alone. Puts the cells of one row back on one line. */
function joinRows(lines) {
  const rows = [];
  for (const line of lines) {
    const from = line.y ? rows.findLastIndex((row, i) => i >= rows.length - 6 && row.y && Math.abs(row.y - line.y) < 4 && line.x > row.x + 20) : -1;
    if (from < 0) rows.push({ ...line });
    else {
      const row = rows.splice(from);
      rows.push({ ...line, y: row[0].y, text: `${row.map((l) => l.text).join(' ')}\t${line.text}` });
    }
  }
  return rows.filter(({ text }) => /\d/.test(text) || (text.match(TABLE_HEADING) ?? []).length < 3);
}

function readEducation(all) {
  const lines = joinRows(all);
  const entries = [];
  const collegeFirst = lines.length > 0 && degreeOf(lines[0].text) < 0;
  for (const { text } of lines) {
    const degree = degreeOf(text);
    const last = entries[entries.length - 1];
    const startsNew = collegeFirst ? COLLEGE.test(text) && (!last || last.level >= 0) && (degree < 0 || last?.level !== degree) : degree >= 0;
    // "Diploma" and "Polytechnic College" on two lines are one entry.
    const same = last && degree >= 0 && last.level === degree && !last.text.some((t) => COLLEGE.test(t));
    if (!last || (startsNew && !same) || (collegeFirst && degree >= 0 && last.level >= 0 && last.level !== degree)) entries.push({ level: degree, text: [text] });
    else {
      last.text.push(text);
      if (last.level < 0) last.level = degree;
    }
  }
  const real = entries.filter((e) => e.level >= 0);
  if (!real.length) return {};
  const best = real.reduce((a, b) => (b.level < a.level ? b : a));
  const score = (name) => readScore((real.find((e) => DEGREES[e.level][0] === name)?.text ?? []).join('\n'));

  const noDates = (text) => text.replace(new RegExp(RANGE.source, 'gi'), '\t').replace(new RegExp(`[([]?\\s*(?:${MONTH}\\.?[\\s,-]*)?\\b(?:19|20)\\d{2}\\b\\s*[)\\]]?`, 'gi'), '\t');
  const noScore = (text) => text.replace(/[([]?\s*(?:(?:c?gpa|sgpa|percentage|marks|aggregate|score|with|grade)\b[\s:of–-]*)*\d{1,3}(?:\.\d+)?\s*(?:%|\/\s*(?:10|4)(?:\.0)?\b|\s?c?gpa\b)\s*[)\]]?/gi, '\t').replace(/\b(?:c?gpa|sgpa|percentage|marks|aggregate|score)\b[\s:of–-]*\d+(?:\.\d+)?/gi, '\t');
  const parts = best.text.flatMap((text) => noScore(noDates(text)).split(/[\t|]|\s[–—-]\s|\s(?:from|at)\s/i)).map(tidy).filter(Boolean);
  const degreePart = parts.find((part) => degreeOf(part) === best.level) ?? '';
  const pieces = degreePart.split(',').map(tidy);
  const inside = pieces.findIndex((piece) => COLLEGE.test(piece));
  const collegePart = parts.find((part) => part !== degreePart && COLLEGE.test(part)) ?? (inside > 0 ? pieces.slice(inside).join(', ') : '');
  const course = inside > 0 ? pieces.slice(0, inside).join(', ') : inside === 0 && pieces.length === 1 && collegePart ? '' : degreePart;
  const years = best.text.join(' ').match(YEAR) ?? [];
  return {
    qualification: DEGREES[best.level][0],
    course: cut(tidy(course.replace(/^(?:degree|course|qualification)\s*:\s*/i, '')), 120),
    college: cut(tidy(collegePart.replace(/^(?:college|university|institute|school)\s*:\s*/i, '')), 160),
    graduationYear: years.length ? String(Math.max(...years.map(Number))) : '',
    score: readScore(best.text.join('\n')),
    twelfthScore: score('12th'),
    tenthScore: score('10th')
  };
}

/** Jobs start where a date range is written. The company and title are on that line or right next to it. */
function readJobs(lines) {
  const starts = lines.flatMap((line, i) => (!line.bullet || line.text.length < 110) && (RANGE.test(line.text) || SINCE.test(line.text)) ? [i] : []);
  const header = (line) => line && !line.bullet && line.text.length < 100 && !/[.]$/.test(line.text.replace(/\b(?:ltd|inc|pvt|co)\.$/i, '')) && !/^(?:responsibilities|roles?\b.*:|description|technologies|environment|tools|key )/i.test(line.text);
  const used = new Set();
  const found = starts.map((at) => {
    const own = lines[at].text.replace(RANGE, '\t').replace(SINCE, '\t').replace(/^\s*(?:duration|period|dates?|tenure)\s*[:-]?\s*(?=\t)/i, '');
    const around = [own];
    const enough = () => {
      const text = around.join('\t');
      return TITLE.test(text) && text.split(/[\t|,]|\s[–—-]\s|\sat\s|@/).map(tidy).filter(Boolean).length > 1;
    };
    used.add(at);
    let first = at;
    let last = at;
    // Look above first (title, company, then dates), then below.
    for (let i = at - 1; i >= Math.max(0, at - 2) && !enough() && header(lines[i]) && !used.has(i); i--) {
      around.unshift(lines[i].text);
      used.add(i);
      first = i;
    }
    for (let i = at + 1; i <= at + 2 && !enough() && header(lines[i]) && !starts.includes(i); i++) {
      around.push(lines[i].text);
      used.add(i);
      last = i;
    }
    return { at, first, last, around };
  });
  return found.map(({ at, last, around }, index) => {
    const parts = around.flatMap((text) => text.split(/[\t|]|\s[–—-]\s|\s(?:at|@)\s|,(?=\s)/)).map((p) => tidy(p.replace(/^(?:company|organi[sz]ation|employer|client|role|designation|position|title|duration)(?:\s*name)?\s*[:-]\s*/i, ''))).filter(Boolean);
    const isTitle = (part) => TITLE.test(part) && !(COMPANY.test(part) && /\b(?:pvt|ltd|limited|inc|llp)\b/i.test(part));
    const title = parts.find(isTitle) ?? '';
    const rest = parts.filter((part) => part !== title && !new RegExp(`^(?:${STATES}|${CITIES}|india|remote|hybrid|on-?site|full[- ]?time|part[- ]?time|contract)$`, 'i').test(part) && !/^(?:pvt\.?\s*)?ltd\.?$/i.test(part));
    const company = rest.find((part) => COMPANY.test(part)) ?? rest[0] ?? '';
    const [, start, end] = lines[at].text.match(RANGE) ?? [null, lines[at].text.match(SINCE)?.[1], 'now'];
    const from = readPoint(start);
    const to = readPoint(end);
    const about = joinText(lines.slice(last + 1, found[index + 1]?.first ?? lines.length)).replace(/^(?:roles?\s*(?:&|and)\s*)?responsibilities\s*:?\s*/i, '');
    // The form needs a month. When only years are written, they go in the description.
    const years = from.month ? '' : `${from.year} to ${to.now ? 'now' : to.year}\n`;
    return { now: Boolean(to.now), company: cut(company, 120), title: cut(title, 120), from: from.month ?? '', to: from.month ? to.month ?? '' : '', about: cut(years + about, 1000).trim(), firstYear: from.year, lastYear: to.year };
  }).filter((job) => job.company || job.title).sort((a, b) => b.now - a.now || (b.lastYear ?? 0) - (a.lastYear ?? 0)).slice(0, 15);
}

function readProjects(all) {
  const lines = all.map((line) => ({ ...line, text: tidy(line.text.replace(RANGE, '').replace(new RegExp(`[\\t(|,–-]\\s*${POINT}\\s*\\)?$|^${POINT}$`, 'i'), '')) })).filter((line) => line.text);
  const projects = [];
  const isTitle = ({ text, bullet }, next) => !bullet && text.length < 100 && !/[.]$/.test(text) && !/^(?:technolog|tools|tech stack|description|role|duration|environment|responsib|team|link|url|https?:|github|live)/i.test(text) && (next?.bullet || !projects.length || projects[projects.length - 1].about);
  const allBullets = lines.length > 0 && lines.every((l) => l.bullet);
  lines.forEach((line, i) => {
    const url = line.text.match(/https?:\/\/[^\s|,)]+/)?.[0] ?? '';
    const last = projects[projects.length - 1];
    if (allBullets || isTitle(line, lines[i + 1])) {
      const [, head, rest] = line.text.replace(url, '').match(/^(.{3,80}?)(?:\s[–—-]\s|:\s|\t|\s?\|\s?)(.+)$/) ?? [null, line.text.replace(url, ''), ''];
      const title = tidy(head.replace(RANGE, '').replace(/^(?:project\s*(?:\d+|title|name)?\s*[:.)-]\s*|\d+[.)]\s*)/i, ''));
      const about = tidy((rest ?? '').replace(RANGE, ''));
      if (title) projects.push({ title: cut(title, 120), link: url, about });
    } else if (last) {
      if (!last.link) last.link = url;
      last.about = cut(`${last.about}${last.about && line.bullet ? '\n' : ' '}${line.text.replace(/\t/g, ' ')}`.trim(), 1000);
    }
  });
  return projects.slice(0, 10);
}

function readSkills(lines) {
  const people = anyOf(LANGUAGES);
  const parts = lines.flatMap(({ text }) => splitList(text.replace(/^[^:,(]{2,40}:\s*/, '').replace(/^(.*,.*,?.*)\s+and\s+([^,]+)$/i, '$1, $2')))
    .map((part) => part.replace(/^(?:and|&)\s+/i, '').replace(/\.$/, ''))
    .filter((part) => part.length > 0 && part.length <= 40 && part.split(' ').length <= 4 && !people.test(part) && !/^\d+%?$/.test(part));
  return [...new Map(parts.map((part) => [part.toLowerCase(), part])).values()].slice(0, 20);
}

function countYears(jobs, text) {
  const said = text.match(/(\d{1,2})(?:\.\d+)?\s*\+?\s*(?:years?|yrs?)(?:\s*(?:and\s*)?\d+\s*months?)?['’]?\s+(?:\w+\s+){0,5}?(?:experience|exp)\b/i) ?? text.match(/experience\s*(?:of|:|-)?\s*(\d{1,2})(?:\.\d+)?\s*\+?\s*(?:years?|yrs?)/i);
  if (said) return said[1];
  const months = new Set(); // a set, so two jobs at the same time count once
  const today = new Date();
  for (const { from, to } of jobs) {
    if (!from) return '';
    const [year, month] = from.split('-').map(Number);
    const [endYear, endMonth] = to ? to.split('-').map(Number) : [today.getFullYear(), today.getMonth() + 1];
    for (let m = year * 12 + month; m < endYear * 12 + endMonth; m++) months.add(m);
  }
  return jobs.length ? String(Math.floor(months.size / 12)) : '';
}

/** lines: [{ text, bullet, size, x }], links: ['https://...']. Returns form fields that have a value. */
export function parseResume({ lines: raw, links = [] }) {
  const lines = mergeWrapped(raw);
  if (lines.reduce((sum, l) => sum + l.text.length, 0) < 40) return {}; // a scanned picture has no text
  const sections = splitSections(lines);
  const get = (name) => sections[name] ?? [];

  /** The value after a label, such as "Date of birth: 14 May 2003". */
  const label = (pattern) => {
    for (const [i, { text }] of lines.entries()) {
      for (const part of text.split('|')) {
        const [, name, value] = part.match(/^\s*([^:\t]{2,30}?)\s*[:\t]\s*[:-]?\s*(.+)$/) ?? [];
        if (name && pattern.test(name.toLowerCase().replace(/[.]/g, '').trim())) return value.trim();
      }
      if (pattern.test(text.toLowerCase().replace(/[.:]/g, '').trim()) && lines[i + 1] && !headingOf(lines[i + 1].text)) return lines[i + 1].text;
    }
    return '';
  };

  const name = readName(lines, label);
  const summary = cut(get('summary').some((l) => l.bullet) ? joinText(get('summary')) : tidy(get('summary').map((l) => l.text).join(' ')), 3000);
  const work = readJobs(get('experience'));
  const isIntern = (job) => /\b(?:intern|internship|trainee|apprentice)\b/i.test(job.title);
  const jobs = work.filter((job) => !isIntern(job));
  const experienced = jobs.length > 0;
  const show = (job) => [[job.title, job.company].filter(Boolean).join(', '), [job.from, job.from && (job.to || 'now')].filter(Boolean).join(' to '), job.about].filter(Boolean).join('\n');
  const internships = [joinText(get('internships')), ...work.filter(isIntern).map(show)].filter(Boolean).join('\n\n');

  const top = get('top');
  const role = top.slice(0, 8).flatMap((l) => l.text.split(/[\t|]/)).map(tidy).find((text) => TITLE.test(text) && text.length < 90 && !/@|\d{5}|[.]$/.test(text) && text !== name);
  const headline = role ? nice(role) : jobs.find((job) => job.title)?.title ?? '';

  const languageText = [label(/^languages?(?: known| spoken)?$/), ...get('languages').map((l) => l.text)].join(' ');
  const languages = [...new Set((languageText.match(anyOf(LANGUAGES, 'gi')) ?? []).map(nice))].join(', ');
  const notice = label(/^notice period$/);
  const birth = label(/^(?:date of birth|dob|d o b|birth ?date|born)(?: on)?$/);
  const gender = (label(/^(?:gender|sex)$/).match(/\b(?:female|male|other)\b/i)?.[0] ?? '').toLowerCase();

  const found = {
    type: experienced ? 'EXPERIENCED' : 'FRESHER',
    name,
    ...readContact(lines, links, [...top, ...get('personal')]),
    ...readPlace(top.filter((l) => l.text !== name), get('personal'), label),
    dateOfBirth: readDate(birth),
    gender: gender && gender[0].toUpperCase() + gender.slice(1),
    ...readEducation(get('education')),
    headline: cut(headline, 120),
    summary,
    skills: readSkills(get('skills')).join(', '),
    languages,
    certifications: cut(get('certifications').map((l) => tidy(l.text)).filter(Boolean).join(', '), 1000),
    preferredLocation: cut(label(/^preferred (?:work )?location$/), 120),
    internships: cut(internships, 2000),
    projects: readProjects(get('projects')),
    experienceYears: experienced ? countYears(jobs, `${summary}\n${top.map((l) => l.text).join('\n')}`) : '',
    noticePeriod: /immediate|available now/i.test(notice) ? 'Available now' : ['15 days', '30 days', '60 days', '90 days'].find((option) => notice.toLowerCase().startsWith(option)) ?? '',
    jobs: jobs.map(({ company, title, from, to, about }) => ({ company, title, from, to, about }))
  };
  return Object.fromEntries(Object.entries(found).filter(([, value]) => (Array.isArray(value) ? value.length : value)));
}