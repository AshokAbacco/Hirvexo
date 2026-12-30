// The dashboard frame: one dark purple header with the menu in it. On small screens the menu drops down from the header.
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, KeyRound, LogOut, Menu, X } from 'lucide-react';
import { api, clearSession, getSession, HOME } from './api.js';
import { POSITIONS } from './format.js';
import { Avatar, Button, Field, Modal, useAction, useForm } from './ui.jsx';

export const Logo = ({ className = 'text-2xl' }) => (
  <span className={`inline-flex items-center gap-2.5 font-extrabold tracking-tight text-white ${className}`}>
    <svg viewBox="0 0 51 45" className="h-[1.5em]" aria-hidden="true">
      <path d="M25 3c6 0 9 5 9 11 4 1 7 4 7 8s-3 8-7 8c0 7-3 12-9 12s-9-5-9-12c-4 0-7-4-7-8s3-7 7-8c0-6 3-11 9-11z" fill="#E8068C" />
      <path d="M1 23h13l5-11 8 23 6-17 3 5h14" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    Hirvexo
  </span>
);

function PasswordForm({ role, onClose }) {
  const [form, bind] = useForm({ current: '', next: '' });
  const [run, busy] = useAction();
  const submit = (e) => {
    e.preventDefault();
    run(() => api.put(`${HOME[role]}/password`, form), 'Your password was changed.', onClose);
  };
  return (
    <Modal title="Change password" onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Current password" type="password" autoComplete="current-password" required {...bind('current')} />
        <Field label="New password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required hint="At least 8 characters" {...bind('next')} />
        <Button type="submit" disabled={busy}>Change password</Button>
      </form>
    </Modal>
  );
}

/** nav: [[path, label, Icon]] */
export default function Layout({ nav }) {
  const { user } = getSession();
  const [open, setOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);
  const logout = () => {
    clearSession();
    window.location.assign('/'); // a full reload also clears everything held in memory
  };
  const roleName = user.position ? POSITIONS[user.position] : user.role === 'ADMIN' ? 'Admin' : 'Candidate';

  return (
    <div>
      <a href="#content" className="sr-only z-50 rounded-lg bg-white p-3 font-bold focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>

      <header className="on-dark no-print sticky top-0 z-30 flex min-h-18 items-center gap-3 bg-plum px-4 text-white sm:px-8 xl:gap-6">
        <button type="button" className="-ml-2 rounded-lg p-2 xl:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        <Link to={HOME[user.role]} className="shrink-0"><Logo className="text-xl sm:text-2xl" /></Link>
        <nav aria-label="Main" className={`${open ? 'grid' : 'hidden'} absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] gap-1.5 overflow-y-auto bg-plum p-4 shadow-xl sm:grid-cols-2 xl:static xl:flex xl:max-h-none xl:flex-1 xl:gap-1 xl:overflow-visible xl:p-0 xl:shadow-none`}>
          {nav.map(([path, label, Icon]) => (
            <NavLink key={path} to={path} end={path === HOME[user.role]} onClick={() => setOpen(false)} className={({ isActive }) => `flex min-h-12 items-center gap-3 rounded-xl px-4 font-semibold whitespace-nowrap transition-colors xl:min-h-11 xl:px-2.5 xl:text-[15px] 2xl:px-4 2xl:text-base ${isActive ? 'bg-pink text-plum' : 'text-white hover:bg-white/10'}`}>
              <Icon className="size-5 shrink-0 xl:hidden" />
              {label}
            </NavLink>
          ))}
        </nav>
        <details className="relative ml-auto shrink-0" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && (e.currentTarget.open = false)}>
          <summary className="flex list-none items-center gap-3 rounded-lg p-1.5 font-medium [&::-webkit-details-marker]:hidden">
            <Avatar name={user.name} />
            <span className="hidden max-w-60 truncate sm:inline xl:hidden 2xl:inline">{user.name}, {roleName}</span>
            <ChevronDown className="size-5" />
          </summary>
          <div className="absolute right-0 mt-2 w-56 rounded-xl bg-card p-2 text-ink shadow-xl">
            <p className="border-b border-line p-3 2xl:hidden"><strong className="block break-words">{user.name}</strong><span className="text-muted">{roleName}</span></p>
            <button type="button" className="flex w-full items-center gap-3 rounded-lg p-3 font-semibold hover:bg-petal" onClick={() => setPasswordOpen(true)}><KeyRound className="size-5" />Change password</button>
            <button type="button" className="flex w-full items-center gap-3 rounded-lg p-3 font-semibold hover:bg-petal" onClick={logout}><LogOut className="size-5" />Log out</button>
          </div>
        </details>
      </header>

      <main id="content" className="mx-auto max-w-[1400px] p-4 py-7 sm:p-8"><Outlet /></main>
      {passwordOpen && <PasswordForm role={user.role} onClose={() => setPasswordOpen(false)} />}
    </div>
  );
}