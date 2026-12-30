// Create Your Account: only for candidates. The photo is client/public/LoginBg.png, the same as the login page.
import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, House, LoaderCircle, UserRoundPlus } from 'lucide-react';
import { api, getSession, HOME, saveSession } from '../api.js';
import { Field, LinkButton, useAction, useForm } from '../ui.jsx';
import { EMPTY, ProfileFields, ResumePicker, toBody, TypePicker } from './ProfileFields.jsx';
import { readResume } from './readResume.js';

const Section = ({ title, children }) => (
  <section className="border-t border-line pt-6">
    <h2 className="mb-4 text-xl">{title}</h2>
    {children}
  </section>
);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Puts the details from the resume into the form. What the candidate typed is never replaced. */
function useAutofill(setForm) {
  const [message, setMessage] = useState('');
  const filled = useRef({}); // what the last resume put in the form
  const latest = useRef(null);

  const fill = async (file) => {
    latest.current = file;
    setMessage(file ? 'reading' : '');
    let found = {};
    try {
      if (file) found = await readResume(file);
    } catch (error) {
      console.warn('The resume could not be read.', error);
    }
    if (latest.current !== file) return; // another file was chosen in the meantime
    const before = filled.current;
    filled.current = found;
    setForm((form) => Object.fromEntries(Object.entries(form).map(([field, value]) => {
      const untouched = same(value, EMPTY[field]) || same(value, before[field]);
      return [field, untouched ? found[field] ?? EMPTY[field] : value];
    })));
    if (file) setMessage(Object.keys(found).length > 1 ? 'We filled in the details from your resume. Please check them, and add anything that is missing.' : 'We could not read the details in this file. You can still use it, and fill in the form yourself.');
  };
  return [fill, message];
}

export default function Register() {
  const [form, bind, setForm] = useForm(EMPTY);
  const [resume, setResume] = useState(null);
  const [autofill, message] = useAutofill(setForm);
  const [visible, setVisible] = useState(false);
  const [run, busy] = useAction();
  const navigate = useNavigate();
  const { state } = useLocation();
  const session = getSession();
  if (session) return <Navigate to={state?.from ?? HOME[session.user.role]} replace />;

  const submit = (e) => {
    e.preventDefault();
    const body = new FormData();
    body.append('data', JSON.stringify(toBody(form)));
    body.append('resume', resume);
    run(() => api.post('/candidates/register', body), 'Your account is ready.', (created) => {
      saveSession(created);
      navigate(state?.from ?? HOME.CANDIDATE, { replace: true });
    });
  };

  return (
    <div className="relative min-h-dvh">
      <div aria-hidden="true" className="fixed inset-0 bg-[#F3E9FD] bg-[url(/LoginBg.png)] bg-cover bg-left" />
      <div aria-hidden="true" className="fixed inset-0 bg-linear-to-b from-white/85 via-white/20 to-transparent" />
      <div className="relative mx-auto grid max-w-[1700px] items-start gap-6 px-4 py-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-10 lg:px-[4.4vw]">
        <div className="lg:sticky lg:top-6">
          <Link to="/" className="inline-flex items-center gap-3 rounded-lg">
            <img src="/logo.svg" alt="" className="h-10" />
            <span><span className="block text-3xl leading-none font-extrabold tracking-tight">Hirvexo</span><span className="mt-1 block text-xs font-bold">Smart Hiring. Stronger Teams.</span></span>
          </Link>
          <p className="mt-6 hidden text-3xl leading-tight font-extrabold tracking-tight lg:block xl:text-4xl">Your next job starts here</p>
          <p className="mt-2 hidden max-w-72 font-medium lg:block">Upload your resume and we fill in the form for you.</p>
        </div>

        <main className="min-w-0 rounded-3xl bg-white px-4 py-7 shadow-[0_20px_60px_rgb(60_5_110/0.28)] sm:px-9">
          <span aria-hidden="true" className="mx-auto grid size-18 place-items-center rounded-full bg-blush"><UserRoundPlus className="size-9" /></span>
          <h1 className="mt-3 text-center text-2xl sm:text-3xl">Create Your Account</h1>
          <p className="mt-1 mb-6 text-center text-muted">Only your resume, name, email and password are required</p>

          <form onSubmit={submit} className="grid gap-7">
            <ResumePicker file={resume} onPick={(file) => { setResume(file); autofill(file); }}>
              <p role="status" className={message ? 'mt-3 flex items-center gap-2 font-semibold' : 'sr-only'}>
                {message === 'reading' ? <><LoaderCircle className="size-5 shrink-0 animate-spin text-magenta" />Reading your resume</> : message}
              </p>
            </ResumePicker>
            <TypePicker value={form.type} onChange={(type) => setForm((old) => ({ ...old, type }))} />
            <ProfileFields form={form} bind={bind} setForm={setForm} Section={Section} emailNote="You will log in with this email">
              <Section title="Create a password">
                <div className="relative sm:max-w-sm">
                  <Field label="Password" type={visible ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} hint="Use at least 8 characters" {...bind('password')} />
                  <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)} className="absolute top-[2.1rem] right-1.5 grid size-10 place-items-center rounded-lg bg-white text-muted hover:text-ink">{visible ? <Eye /> : <EyeOff />}</button>
                </div>
              </Section>
            </ProfileFields>
            <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
              <LinkButton kind="secondary" to="/" className="order-2 min-h-12 sm:order-1"><House className="size-5" />Back to Home</LinkButton>
              <button type="submit" disabled={busy} className="order-1 flex min-h-12 items-center justify-center gap-3 rounded-xl bg-linear-to-r from-[#EC0A8C] to-[#BC1F83] text-lg font-bold text-white transition hover:brightness-90 sm:order-2">{busy ? 'Please wait' : 'Create account'}{!busy && <ArrowRight className="size-5" />}</button>
            </div>
          </form>
          <p className="mt-6 text-center">Already have an account? <Link to="/login" state={state} className="font-bold text-magenta-dark underline underline-offset-4">Login</Link></p>
        </main>
      </div>
    </div>
  );
}