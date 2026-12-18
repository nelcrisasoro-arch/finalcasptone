import React from 'react';
import { ClearPassProvider, useClearPass } from './context/ClearPassContext';
import { MobileShell } from './components/mobile/MobileShell';
import { StudentPortal } from './components/student/StudentPortal';
import { PersonnelPortal } from './components/personnel/PersonnelPortal';
import { AdminPortal } from './components/admin/AdminPortal';
import { LoginScreen } from './components/mobile/LoginScreen';
import { SchoolLogo } from './components/common/SchoolLogo';

const AppContent: React.FC = () => {
  const { currentUser, isAuthRestoring } = useClearPass();

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      <div className="flex-1 flex flex-col min-h-0">
        {isAuthRestoring ? (
          <div className="min-h-screen flex flex-col items-center justify-center p-8 text-center">
            <SchoolLogo size="md" className="mb-3" />
            <p className="text-sm font-semibold text-slate-700">Loading SIA ClearPass...</p>
            <p className="text-xs text-slate-500 mt-1">Synchronizing clearance records</p>
          </div>
        ) : !currentUser ? (
          <LoginScreen />
        ) : currentUser.role === 'Administrator' ? (
          <AdminPortal />
        ) : currentUser.role === 'Personnel' ? (
          <PersonnelPortal />
        ) : (
          <MobileShell>
            <StudentPortal />
          </MobileShell>
        )}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ClearPassProvider>
      <AppContent />
    </ClearPassProvider>
  );
}
