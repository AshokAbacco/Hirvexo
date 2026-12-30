// One login page for every account, and the page to create an account.
// The background picture is client/public/LoginBg.png.
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, House, LockKeyhole, Mail, UserRound, UserRoundPlus } from 'lucide-react';
import { api, getSession, HOME, saveSession } from './api.js';
import { useAction, useForm } from './ui.jsx';

// A soft light layer behind the welcome text, so the words stay readable on any photo.
const LIGHT = { background: 'radial-gradient(ellipse 60% 46% at 0% 0%, rgb(255 250 255 / 0.97) 0%, rgb(255 250 255 / 0.92) 62%, transparent 100%)' };

function AuthPage({ title, note, icon: Icon, children }) {
  return (
    <div className="relative min-h-dvh bg-[#F3E6FB] bg-[url(/LoginBg.png)] bg-cover bg-[position:0_25%] text-[#2A0A4F]">
      <div aria-hidden="true" className="absolute inset-0 hidden lg:block" style={LIGHT} />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-96 bg-linear-to-b from-white/95 via-white/85 via-55% to-transparent lg:hidden" />
      <div className="relative mx-auto flex min-h-dvh max-w-[1900px] flex-col gap-5 px-5 py-6 sm:px-10 lg:flex-row lg:justify-between lg:gap-10 lg:px-[4.4vw]">
        <div className="lg:w-[44%]">
          <Link to="/" className="inline-flex items-center gap-2.5 rounded-lg">
            <img src="/logo.svg" alt="" className="h-9 lg:h-[clamp(2.1rem,2.8vw,3.2rem)]" />
            <span>
              <span className="block text-2xl leading-none font-extrabold tracking-tight lg:text-[clamp(1.5rem,2vw,2.4rem)]">Hirvexo</span>
              <span className="mt-1 block text-xs font-bold lg:text-[clamp(0.72rem,0.8vw,0.95rem)]">Smart Hiring. Stronger Teams.</span>
            </span>
          </Link>
          <p className="mt-4 text-2xl leading-tight font-extrabold tracking-tight lg:mt-[1.1vw] lg:text-[clamp(1.7rem,2.6vw,3.2rem)]">Welcome to Hirvexo</p>
          <p className="text-lg leading-tight font-bold tracking-tight lg:text-[clamp(1.15rem,1.75vw,2.2rem)]">Smart Hiring. <span className="text-[#C9026F]">Stronger Teams.</span></p>
          <p className="mt-[0.6vw] hidden max-w-[19vw] text-[clamp(0.85rem,1vw,1.25rem)] leading-snug font-semibold lg:block">Find talent, build amazing teams, and grow together.</p>
          <span aria-hidden="true" className="mt-[0.7vw] hidden h-1 w-[4vw] rounded-full bg-[#F0058A] lg:block" />
        </div>

        <main className="my-auto w-full max-w-[28rem] self-center rounded-3xl bg-white px-5 py-6 shadow-[0_20px_60px_rgb(60_5_110/0.28)] sm:px-9 lg:mr-[1.5vw] lg:w-[31%] lg:max-w-[34rem] lg:min-w-[25rem]">
          <span aria-hidden="true" className="mx-auto grid size-[clamp(3.5rem,9.5vh,5rem)] place-items-center rounded-full bg-[#FBDDF7]"><Icon className="size-1/2" strokeWidth={2.4} /></span>
          <h1 className="mt-2.5 text-center text-2xl leading-tight sm:text-[1.65rem]">{title}</h1>
          <p className="mt-1 mb-[clamp(1rem,2.8vh,1.6rem)] text-center text-[#4B3468]">{note}</p>
          {children}
        </main>
      </div>
    </div>
  );
}

const Input = ({ icon: Icon, label, children, ...props }) => (
  <div className="relative">
    <Icon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2" />
    <input aria-label={label} placeholder={`Enter your ${label.toLowerCase()}`} required className={`h-12 w-full rounded-xl border border-[#B9A6CF] bg-white pl-12 placeholder:text-[#6F5F8A] ${children ? 'pr-14' : 'pr-3'}`} {...props} />
    {children}
  </div>
);

/** Logs in, or with `register` creates an account. The server says which dashboard the account belongs to. */
function LoginForm({ url, button, register }) {
  const [form, bind] = useForm({ name: '', email: '', password: '' });
  const [visible, setVisible] = useState(false);
  const [notice] = useState(() => sessionStorage.getItem('hirvexo-notice'));
  useEffect(() => sessionStorage.removeItem('hirvexo-notice'), []);
  const [run, busy] = useAction();
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const session = getSession();
  if (session) return <Navigate to={from ?? HOME[session.user.role]} replace />;

  const submit = (e) => {
    e.preventDefault();
    run(() => api.post(url, form), null, (created) => {
      saveSession(created);
      navigate(from ?? HOME[created.user.role], { replace: true });
    });
  };
  return (
    <form onSubmit={submit} className="grid gap-[clamp(0.8rem,2vh,1.1rem)]">
      {notice && <p role="status" className="rounded-xl bg-petal px-4 py-3 text-center font-semibold">{notice}</p>}
      {register && <Input icon={UserRound} label="Full name" autoComplete="name" maxLength={100} {...bind('name')} />}
      <Input icon={Mail} label="Email address" type="email" autoComplete="email" {...bind('email')} />
      <div>
        <Input icon={LockKeyhole} label="Password" type={visible ? 'text' : 'password'} autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} {...bind('password')}>
          <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)} className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-[#6F5F8A] hover:text-[#2A0A4F]">{visible ? <Eye /> : <EyeOff />}</button>
        </Input>
        {register && <p className="mt-1.5 text-sm text-[#4B3468]">Use at least 8 characters</p>}
      </div>
      <button type="submit" disabled={busy} className="flex h-12 items-center justify-center gap-3 rounded-xl bg-linear-to-r from-[#E9058A] to-[#BE1E86] text-lg font-bold text-white transition hover:brightness-90">{busy ? 'Please wait' : button}{!busy && <ArrowRight className="size-5" />}</button>
      <div aria-hidden="true" className="flex items-center gap-4 text-[#4B3468]"><span className="h-px flex-1 bg-[#D5C8E3]" />or<span className="h-px flex-1 bg-[#D5C8E3]" /></div>
      <Link to="/" className="flex min-h-11 items-center justify-center gap-2.5 rounded-xl border border-[#B07CCB] bg-[#FEFAFF] font-bold hover:bg-petal"><House className="size-5" />Back to Home</Link>
    </form>
  );
}

const Question = ({ text, to, link }) => (
  <p className="mt-[clamp(0.9rem,2.4vh,1.4rem)] text-center">{text} <Link to={to} state={useLocation().state} className="font-bold text-[#D1047A] underline underline-offset-4">{link}</Link></p>
);

export const Login = () => (
  <AuthPage title="Login to Your Account" note="Access your dashboard and manage your journey" icon={LockKeyhole}>
    <LoginForm url="/login" button="Login" />
    <Question text="New here?" to="/register" link="Create an account" />
  </AuthPage>
);

export const Register = () => (
  <AuthPage title="Create Your Account" note="It takes less than a minute" icon={UserRoundPlus}>
    <LoginForm url="/candidates/register" button="Create account" register />
    <Question text="Already have an account?" to="/login" link="Login" />
  </AuthPage>
);