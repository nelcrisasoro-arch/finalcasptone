import React, { useState, useEffect } from 'react';
import {
  Wifi,
  BatteryMedium,
  Signal,
  Lock,
  Unlock,
  Bell,
  X,
  Power,
} from 'lucide-react';
import { useClearPass } from '../../context/ClearPassContext';

interface MobileShellProps {
  children: React.ReactNode;
}

export const MobileShell: React.FC<MobileShellProps> = ({ children }) => {
  const {
    deviceMode,
    isPhoneLocked,
    setIsPhoneLocked,
    headsUpNotification,
    dismissHeadsUp,
    notifications,
    requestSystemPushPermission,
    pushPermissionGranted,
  } = useClearPass();

  const [isScreenOff, setIsScreenOff] = useState(false);
  const [screenWakeGlow, setScreenWakeGlow] = useState(false);

  useEffect(() => {
    if (headsUpNotification && isScreenOff) {
      setIsScreenOff(false);
      setIsPhoneLocked(true);
      setScreenWakeGlow(true);
      const timer = setTimeout(() => setScreenWakeGlow(false), 1800);
      return () => clearTimeout(timer);
    }
  }, [headsUpNotification, isScreenOff, setIsPhoneLocked]);

  const handleTogglePower = () => {
    if (!isScreenOff && !isPhoneLocked) {
      setIsPhoneLocked(true);
      setIsScreenOff(true);
    } else if (isScreenOff) {
      setIsScreenOff(false);
      setIsPhoneLocked(true);
    } else {
      setIsScreenOff(true);
    }
  };

  if (deviceMode !== 'mobile') {
    return (
      <div className="w-full max-w-md mx-auto min-h-[calc(100vh-52px)] bg-slate-50 flex flex-col border-x border-slate-200 relative">
        {headsUpNotification && (
          <div className="absolute top-3 left-3 right-3 z-50 bg-slate-900 text-white p-3.5 rounded-xl border border-slate-700 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                  SIA ClearPass
                </span>
                <button
                  onClick={dismissHeadsUp}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <h4 className="text-xs font-bold text-white mt-0.5 truncate">
                {headsUpNotification.title}
              </h4>
              <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">
                {headsUpNotification.message}
              </p>
            </div>
          </div>
        )}
        {children}
      </div>
    );
  }

  return (
    <div className="py-5 px-4 flex flex-col items-center justify-center min-h-[calc(100vh-52px)] bg-slate-100">
      <div className="relative">
        <div className="absolute -left-[15px] top-28 w-[4px] h-12 bg-slate-800 rounded-l-md border-l border-slate-700" />
        <div className="absolute -left-[15px] top-44 w-[4px] h-12 bg-slate-800 rounded-l-md border-l border-slate-700" />
        <button
          onClick={handleTogglePower}
          className="absolute -right-[15px] top-32 w-[4px] h-16 bg-slate-700 hover:bg-blue-600 rounded-r-md border-r border-slate-600 cursor-pointer transition-colors"
          title="Sleep / Wake Phone"
          aria-label="Toggle Phone Power"
        />

        <div
          className={`relative border-[12px] border-slate-900 rounded-[44px] shadow-2xl bg-slate-900 w-[390px] h-[790px] overflow-hidden flex flex-col select-none ring-1 ring-slate-800 transition-all duration-300 ${
            screenWakeGlow ? 'ring-4 ring-blue-500/80' : ''
          }`}
        >
          {/* Phone Status Bar */}
          <div className="absolute top-0 left-0 right-0 z-50 flex items-center justify-between px-7 pt-3 pb-2 pointer-events-none select-none">
            <span
              className={`text-[12px] font-semibold tabular-nums ${
                isScreenOff ? 'opacity-0' : isPhoneLocked ? 'text-white' : 'text-slate-900'
              }`}
            >
              9:41
            </span>

            <div className="w-24 h-5 bg-black rounded-full flex items-center justify-end px-2">
              <div className="w-2 h-2 rounded-full bg-slate-800" />
            </div>

            <div
              className={`flex items-center gap-1.5 ${
                isScreenOff ? 'opacity-0' : isPhoneLocked ? 'text-white' : 'text-slate-900'
              }`}
            >
              <Signal className="w-3.5 h-3.5" />
              <Wifi className="w-3.5 h-3.5" />
              <BatteryMedium className="w-4 h-4" />
            </div>
          </div>

          {/* Heads-up notification */}
          {headsUpNotification && !isPhoneLocked && !isScreenOff && (
            <div className="absolute top-12 left-3 right-3 z-50 bg-slate-900/95 text-white p-3.5 rounded-xl border border-slate-700 backdrop-blur-md flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                    SIA ClearPass
                  </span>
                  <button
                    onClick={dismissHeadsUp}
                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Close notification"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <h4 className="text-xs font-bold text-white mt-0.5 truncate">
                  {headsUpNotification.title}
                </h4>
                <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-tight">
                  {headsUpNotification.message}
                </p>
              </div>
            </div>
          )}

          {isScreenOff ? (
            <div
              onClick={() => setIsScreenOff(false)}
              className="flex-1 bg-black flex flex-col items-center justify-center text-center p-6 cursor-pointer"
            >
              <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 mb-3">
                <Power className="w-5 h-5" />
              </div>
              <h4 className="text-xs font-bold text-slate-300">Screen Off</h4>
              <p className="text-[11px] text-slate-500 mt-1 max-w-[200px]">
                Tap screen or press power to wake SIA ClearPass.
              </p>
            </div>
          ) : isPhoneLocked ? (
            <div className="flex-1 bg-gradient-to-b from-slate-950 via-blue-950 to-slate-900 flex flex-col justify-between pt-14 pb-8 px-5 text-white overflow-y-auto">
              <div className="flex flex-col items-center text-center mt-2">
                <Lock className="w-4 h-4 text-slate-400 mb-2" />
                <p className="text-xs font-medium text-slate-300">St. Isidore Academy</p>
                <h1 className="text-5xl font-light tracking-tight text-white mt-1 tabular-nums">9:41</h1>
              </div>

              <div className="flex-1 my-5 space-y-2.5 overflow-y-auto pr-1">
                <div className="flex items-center justify-between px-1 mb-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    Notifications
                  </span>
                  <span className="text-[10px] text-emerald-400 font-semibold">Push Enabled</span>
                </div>

                {notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.notification_id}
                    onClick={() => {
                      setIsPhoneLocked(false);
                      setIsScreenOff(false);
                    }}
                    className="bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl p-3 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-blue-300">SIA ClearPass</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(n.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <h5 className="text-xs font-bold text-slate-100">{n.title}</h5>
                    <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                ))}
              </div>

              <button
                onClick={() => {
                  setIsPhoneLocked(false);
                  setIsScreenOff(false);
                }}
                className="w-full py-3 bg-white/15 hover:bg-white/25 rounded-xl font-semibold text-xs text-white border border-white/20 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Unlock className="w-4 h-4 text-emerald-400" />
                <span>Unlock &amp; Open App</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 bg-slate-50 overflow-hidden flex flex-col pt-9 pb-3 relative">
              {children}
            </div>
          )}

          {/* Home Indicator */}
          <div
            onClick={() => {
              if (isScreenOff) {
                setIsScreenOff(false);
              } else {
                setIsPhoneLocked(!isPhoneLocked);
              }
            }}
            className="absolute bottom-1 left-0 right-0 z-50 flex justify-center py-1.5 cursor-pointer"
            title="Lock / Unlock Screen"
          >
            <div
              className={`w-28 h-1 rounded-full ${
                isScreenOff ? 'bg-slate-800' : isPhoneLocked ? 'bg-white/60' : 'bg-slate-800/80'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Simulator Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 max-w-lg text-xs">
        <button
          onClick={handleTogglePower}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Power className="w-3.5 h-3.5" />
          <span>{isScreenOff ? 'Turn Screen ON' : isPhoneLocked ? 'Sleep Phone' : 'Lock Screen'}</span>
        </button>

        {!pushPermissionGranted && (
          <button
            onClick={requestSystemPushPermission}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Enable Browser Push</span>
          </button>
        )}
      </div>
    </div>
  );
};
