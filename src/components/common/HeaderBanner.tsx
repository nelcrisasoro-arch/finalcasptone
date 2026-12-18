import React, { useState } from 'react';
import { useClearPass, PortalView } from '../../context/ClearPassContext';
import {
  Smartphone,
  Monitor,
  UserCheck,
  Code2,
  FolderArchive,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { ExpoProjectExportModal } from './ExpoProjectExportModal';
import { SchoolLogo } from './SchoolLogo';

export const HeaderBanner: React.FC = () => {
  const {
    portalView,
    setPortalView,
    deviceMode,
    setDeviceMode,
    currentRole,
    currentUser,
    currentPersonnel,
    logout,
  } = useClearPass();

  const [expoModalOpen, setExpoModalOpen] = useState(false);

  const portalTabs: { id: PortalView; label: string; icon: React.ReactNode }[] = [
    {
      id: 'admin',
      label: 'Administrator',
      icon: <ShieldCheck className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'personnel',
      label: 'Personnel Web',
      icon: <UserCheck className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'student',
      label: 'Student Mobile',
      icon: <Smartphone className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  const activeRoleLabel =
    currentRole === 'Administrator'
      ? 'Administrator'
      : currentRole === 'Personnel'
        ? currentPersonnel?.office || 'Personnel'
        : 'Student';

  return (
    <header className="print:hidden h-[52px] bg-slate-950 text-slate-200 border-b border-slate-800 px-4 flex items-center justify-between gap-3 text-xs select-none shrink-0 z-40">
      {/* Left Brand */}
      <div className="flex items-center gap-2.5 min-w-0">
        <SchoolLogo size="sm" />
        <div className="leading-tight min-w-0">
          <div className="font-bold text-white text-xs tracking-tight whitespace-nowrap">
            SIA ClearPass
          </div>
          <div className="text-[10px] text-slate-400 hidden lg:block truncate">
            St. Isidore Academy of Trinidad Bohol, Inc.
          </div>
        </div>
      </div>

      {/* Center 3-Portal Switcher */}
      <nav
        aria-label="Portal Switcher"
        className="flex items-center bg-slate-900 p-1 rounded-lg border border-slate-800 gap-1 shrink-0"
      >
        {portalTabs.map((tab) => {
          const active = portalView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPortalView(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {portalView === 'student' && (
          <div className="hidden sm:flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => setDeviceMode('mobile')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                deviceMode === 'mobile'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Simulator
            </button>
            <button
              type="button"
              onClick={() => setDeviceMode('responsive')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                deviceMode === 'responsive'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Fullscreen
            </button>
          </div>
        )}

        {currentUser ? (
          <div className="hidden md:flex items-center gap-2 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800">
            <span className="text-[11px] font-semibold text-slate-100 whitespace-nowrap max-w-[140px] truncate">
              {currentUser.name}
            </span>
            <span className="text-[10px] text-blue-300 bg-blue-950 px-1.5 py-0.5 rounded font-semibold border border-blue-800/70 whitespace-nowrap">
              {activeRoleLabel}
            </span>
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-400 font-semibold pl-2 border-l border-slate-700 whitespace-nowrap cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3 h-3" />
              <span>Logout</span>
            </button>
          </div>
        ) : (
          <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-400 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 whitespace-nowrap">
            <Monitor className="w-3 h-3 text-slate-500" />
            Guest
          </span>
        )}

        <button
          type="button"
          onClick={() => setExpoModalOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="View Expo / React Native Source & Download ZIP"
        >
          <FolderArchive className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden sm:inline">Expo ZIP</span>
          <Code2 className="w-3.5 h-3.5 text-blue-400 sm:hidden" />
        </button>
      </div>

      <ExpoProjectExportModal isOpen={expoModalOpen} onClose={() => setExpoModalOpen(false)} />
    </header>
  );
};
