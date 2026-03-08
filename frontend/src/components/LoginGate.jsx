import React, { useState, useEffect } from 'react';

const STORAGE_KEY = 'ffcalc_authed';
// VITE_ACCESS_CODE is baked in at build time (set in Azure SWA env settings).
// In local dev (no env var set) the gate is skipped entirely so you never block yourself.
const ACCESS_CODE = import.meta.env.VITE_ACCESS_CODE;
const DEV_MODE = !ACCESS_CODE; // no code configured → skip gate

function isAuthed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function LoginGate({ children }) {
  const [authed, setAuthed] = useState(() => DEV_MODE || isAuthed());
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  // Keep gate hidden while auth status is resolving (avoids flash)
  useEffect(() => {
    if (!authed) return;
  }, [authed]);

  if (authed) return children;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (code.trim() === ACCESS_CODE) {
      localStorage.setItem(STORAGE_KEY, 'true');
      setAuthed(true);
    } else {
      setError('Incorrect access code. Try again.');
      setShake(true);
      setCode('');
      setTimeout(() => setShake(false), 600);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div
        className={`w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-8 space-y-6 transition-all ${shake ? 'animate-shake' : ''}`}
      >
        {/* Logo / Title */}
        <div className="text-center space-y-1">
          <img src="/favicon.svg" alt="₹" className="w-16 h-16 object-contain mx-auto" />
          <h1 className="text-xl font-bold text-white">Finance Calculator</h1>
          <p className="text-xs text-slate-400">Private beta — enter your access code to continue</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Access Code
            </label>
            <input
              type="password"
              className="w-full bg-slate-800 border border-slate-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 rounded-lg px-4 py-2.5 text-white text-sm outline-none transition-colors placeholder:text-slate-600"
              placeholder="Enter code shared with you"
              value={code}
              onChange={(e) => { setCode(e.target.value); setError(''); }}
              autoFocus
              autoComplete="off"
            />
          </div>

          {error && (
            <p className="text-xs text-red-400 font-medium">{error}</p>
          )}

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
          >
            Access Calculator →
          </button>
        </form>

        <p className="text-center text-xs text-slate-600">
          Get in touch with the builder if you need access.
        </p>
      </div>

      {/* Shake animation */}
      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-8px); }
          40% { transform: translateX(8px); }
          60% { transform: translateX(-6px); }
          80% { transform: translateX(6px); }
        }
        .animate-shake { animation: shake 0.5s ease-in-out; }
      `}</style>
    </div>
  );
}
