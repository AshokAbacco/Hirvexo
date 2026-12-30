import { Navigate, Route, Routes } from 'react-router-dom';
import { BriefcaseBusiness, CalendarDays, Columns3, EyeOff, Gift, LayoutDashboard, MessageCircle, Scale, Sparkles } from 'lucide-react';
import { getSession } from '../api.js';
import Layout from '../Layout.jsx';
import Messages from '../Messages.jsx';
import Dashboard from './Dashboard.jsx';
import { JobPage, Jobs } from './Jobs.jsx';
import JobForm from './JobForm.jsx';
import Pipeline from './Pipeline.jsx';
import { Screening, ScreeningReview } from './Screening.jsx';
import { InterviewPage, Interviews } from './Interviews.jsx';
import Calibration from './Calibration.jsx';
import Candidate from './Candidate.jsx';
import { OfferPage, Offers } from './Offers.jsx';
import Handoff from './Handoff.jsx';
import Talent from './Talent.jsx';

// The last value says if interviewers see the page too.
const NAV = [
  ['/hiringteam', 'Dashboard', LayoutDashboard, true],
  ['/hiringteam/jobs', 'Jobs', BriefcaseBusiness, true],
  ['/hiringteam/pipeline', 'Pipeline', Columns3, false],
  ['/hiringteam/screening', 'Screening', EyeOff, false],
  ['/hiringteam/interviews', 'Interviews', CalendarDays, true],
  ['/hiringteam/calibration', 'Calibration', Scale, true],
  ['/hiringteam/offers', 'Offers', Gift, false],
  ['/hiringteam/talent', 'Talent pool', Sparkles, false],
  ['/hiringteam/messages', 'Messages', MessageCircle, false]
];

export default function HiringRoutes() {
  const interviewer = getSession().user.position === 'INTERVIEWER';
  return (
    <Routes>
      <Route element={<Layout nav={NAV.filter((item) => !interviewer || item[3])} />}>
        <Route index element={<Dashboard />} />
        <Route path="jobs" element={<Jobs />} />
        <Route path="jobs/:id" element={<JobPage />} />
        <Route path="interviews" element={<Interviews />} />
        <Route path="interviews/:id" element={<InterviewPage />} />
        <Route path="calibration" element={<Calibration />} />
        <Route path="candidates/:id" element={<Candidate />} />
        {!interviewer && (
          <>
            <Route path="jobs/new" element={<JobForm />} />
            <Route path="jobs/:id/edit" element={<JobForm />} />
            <Route path="pipeline" element={<Pipeline />} />
            <Route path="screening" element={<Screening />} />
            <Route path="screening/:id" element={<ScreeningReview />} />
            <Route path="offers" element={<Offers />} />
            <Route path="offers/:id" element={<OfferPage />} />
            <Route path="offers/:id/handoff" element={<Handoff />} />
            <Route path="talent" element={<Talent />} />
            <Route path="messages" element={<Messages base="/hiringteam" note="Conversations with your candidates" />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/hiringteam" replace />} />
      </Route>
    </Routes>
  );
}
