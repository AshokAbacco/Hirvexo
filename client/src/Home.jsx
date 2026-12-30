// Public pages: Home, About and Contact Us.
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChartColumn, Check, CodeXml, Eye, Menu, MessageCircle, Scale, ShieldCheck, Star, UserRound, X } from 'lucide-react';
import { api, getSession, HOME } from './api.js';
import { Logo } from './Layout.jsx';
import { Button, Card, Field, useAction, useForm } from './ui.jsx';

export function PublicLayout() {
  const [open, setOpen] = useState(false);
  const session = getSession();
  const isHome = useLocation().pathname === '/';
  const links = [['/', 'Home'], ['/about', 'About'], ['/contact', 'Contact Us']];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="on-dark relative z-20 bg-plum text-white">
        <div className="mx-auto flex h-18 max-w-[1551px] items-center gap-4 px-5 lg:h-20 lg:px-14">
          <Link to="/" className="lg:flex-1"><Logo className="text-2xl lg:text-[1.8rem]" /></Link>
          <nav aria-label="Main" className={`${open ? 'grid' : 'hidden'} absolute inset-x-0 top-full gap-2 bg-plum p-5 lg:static lg:flex lg:gap-3 lg:p-0`}>
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} end onClick={() => setOpen(false)} className={({ isActive }) => `rounded-xl px-5 py-2.5 ${isActive ? 'bg-[#FF6CCB] font-bold text-plum' : 'font-medium hover:bg-white/10'}`}>{label}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 lg:ml-0 lg:flex-1 lg:justify-end">
            <Link to={session ? HOME[session.user.role] : '/login'} className="flex items-center gap-2 rounded-full border-2 border-white px-5 py-2 font-semibold hover:bg-white/10"><UserRound className="size-5" />{session ? 'Dashboard' : 'Login'}</Link>
            <button type="button" className="rounded-lg p-2 lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
          </div>
        </div>
      </header>
      <div className={`flex-1 ${isHome ? 'bg-plum' : ''}`}><Outlet /></div>
      <footer className="on-dark bg-plum px-5 py-8 text-white lg:px-14">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
          <Logo />
          <p>Smart Hiring. Stronger Teams.</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-5 font-semibold"><Link to="/jobs">Jobs</Link><Link to="/about">About</Link><Link to="/contact">Contact Us</Link></nav>
        </div>
      </footer>
    </div>
  );
}

const FEATURES = [[ShieldCheck, 'Bias-Free Screening'], [CodeXml, 'Skill Proofs and Challenges'], [CalendarDays, 'Smart Scheduling'], [ChartColumn, 'Transparent Scorecards']];

export function Home() {
  return (
    <main className="bg-plum">
      <section className="on-dark relative overflow-hidden text-white">
        <img src="/hero.webp" width="2327" height="1148" alt="A candidate smiling at his laptop. His tracker shows that his application is in review." className="absolute inset-y-0 right-0 hidden h-full w-auto max-w-none [mask-image:linear-gradient(to_right,transparent,black_30%)] xl:block" />
        <div className="relative mx-auto max-w-[1551px] px-6 py-10 sm:px-10 lg:px-14 xl:flex xl:h-[38rem] xl:flex-col xl:justify-between xl:py-14">
          <div>
            <h1 className="text-5xl leading-[1.08] sm:text-[4.4rem]">Hire Smarter.<br /><span className="text-[#FF4FBE]">Build Stronger.</span></h1>
            <p className="mt-5 max-w-[25rem] text-xl leading-normal">An evidence-based hiring platform with skill proofs, fair evaluation and transparent communication.</p>
            <div className="mt-6 flex flex-wrap gap-3 font-bold">
              <Link to="/jobs" className="flex items-center gap-2 rounded-full bg-[#E3088A] px-6 py-3 hover:bg-magenta-dark">Explore Jobs <ArrowRight /></Link>
              <Link to="/login" className="rounded-full border-2 border-white px-6 py-2.5 hover:bg-white/10">For Employers</Link>
            </div>
          </div>
          <ul className="mt-10 grid grid-cols-2 gap-6 text-[15px] sm:grid-cols-4 xl:mt-0 xl:-ml-4 xl:w-[31rem] xl:gap-1">
            {FEATURES.map(([Icon, label]) => (
              <li key={label} className="text-center leading-tight font-medium">
                <span className="mx-auto mb-2 grid h-11 w-16 place-items-center rounded-xl bg-[#FF85D3]/25"><Icon className="size-6" /></span>
                <span className="mx-auto block max-w-32">{label}</span>
              </li>
            ))}
          </ul>
        </div>
        <img src="/hero.webp" alt="" className="aspect-[1.24] w-full object-cover object-right md:aspect-[1.9] xl:hidden" />
      </section>
      <div className="on-dark bg-plum-light text-white">
        <div className="mx-auto flex max-w-[1551px] items-center gap-3 px-6 py-3 font-medium sm:px-10 lg:px-14 lg:text-lg">
          <Star className="shrink-0 fill-gold stroke-none" />
          <p className="flex-1">A fairer, faster and more transparent hiring experience for everyone.</p>
          <Link to="/jobs" aria-label="See open jobs" className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-magenta hover:bg-petal"><ArrowRight /></Link>
        </div>
      </div>
    </main>
  );
}

export function About() {
  const points = [
    [Eye, 'Skills come first', 'Reviewers read skills and work samples before they see a name, a photo, an address or a graduation year.'],
    [Scale, 'Every score needs evidence', 'Interviewers score on their own and write down why. They see other scores only after sending theirs.'],
    [MessageCircle, 'Nobody is left waiting', 'Candidates always see their stage, the next step and the date they will hear back.']
  ];
  return (
    <main className="mx-auto max-w-6xl px-5 py-14">
      <h1 className="max-w-3xl text-4xl sm:text-6xl">Hiring that looks at the work, not the resume</h1>
      <p className="mt-5 max-w-2xl text-xl text-muted">Hirvexo gives hiring teams clear evidence for each decision. It gives candidates a fair review and respect for their time.</p>
      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {points.map(([Icon, title, text]) => (
          <Card key={title}><Icon className="size-9 text-magenta" /><h2 className="mt-4 text-2xl">{title}</h2><p className="mt-2 text-muted">{text}</p></Card>
        ))}
      </div>
      <Card className="mt-5" title="From application to first day">
        <ol className="grid gap-3 text-lg md:grid-cols-2">
          {['The hiring manager approves the role and its scorecard.', 'Past finalists and employees are invited first.', 'Reviewers screen skills with names hidden.', 'Candidates pick an interview time that suits them.', 'The panel compares scores and talks through the gaps.', 'The offer is signed and the new manager gets an onboarding plan.'].map((text) => (
            <li key={text} className="flex gap-3"><span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-magenta text-white"><Check className="size-4" /></span>{text}</li>
          ))}
        </ol>
      </Card>
    </main>
  );
}

export function Contact() {
  const [form, bind, setForm] = useForm({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);
  const [run, busy] = useAction();
  const submit = (e) => {
    e.preventDefault();
    run(() => api.post('/admin/enquiries', form), 'Your message was sent.', () => {
      setSent(true);
      setForm({ name: '', email: '', message: '' });
    });
  };
  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-2">
      <div>
        <h1 className="text-4xl sm:text-6xl">Contact Us</h1>
        <p className="mt-5 max-w-md text-xl text-muted">Ask about using Hirvexo in your company, or tell us about a problem with the site.</p>
        <p className="mt-6 max-w-md">Applied for a job? <Link to="/candidates/messages" className="font-bold text-magenta-dark underline">Message the hiring team</Link> from your candidate account for a faster answer.</p>
      </div>
      <Card>
        {sent && <p role="status" className="mb-5 rounded-xl bg-good-soft px-4 py-3 font-semibold text-good-ink">Thank you. We will reply by email.</p>}
        <form onSubmit={submit} className="grid gap-5">
          <Field label="Name" autoComplete="name" required maxLength={100} {...bind('name')} />
          <Field label="Email" type="email" autoComplete="email" required {...bind('email')} />
          <Field label="Message" as="textarea" rows={5} required maxLength={2000} {...bind('message')} />
          <Button type="submit" disabled={busy}>Send message</Button>
        </form>
      </Card>
    </main>
  );
}