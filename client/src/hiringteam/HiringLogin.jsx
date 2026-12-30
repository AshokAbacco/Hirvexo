import { Link } from 'react-router-dom';
import { AuthFrame, LoginForm } from '../Login.jsx';

export default function HiringLogin() {
  return (
    <AuthFrame title="Hiring team login" note="For recruiters, hiring managers and interviewers" headline={['Hire on proof,', 'not guesswork.']} text="Blind screening, real work samples and scorecards your whole panel can stand behind.">
      <LoginForm role="HIRING_TEAM" url="/hiringteam/login" button="Log in" />
      <p className="mt-6 text-muted">Applied for a job? <Link to="/candidates/login" className="font-bold text-magenta-dark underline">Candidate login</Link></p>
    </AuthFrame>
  );
}
