import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogIn, Lock, UserCheck, AlertCircle, ShoppingBag } from 'lucide-react';

const Login = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errMessage, setErrMessage] = useState('');
  
  const { login, user, loading } = useAuth();
  const navigate = useNavigate();

  // Redirect if already logged in
  useEffect(() => {
    if (!loading && user) {
      if (user.role === 'owner') {
        navigate('/owner', { replace: true });
      } else {
        navigate('/worker', { replace: true });
      }
    }
  }, [user, loading, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!identifier || !password) {
      setErrMessage('Please enter both your identifier and password.');
      return;
    }

    setSubmitting(true);
    setErrMessage('');

    try {
      const loggedInUser = await login(identifier, password);
      if (loggedInUser.role === 'owner') {
        navigate('/owner', { replace: true });
      } else {
        navigate('/worker', { replace: true });
      }
    } catch (err) {
      setErrMessage(err.message || 'Invalid login credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 relative overflow-hidden bg-[#030712]">
      {/* Dynamic background lights */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md">
        {/* Logo / Brand */}
        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl mb-3 shadow-inner">
            <ShoppingBag className="w-10 h-10 text-indigo-400" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white font-outfit">
            Aura<span className="text-indigo-400">Retail</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">Multi-Shop Retail Operations Platform</p>
        </div>

        {/* Login Card */}
        <div className="glass-panel rounded-2xl p-8 shadow-2xl relative">
          <h2 className="text-xl font-semibold text-white mb-6">Sign in to your account</h2>

          {errMessage && (
            <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm mb-5 animate-pulse">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-slate-300 text-sm font-medium mb-1.5" htmlFor="identifier">
                Email (Owner) or Username (Worker)
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-500">
                  <UserCheck className="w-4 h-4" />
                </span>
                <input
                  id="identifier"
                  type="text"
                  placeholder="owner@shop.com or worker"
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2.5 pl-10 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all text-sm"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 text-sm font-medium mb-1.5" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  className="w-full bg-slate-900 border border-slate-700/60 rounded-lg py-2.5 pl-10 pr-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all text-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 bg-indigo-600 hover:bg-indigo-500 text-white font-medium py-2.5 px-4 rounded-lg shadow-lg shadow-indigo-600/20 hover:shadow-indigo-500/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50 disabled:cursor-not-allowed group text-sm"
            >
              {submitting ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              ) : (
                <>
                  <LogIn className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Demo Logins Info Panel */}
        <div className="mt-8 glass-card border-dashed rounded-xl p-4 text-xs text-slate-400 leading-relaxed shadow-sm">
          <span className="font-semibold text-slate-200 block mb-1">Seeded Shops & Logins (₹ Currency):</span>
          
          <div className="space-y-3.5 mt-2">
            <div className="border-b border-slate-800/80 pb-2">
              <span className="text-emerald-400 font-semibold block">Shop 1: Evergreen Grocery & Co.</span>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <div>
                  <span className="text-indigo-400 font-medium">Owner (Email):</span>
                  <p className="font-mono">owner@shop.com</p>
                  <p className="font-mono">Owner@123</p>
                </div>
                <div>
                  <span className="text-purple-400 font-medium">Worker (Username):</span>
                  <p className="font-mono">worker</p>
                  <p className="font-mono">Worker@123</p>
                </div>
              </div>
            </div>

            <div>
              <span className="text-amber-400 font-semibold block">Shop 2: Sparkle Retailers</span>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <div>
                  <span className="text-indigo-400 font-medium">Owner (Email):</span>
                  <p className="font-mono">owner2@shop.com</p>
                  <p className="font-mono">Owner@123</p>
                </div>
                <div>
                  <span className="text-purple-400 font-medium">Worker (Username):</span>
                  <p className="font-mono">worker2</p>
                  <p className="font-mono">Worker@123</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
