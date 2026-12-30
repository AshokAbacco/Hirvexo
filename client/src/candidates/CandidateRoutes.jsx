import { Navigate, Route, Routes } from 'react-router-dom';
import { BriefcaseBusiness, CalendarDays, CodeXml, Gift, MessageCircle, Route as RouteIcon, UserRound } from 'lucide-react';
import Layout from '../Layout.jsx';
import Messages from '../Messages.jsx';
import Applications from './Applications.jsx';
import { JobDetails, JobList } from './Jobs.jsx';
import { ChallengePage, Challenges } from './Challenges.jsx';
import Interviews from './Interviews.jsx';
import Offers from './Offers.jsx';
import Profile from './Profile.jsx';

const NAV = [
  ['/candidates', 'My applications', RouteIcon],
  ['/candidates/jobs', 'Find jobs', BriefcaseBusiness],
  ['/candidates/challenges', 'Challenges', CodeXml],
  ['/candidates/interviews', 'Interviews', CalendarDays],
  ['/candidates/offers', 'Offers', Gift],
  ['/candidates/messages', 'Messages', MessageCircle],
  ['/candidates/profile', 'My profile', UserRound]
];

export default function CandidateRoutes() {
  return (
    <Routes>
      <Route element={<Layout nav={NAV} />}>
        <Route index element={<Applications />} />
        <Route path="jobs" element={<JobList inside />} />
        <Route path="jobs/:id" element={<JobDetails inside />} />
        <Route path="challenges" element={<Challenges />} />
        <Route path="challenges/:id" element={<ChallengePage />} />
        <Route path="interviews" element={<Interviews />} />
        <Route path="offers" element={<Offers />} />
        <Route path="messages" element={<Messages base="/candidates" note="Updates and conversations about your applications" />} />
        <Route path="profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/candidates" replace />} />
      </Route>
    </Routes>
  );
}
