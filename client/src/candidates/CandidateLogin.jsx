import { Link, useLocation } from 'react-router-dom';
import { AuthFrame, LoginForm } from '../Login.jsx';

const frame = { headline: ['See exactly where', 'you stand.'], text: 'Your stage, the next step and the date you will hear back. Always in one place.' };

export function CandidateLogin() {
  const { state } = useLocation();
  return (
    <AuthFrame title="Candidate login" note="Track your applications and offers" {...frame}>
      <LoginForm role="CANDIDATE" url="/candidates/login" button="Log in" />
      <p className="mt-6 text-muted">New here? <Link to="/candidates/register" state={state} className="font-bold text-magenta-dark underline">Create an account</Link></p>
      <p className="mt-2 text-muted">Hiring? <Link to="/hiringteam/login" className="font-bold text-magenta-dark underline">Hiring team login</Link></p>
    </AuthFrame>
  );
}

export function CandidateRegister() {
  const { state } = useLocation();
  return (
    <AuthFrame title="Create an account" note="It takes less than a minute" {...frame}>
      <LoginForm role="CANDIDATE" url="/candidates/register" button="Create account" register />
      <p className="mt-6 text-muted">Already have an account? <Link to="/candidates/login" state={state} className="font-bold text-magenta-dark underline">Log in</Link></p>
    </AuthFrame>
  );
}
