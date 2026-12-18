import React, { useState } from 'react';
import { useClearPass } from '../../context/ClearPassContext';
import { UserRole } from '../../types/clearpass';
import { Eye, EyeOff, ArrowLeft, Lock, User as UserIcon, ShieldCheck } from 'lucide-react';
import { SchoolLogo } from '../common/SchoolLogo';

interface Props {
  onSuccess?: () => void;
  lockedRole?: UserRole;
  onBack?: () => void;
}

export const LoginScreen: React.FC<Props> = ({ onSuccess, lockedRole, onBack }) => {
  const { authenticateUser, setPortalView } = useClearPass();
  const [selectedRole, setSelectedRole] = useState<UserRole>(lockedRole ?? 'Student');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const activeRole = lockedRole ?? selectedRole;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const result = await authenticateUser(username, password, activeRole);
    setSubmitting(false);
    if (result.success) {
      if (onSuccess) onSuccess();
    } else {
      setErrorMsg(result.message || 'Invalid login credentials.');
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-center px-6 py-6 bg-slate-50">
      <div className="flex flex-col items-center text-center mb-6">
        <SchoolLogo size="md" className="justify-center mb-3" />
        <span className="text-[11px] font-bold tracking-widest uppercase text-blue-900">
          SIA ClearPass
        </span>
        <h2 className="text-2xl font-bold text-slate-900 mt-1 tracking-tight">Welcome!</h2>
        <p className="text-xs text-slate-500 font-medium mt-0.5">
          St. Isidore Academy of Trinidad Bohol, Inc.
        </p>
      </div>

      {!lockedRole && (
        <div className="grid grid-cols-2 gap-2 max-w-xs mx-auto w-full mb-5 p-1 bg-slate-200/70 rounded-xl">
          {(['Student', 'Personnel'] as UserRole[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => {
                setSelectedRole(role);
                setErrorMsg('');
              }}
              className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedRole === role
                  ? 'bg-white text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {role}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4 max-w-xs mx-auto w-full">
        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs text-center font-medium">
            {errorMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {activeRole === 'Student' ? 'Username or 12-Digit LRN' : 'Username or Employee ID'}
          </label>
          <div className="relative">
            <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              autoCapitalize="none"
              autoCorrect="off"
              placeholder={activeRole === 'Student' ? 'Enter username or 12-digit LRN' : 'Enter username or Employee ID'}
              className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Enter your password"
              className="w-full pl-9 pr-10 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 bg-blue-900 hover:bg-blue-950 disabled:opacity-60 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer"
        >
          {submitting ? 'Signing in...' : 'Login'}
        </button>

      </form>

      {!lockedRole && (
        <button
          type="button"
          onClick={() => setPortalView('admin')}
          className="mx-auto mt-5 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:text-blue-950 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
        >
          <ShieldCheck className="h-3.5 w-3.5" /> Open Administrator Portal
        </button>
      )}

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="mx-auto mt-2 flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-blue-950 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </button>
      )}
    </div>
  );
};
