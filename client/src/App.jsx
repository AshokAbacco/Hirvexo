import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { getSession, HOME } from './api.js';
import { About, Contact, Home, PublicLayout } from './Home.jsx';
import { Login } from './Login.jsx';
import { LinkButton } from './ui.jsx';
import AdminRoutes from './admin/AdminRoutes.jsx';
import HiringRoutes from './hiringteam/HiringRoutes.jsx';
import CandidateRoutes from './candidates/CandidateRoutes.jsx';
import Register from './candidates/Register.jsx';
import { JobDetails, JobList } from './candidates/Jobs.jsx';
import Status from './candidates/Status.jsx';

/** Only lets the right role in. The server checks the role again on every request. */
function Protected({ role, children }) {
  const session = getSession();
  const { pathname, search } = useLocation();
  if (!session) return <Navigate to="/login" state={{ from: pathname + search }} replace />;
  if (session.user.role !== role) return <Navigate to={HOME[session.user.role]} replace />;
  return children;
}

const NotFound = () => (
  <main className="grid justify-items-center gap-4 px-5 py-24 text-center">
    <h1 className="text-4xl">This page does not exist</h1>
    <LinkButton to="/">Go to the home page</LinkButton>
  </main>
);

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="jobs" element={<JobList />} />
        <Route path="jobs/:id" element={<JobDetails />} />
        <Route path="status/:token" element={<Status />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="login" element={<Login />} />
      <Route path="register" element={<Register />} />
      {/* Old addresses, so saved bookmarks still work */}
      {['admin/login', 'hiringteam/login', 'candidates/login'].map((path) => <Route key={path} path={path} element={<Navigate to="/login" replace />} />)}
      <Route path="candidates/register" element={<Navigate to="/register" replace />} />
      <Route path="admin/*" element={<Protected role="ADMIN"><AdminRoutes /></Protected>} />
      <Route path="hiringteam/*" element={<Protected role="HIRING_TEAM"><HiringRoutes /></Protected>} />
      <Route path="candidates/*" element={<Protected role="CANDIDATE"><CandidateRoutes /></Protected>} />
    </Routes>
  );
}