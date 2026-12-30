import { Link } from 'react-router-dom';
import { AuthFrame, LoginForm } from '../Login.jsx';

export default function AdminLogin() {
  return (
    <AuthFrame title="Admin login" note="Manage your workspace" headline={['Smart Hiring.', 'Stronger Teams.']} text="Users, settings, reports and the full record of every decision.">
      <LoginForm role="ADMIN" url="/admin/login" button="Log in" />
      <p className="mt-6 text-muted">Not an admin? <Link to="/login" className="font-bold text-magenta-dark underline">Choose another login</Link></p>
    </AuthFrame>
  );
}
