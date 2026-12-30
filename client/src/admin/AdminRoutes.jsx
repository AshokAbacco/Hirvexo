import { Navigate, Route, Routes } from 'react-router-dom';
import { BriefcaseBusiness, ChartColumn, ClipboardList, History, LayoutDashboard, Settings as SettingsIcon, UsersRound } from 'lucide-react';
import Layout from '../Layout.jsx';
import Overview from './Overview.jsx';
import Users from './Users.jsx';
import Jobs from './Jobs.jsx';
import Templates from './Templates.jsx';
import Analytics from './Analytics.jsx';
import Audit from './Audit.jsx';
import Settings from './Settings.jsx';

const NAV = [
  ['/admin', 'Overview', LayoutDashboard],
  ['/admin/users', 'Users', UsersRound],
  ['/admin/jobs', 'Jobs', BriefcaseBusiness],
  ['/admin/templates', 'Scorecards', ClipboardList],
  ['/admin/analytics', 'Analytics', ChartColumn],
  ['/admin/audit', 'Audit log', History],
  ['/admin/settings', 'Settings', SettingsIcon]
];

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<Layout nav={NAV} />}>
        <Route index element={<Overview />} />
        <Route path="users" element={<Users />} />
        <Route path="jobs" element={<Jobs />} />
        <Route path="templates" element={<Templates />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="audit" element={<Audit />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
