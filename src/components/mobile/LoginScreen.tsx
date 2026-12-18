import React, { useState } from 'react';
import { useClearPass } from '../../context/ClearPassContext';
import { UserRole } from '../../types/clearpass';
import { Eye, EyeOff, ArrowLeft, Lock, User as UserIcon } from 'lucide-react';
import { SchoolLogo } from '../common/SchoolLogo';

interface Props {
  onSuccess?: () => void;
  lockedRole?: UserRole;
  onBack?: () => void;
}

export const LoginScreen: React.FC<Props> = ({ onSuccess, lockedRole, onBack }) => {
  const { authenticateUser } = useClearPass();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const result = await authenticateUser(username, password, lockedRole);
    setSubmitting(false);
    if (result.success) {
      if (onSuccess) onSuccess();
    } else {
      setErrorMsg(result.message || 'Invalid username or password.');
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 px-4 py-8">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <SchoolLogo size="lg" className="justify-center mb-3" />
          <span className="text-[11px] font-bold tracking-widest uppercase text-blue-900">
            SIA ClearPass
          </span>
          <h1 className="text-2xl font-bold text-slate-900 mt-1 tracking-tight">Welcome!</h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            St. Isidore Academy of Trinidad Bohol, Inc.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {errorMsg && (
            <div
              className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs text-center font-medium"
              role="alert"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Username, LRN, or Employee ID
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
                placeholder="Enter username or school ID"
                className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800"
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
                className="w-full pl-9 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800"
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
            className="w-full py-3 bg-blue-900 hover:bg-blue-950 disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow transition-colors cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-200 text-center text-[11px] text-slate-400">
          Authorized access only · St. Isidore Academy of Trinidad Bohol, Inc.
        </div>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="mx-auto mt-3 flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-blue-950 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        )}
      </div>
    </div>
  );
};
