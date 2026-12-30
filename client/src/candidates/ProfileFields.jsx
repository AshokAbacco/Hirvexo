// The candidate form. The registration page and My profile use the same fields, so they always match.
import { useState } from 'react';
import { BriefcaseBusiness, FileText, GraduationCap, Plus, Trash2, Upload } from 'lucide-react';
import { Button, Field, Skills } from '../ui.jsx';

export const EMPTY = {
  type: 'FRESHER', name: '', email: '', password: '', phone: '', dateOfBirth: '', gender: '', address: '', city: '', state: '', pinCode: '',
  qualification: '', course: '', college: '', graduationYear: '', score: '',
  headline: '', summary: '', skills: '', languages: '', certifications: '', preferredLocation: '', linkedinUrl: '', githubUrl: '', portfolioUrl: '',
  preferredRole: '', availableFrom: '', tenthScore: '', twelfthScore: '', internships: '', projects: [],
  experienceYears: '', noticePeriod: '', currentSalary: '', expectedSalary: '', jobs: []
};
const NEW_JOB = { company: '', title: '', from: '', to: '', about: '' };
const NEW_PROJECT = { title: '', link: '', about: '' };

/** Commas inside brackets stay, so "AWS (EC2, S3)" is one skill. */
export const listSkills = (text) => [...new Set(text.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean))];

/** Leaves out entries the candidate added but never filled in. */
const withText = (items) => items.filter((item) => Object.values(item).some(Boolean));

/** Saved profile to form values, and form values to what the server expects. */
export const toForm = (profile) => ({
  ...EMPTY,
  ...profile,
  skills: profile.skills.join(', '),
  dateOfBirth: profile.dateOfBirth?.slice(0, 10) ?? '',
  availableFrom: profile.availableFrom?.slice(0, 10) ?? ''
});
export const toBody = (form) => ({ ...form, skills: listSkills(form.skills), jobs: withText(form.jobs), projects: withText(form.projects) });

// ---- Resume ----
export const RESUME_TYPES = '.pdf,.doc,.docx';
/** Says what is wrong with a file, or nothing when it is fine. */
export const resumeProblem = (file) => {
  if (!/\.(pdf|docx?)$/i.test(file.name)) return 'Choose a PDF or Word file.';
  if (file.size > 5 * 1024 * 1024) return 'Choose a file smaller than 5 MB.';
  return '';
};
export const fileSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** The invisible file input covers the whole box, so clicking and dropping a file both work. */
export function ResumePicker({ file, onPick, children }) {
  const [problem, setProblem] = useState('');
  const pick = (e) => {
    const chosen = e.target.files[0];
    const wrong = chosen ? resumeProblem(chosen) : '';
    setProblem(wrong);
    if (wrong) e.target.value = '';
    onPick(chosen && !wrong ? chosen : null);
  };
  return (
    <div>
      <div className="relative flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-magenta bg-card px-5 py-6 text-center focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-magenta hover:bg-petal sm:flex-row sm:text-left">
        <span aria-hidden="true" className="grid size-13 shrink-0 place-items-center rounded-full bg-blush text-magenta-dark">{file ? <FileText /> : <Upload />}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold break-words">{file ? file.name : 'Upload your resume'}</span>
          <span className="block text-sm text-muted">{file ? fileSize(file.size) : 'PDF or Word file, up to 5 MB'}</span>
        </span>
        <span aria-hidden="true" className="rounded-xl bg-magenta px-5 py-2.5 font-bold text-white">{file ? 'Change file' : 'Choose file'}</span>
        <input type="file" aria-label="Upload your resume" required accept={RESUME_TYPES} onChange={pick} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </div>
      {!problem && children}
      {problem && <p role="alert" className="mt-2 font-semibold text-magenta-dark">{problem}</p>}
    </div>
  );
}

// ---- Fresher or Experienced ----
const TYPES = [
  ['FRESHER', 'Fresher', 'I have no work experience yet', GraduationCap],
  ['EXPERIENCED', 'Experienced', 'I have worked before', BriefcaseBusiness]
];
export const TypePicker = ({ legend = 'I am registering as', value, onChange }) => (
  <fieldset>
    <legend className="mb-2 text-lg font-extrabold">{legend}</legend>
    <div className="grid gap-3 sm:grid-cols-2">
      {TYPES.map(([key, label, note, Icon]) => (
        <label key={key} className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-magenta ${value === key ? 'border-magenta bg-petal' : 'border-line bg-white hover:border-pink'}`}>
          <input type="radio" name="type" value={key} checked={value === key} onChange={() => onChange(key)} className="size-5 shrink-0 accent-magenta" />
          <span className="flex-1"><span className="block font-bold">{label}</span><span className="block text-sm text-muted">{note}</span></span>
          <Icon aria-hidden="true" className="size-7 shrink-0 text-magenta" />
        </label>
      ))}
    </div>
  </fieldset>
);

// ---- Small form parts ----
const Select = ({ options, ...props }) => (
  <Field as="select" {...props}>
    <option value="">Choose</option>
    {options.map((option) => <option key={option}>{option}</option>)}
  </Field>
);
const Grid = ({ children }) => <div className="grid items-start gap-4 sm:grid-cols-2">{children}</div>;
const WIDE = 'sm:col-span-2';
const MONTH = { type: 'month', pattern: '\\d{4}-\\d{2}', placeholder: 'YYYY-MM', min: '1960-01' };

/** A list the candidate can add to: jobs or projects. */
function Entries({ name, items, empty, onChange, startsOpen, children }) {
  const shown = startsOpen && !items.length ? [empty] : items;
  const change = (index, field, value) => onChange(shown.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  return (
    <div className="grid gap-4">
      {shown.map((item, index) => (
        <fieldset key={index} className="rounded-2xl border border-line bg-white p-4 sm:p-5">
          <legend className="sr-only">{`${name} ${index + 1}`}</legend>
          <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
            <h3 aria-hidden="true">{startsOpen && index === 0 ? 'Current or latest job' : `${name} ${index + 1}`}</h3>
            {!(startsOpen && shown.length === 1) && <button type="button" onClick={() => onChange(shown.filter((_, i) => i !== index))} aria-label={`Remove ${name.toLowerCase()} ${index + 1}`} className="grid size-11 place-items-center rounded-lg text-magenta-dark hover:bg-petal"><Trash2 className="size-5" /></button>}
          </div>
          <Grid>{children((field) => ({ value: item[field] ?? '', onChange: (e) => change(index, field, e.target.value) }))}</Grid>
        </fieldset>
      ))}
      <Button kind="secondary" className="justify-self-start" onClick={() => onChange([...shown, empty])}><Plus className="size-5" />{`Add ${shown.length ? 'another' : 'a'} ${name.toLowerCase()}`}</Button>
    </div>
  );
}

/** Every section of the form. Only the name and email are required. `Section` draws the box, so each page can use its own look. */
export function ProfileFields({ form, bind, setForm, Section, emailNote, children }) {
  const set = (field) => (value) => setForm((old) => ({ ...old, [field]: value }));
  const fresher = form.type === 'FRESHER';
  const skills = listSkills(form.skills);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <Section title="Personal and contact details">
        <Grid>
          <Field label="Full name" autoComplete="name" required maxLength={100} {...bind('name')} />
          <Field label="Email address" type="email" autoComplete="email" required hint={emailNote} {...bind('email')} />
          <Field label="Phone number" type="tel" autoComplete="tel" maxLength={30} placeholder="+91 98765 43210" {...bind('phone')} />
          <Field label="Date of birth" type="date" autoComplete="bday" min="1920-01-01" max={today} {...bind('dateOfBirth')} />
          <Select label="Gender" options={['Female', 'Male', 'Other', 'Prefer not to say']} {...bind('gender')} />
          <Field label="City" autoComplete="address-level2" maxLength={80} {...bind('city')} />
          <Field label="State" autoComplete="address-level1" maxLength={80} {...bind('state')} />
          <Field label="PIN code" autoComplete="postal-code" inputMode="numeric" maxLength={12} {...bind('pinCode')} />
          <Field label="Address" autoComplete="street-address" maxLength={200} className={WIDE} {...bind('address')} />
        </Grid>
      </Section>

      <Section title="Education">
        <Grid>
          <Select label="Highest qualification" options={['10th', '12th', 'Diploma', 'Bachelor’s degree', 'Master’s degree', 'PhD', 'Other']} {...bind('qualification')} />
          <Field label="Course and subject" maxLength={120} placeholder="B.Tech, Computer Science" {...bind('course')} />
          <Field label="College or school" maxLength={160} {...bind('college')} />
          <Field label="Passing year" type="number" min={1950} max={2040} placeholder="2026" {...bind('graduationYear')} />
          <Field label="Percentage or CGPA" maxLength={20} placeholder="82% or 8.2" {...bind('score')} />
          {fresher && <Field label="12th marks" maxLength={20} placeholder="85%" {...bind('twelfthScore')} />}
          {fresher && <Field label="10th marks" maxLength={20} placeholder="88%" {...bind('tenthScore')} />}
        </Grid>
      </Section>

      <Section title="Skills and summary">
        <Grid>
          <Field label="Headline" maxLength={120} className={WIDE} placeholder={fresher ? 'Computer Science graduate' : 'Full Stack Developer'} {...bind('headline')} />
          <Field label="Skills, separated by commas" className={WIDE} placeholder="React, Node.js, PostgreSQL" {...bind('skills')} />
          {skills.length > 0 && <div className={WIDE}><Skills list={skills} /></div>}
          <Field label="About you" as="textarea" rows={4} maxLength={3000} className={WIDE} hint="Reviewers read this first. Names, links, years and contact details are hidden during screening." {...bind('summary')} />
          <Field label="Languages you speak" maxLength={200} placeholder="English, Hindi" {...bind('languages')} />
          <Field label="Certifications" maxLength={1000} {...bind('certifications')} />
        </Grid>
      </Section>

      {fresher ? (
        <>
          <Section title="Job preferences">
            <Grid>
              <Field label="Job you are looking for" maxLength={120} placeholder="Junior Developer" {...bind('preferredRole')} />
              <Field label="Preferred work location" maxLength={120} placeholder="Bengaluru or remote" {...bind('preferredLocation')} />
              <Field label="Available from" type="date" {...bind('availableFrom')} />
            </Grid>
          </Section>
          <Section title="Projects and internships">
            <div className="grid gap-4">
              <Entries name="Project" items={form.projects} empty={NEW_PROJECT} onChange={set('projects')}>
                {(item) => (
                  <>
                    <Field label="Project name" maxLength={120} {...item('title')} />
                    <Field label="Link" type="url" maxLength={300} placeholder="https://" {...item('link')} />
                    <Field label="What you did" as="textarea" rows={3} maxLength={1000} className={WIDE} {...item('about')} />
                  </>
                )}
              </Entries>
              <Field label="Internships or training" as="textarea" rows={3} maxLength={2000} placeholder="Company, dates and what you learned" {...bind('internships')} />
            </div>
          </Section>
        </>
      ) : (
        <>
          <Section title="Work experience">
            <Entries name="Job" items={form.jobs} empty={NEW_JOB} onChange={set('jobs')} startsOpen>
              {(item) => (
                <>
                  <Field label="Company" maxLength={120} {...item('company')} />
                  <Field label="Job title" maxLength={120} {...item('title')} />
                  <Field label="Started" {...MONTH} {...item('from')} />
                  <Field label="Ended" hint="Leave empty if you still work here" {...MONTH} {...item('to')} />
                  <Field label="What you did" as="textarea" rows={3} maxLength={1000} className={WIDE} {...item('about')} />
                </>
              )}
            </Entries>
          </Section>
          <Section title="Experience and preferences">
            <Grid>
              <Field label="Total years of experience" type="number" min={0} max={60} hint="Enter 0 for less than one year" {...bind('experienceYears')} />
              <Select label="Notice period" options={['Available now', '15 days', '30 days', '60 days', '90 days']} {...bind('noticePeriod')} />
              <Field label="Current yearly salary in ₹" type="number" min={0} max={2000000000} {...bind('currentSalary')} />
              <Field label="Expected yearly salary in ₹" type="number" min={0} max={2000000000} {...bind('expectedSalary')} />
              <Field label="Preferred work location" maxLength={120} placeholder="Bengaluru or remote" {...bind('preferredLocation')} />
            </Grid>
          </Section>
        </>
      )}

      <Section title="Links">
        <Grid>
          <Field label="LinkedIn" type="url" maxLength={300} placeholder="https://" {...bind('linkedinUrl')} />
          <Field label="GitHub" type="url" maxLength={300} placeholder="https://" {...bind('githubUrl')} />
          <Field label="Portfolio" type="url" maxLength={300} placeholder="https://" {...bind('portfolioUrl')} />
        </Grid>
      </Section>
      {children}
    </>
  );
}